const express = require('express');
const config = require('../config');
const { hashToken } = require('../security/password');
const {
  computeChallengeStatuses,
  toPublicChallengeDetail,
  verifyChallengeAnswer,
} = require('../challenges/catalog');

function createRequireAuth(db) {
  return (req, res, next) => {
    const rawToken = req.signedCookies && req.signedCookies[config.cookieName];
    if (!rawToken) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const tokenHash = hashToken(rawToken);
    const teamSession = db.findValidTeamSession(tokenHash);
    if (teamSession) {
      const activeMember =
        teamSession.role === 'participant'
          ? teamSession.team.participant
          : teamSession.team.leader;

      req.auth = {
        kind: 'team',
        role: teamSession.role,
        subjectKey: `team:${teamSession.team.id}`,
        team: teamSession.team,
        agent: {
          displayName: activeMember.fullName,
          teamName: teamSession.team.teamName,
          registerNumber: activeMember.registerNumber,
          email: activeMember.email,
          role: teamSession.role,
        },
      };
      return next();
    }

    const playerSession = db.findValidSession(tokenHash);
    if (playerSession) {
      req.auth = {
        kind: 'player',
        role: 'player',
        subjectKey: `player:${playerSession.player.id}`,
        player: playerSession.player,
        agent: {
          displayName: playerSession.player.fullName,
          teamName: null,
          registerNumber: playerSession.player.registerNumber,
          email: playerSession.player.email,
          role: 'player',
        },
      };
      return next();
    }

    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  };
}

function buildStatsPayload(db, subjectKey) {
  const progress = db.getSubjectProgress(subjectKey);
  const leaderboard = db.getLeaderboard(subjectKey);
  const currentEntry = leaderboard.find((row) => row.subjectKey === subjectKey);
  const challengeRows = db.listChallenges();
  const challenges = computeChallengeStatuses(progress.solvedMap, challengeRows);
  const eventState = db.getEventState();

  return {
    stats: {
      totalPoints: progress.totalPoints,
      completedCount: progress.completedCount,
      totalChallenges: challengeRows.length,
      currentRank: currentEntry ? currentEntry.rank : null,
      totalParticipants: leaderboard.length,
      accuracy: progress.accuracy,
      totalAttempts: progress.totalAttempts,
      correctAttempts: progress.correctAttempts,
      totalHintsUsed: progress.totalHintsUsed ?? 0,
      totalHintPenalties: progress.totalHintPenalties ?? 0,
    },
    eventState,
    challenges,
    challengeRows,
    progress,
    leaderboard,
  };
}

function createDashboardRouter(db) {
  const router = express.Router();
  const requireAuth = createRequireAuth(db);

  router.get('/dashboard/overview', requireAuth, (req, res) => {
    const { stats, challenges, eventState } = buildStatsPayload(db, req.auth.subjectKey);
    res.status(200).json({
      kind: req.auth.kind,
      agent: req.auth.agent,
      team: req.auth.team || null,
      player: req.auth.player || null,
      missionStatus: eventState.status,
      eventState,
      stats,
      challenges,
    });
  });

  router.get('/challenges', requireAuth, (req, res) => {
    const { stats, challenges, eventState } = buildStatsPayload(db, req.auth.subjectKey);
    res.status(200).json({ stats, challenges, eventState });
  });

  router.get('/challenges/:id', requireAuth, (req, res) => {
    const challenge = db.getChallengeRow(req.params.id);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const progress = db.getSubjectProgress(req.auth.subjectKey);
    const statuses = computeChallengeStatuses(progress.solvedMap, db.listChallenges());
    const current = statuses.find((item) => item.id === challenge.id);

    if (!current || current.status === 'locked') {
      return res.status(403).json({
        error: 'This transmission is locked. Solve the preceding level or wait for admin unlock.',
      });
    }

    const solveRecord = progress.solvedMap.get(challenge.id) || null;
    const hintTelemetry = db.getSubjectChallengeHintTelemetry(req.auth.subjectKey, challenge.id);

    return res.status(200).json({
      challenge: toPublicChallengeDetail(challenge, current.status, solveRecord, hintTelemetry),
      eventState: db.getEventState(),
    });
  });

  router.get('/challenges/:id/hint', requireAuth, (req, res) => {
    const challenge = db.getChallengeRow(req.params.id);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const progress = db.getSubjectProgress(req.auth.subjectKey);
    const statuses = computeChallengeStatuses(progress.solvedMap, db.listChallenges());
    const current = statuses.find((item) => item.id === challenge.id);

    if (!current || current.status === 'locked') {
      return res.status(403).json({
        error: 'Hints are unavailable for locked transmissions.',
      });
    }

    const hintTelemetry = db.getSubjectChallengeHintTelemetry(req.auth.subjectKey, challenge.id);
    return res.status(200).json({
      hint: hintTelemetry?.unlockedHints?.[0]?.text || challenge.hint,
      telemetry: hintTelemetry,
    });
  });

  router.post('/challenges/:id/hint', requireAuth, (req, res) => {
    const eventState = db.getEventState();
    if (eventState.status !== 'LIVE') {
      const reason =
        eventState.status === 'PAUSED'
          ? 'Hints cannot be revealed while competition is paused.'
          : 'Competition is currently not live.';
      return res.status(403).json({ error: reason });
    }

    const challenge = db.getChallengeRow(req.params.id);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const progress = db.getSubjectProgress(req.auth.subjectKey);
    const statuses = computeChallengeStatuses(progress.solvedMap, db.listChallenges());
    const current = statuses.find((item) => item.id === challenge.id);

    if (!current || current.status === 'locked') {
      return res.status(403).json({
        error: 'Hints are unavailable for locked transmissions.',
      });
    }

    if (current.status === 'completed') {
      return res.status(400).json({
        error: 'This challenge has already been completed.',
      });
    }

    const outcome = db.unlockSubjectHint(req.auth.subjectKey, challenge.id);
    if (outcome.error) {
      return res.status(400).json({ error: outcome.error });
    }

    const updated = buildStatsPayload(db, req.auth.subjectKey);
    const solveRecord = progress.solvedMap.get(challenge.id) || null;
    const updatedChallenge = toPublicChallengeDetail(
      challenge,
      current.status,
      solveRecord,
      outcome.telemetry
    );

    return res.status(200).json({
      success: true,
      message: `Hint ${outcome.unlockedHint.index} revealed. -${outcome.unlockedHint.penalty} points penalty applied.`,
      unlockedHint: outcome.unlockedHint,
      hintTelemetry: outcome.telemetry,
      challenge: updatedChallenge,
      stats: updated.stats,
    });
  });

  router.post('/challenges/:id/submit', requireAuth, (req, res) => {
    const eventState = db.getEventState();
    if (eventState.status !== 'LIVE') {
      const reason =
        eventState.status === 'PAUSED'
          ? 'Submissions are temporarily paused by Competition Control.'
          : eventState.status === 'COMPLETED'
            ? 'The Cold Cipher competition has ended. Submissions are closed.'
            : 'The Cold Cipher competition has not started yet.';
      return res.status(403).json({ error: reason, eventStatus: eventState.status });
    }

    const challenge = db.getChallengeRow(req.params.id);
    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const progress = db.getSubjectProgress(req.auth.subjectKey);
    const statuses = computeChallengeStatuses(progress.solvedMap, db.listChallenges());
    const current = statuses.find((item) => item.id === challenge.id);

    if (!current || current.status === 'locked') {
      return res.status(403).json({
        error: 'Unauthorized submission: this challenge is currently locked.',
      });
    }

    const rawAnswer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
    if (!rawAnswer) {
      return res.status(400).json({
        error: 'Enter your decrypted plaintext answer before submitting.',
      });
    }

    const isCorrect = verifyChallengeAnswer(challenge, rawAnswer);
    const outcome = db.recordChallengeSubmission({
      subjectKey: req.auth.subjectKey,
      challengeId: challenge.id,
      submittedAnswer: rawAnswer,
      isCorrect,
      points: challenge.points,
    });

    const updated = buildStatsPayload(db, req.auth.subjectKey);
    const updatedChallenge = updated.challenges.find((item) => item.id === challenge.id);
    const nextChallenge = updated.challenges.find((item) => item.id === challenge.id + 1);

    if (!isCorrect) {
      return res.status(200).json({
        correct: false,
        alreadySolved: outcome.alreadySolved,
        pointsAwarded: 0,
        message: 'Incorrect plaintext. Re-examine the cipher rules and try again.',
        challengeStatus: updatedChallenge?.status || current.status,
        stats: updated.stats,
        challenges: updated.challenges,
        eventState: updated.eventState,
      });
    }

    return res.status(200).json({
      correct: true,
      alreadySolved: outcome.alreadySolved,
      pointsAwarded: outcome.pointsAwarded,
      unlockedNextId:
        nextChallenge && nextChallenge.status === 'available' ? nextChallenge.id : null,
      message: outcome.alreadySolved
        ? 'Verified correct. Points for this transmission were already awarded.'
        : outcome.hintPenaltyDeducted > 0
          ? `Transmission decoded. +${outcome.pointsAwarded} points awarded (${outcome.hintPenaltyDeducted} pts hint penalty deducted).`
          : `Transmission decoded. +${outcome.pointsAwarded} points awarded.`,
      hintPenaltyDeducted: outcome.hintPenaltyDeducted || 0,
      challengeStatus: updatedChallenge?.status || 'completed',
      stats: updated.stats,
      challenges: updated.challenges,
      eventState: updated.eventState,
    });
  });

  router.get('/leaderboard', requireAuth, (req, res) => {
    const entries = db.getLeaderboard(req.auth.subjectKey);
    const me = entries.find((e) => e.isCurrentUser);
    res.status(200).json({
      entries,
      currentRank: me ? me.rank : null,
      totalEntries: entries.length,
    });
  });

  return router;
}

module.exports = { createDashboardRouter };
