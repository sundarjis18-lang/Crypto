const express = require('express');
const config = require('../config');
const {
  hashPassword,
  verifyPassword,
  constantTimeDummyVerify,
  generateOpaqueToken,
  hashToken,
} = require('../security/password');
const { validateEmail, validatePassword } = require('../security/validation');
const { encryptBossPipeline } = require('../challenges/catalog');

const VALID_EVENT_STATUSES = new Set(['UPCOMING', 'LIVE', 'PAUSED', 'COMPLETED', 'STOPPED']);
const VALID_DIFFICULTIES = new Set([
  'EASY',
  'MEDIUM',
  'HARD',
  'FINAL BOSS',
  'Beginner',
  'Intermediate',
  'Advanced',
]);
const VALID_LOCK_MODES = new Set(['auto', 'unlocked', 'locked']);

function setAdminCookie(res, rawToken) {
  res.cookie(config.adminCookieName, rawToken, {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
    maxAge: config.adminSessionTtlMs,
  });
}

function clearAdminCookie(res) {
  res.clearCookie(config.adminCookieName, {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
  });
}

function createRequireAdmin(db) {
  return (req, res, next) => {
    const rawToken =
      req.signedCookies && req.signedCookies[config.adminCookieName];
    if (!rawToken) {
      return res.status(401).json({ error: 'Administrator authentication required.' });
    }

    const session = db.findValidAdminSession(hashToken(rawToken));
    if (!session) {
      clearAdminCookie(res);
      return res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    }

    req.admin = session.admin;
    req.adminRole = 'ADMIN';
    return next();
  };
}

function createAdminRouter(db, options = {}) {
  const router = express.Router();
  const requireAdmin = createRequireAdmin(db);

  const loginBuckets = new Map();
  const rateLimitEnabled = options.rateLimit !== false;
  function adminLoginLimiter(req, res, next) {
    if (!rateLimitEnabled) return next();
    const key = req.ip || 'unknown';
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const entry = loginBuckets.get(key);
    if (!entry || now - entry.start >= windowMs) {
      loginBuckets.set(key, { start: now, count: 1 });
      return next();
    }
    if (entry.count >= 20) {
      return res.status(429).json({
        error: 'Too many admin sign-in attempts. Wait before retrying.',
      });
    }
    entry.count += 1;
    return next();
  }

  router.post('/login', adminLoginLimiter, async (req, res, next) => {
    try {
      const username = String(req.body?.username || '').trim();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!username || !password) {
        return res.status(400).json({
          error: 'Enter administrator username and password.',
        });
      }

      const adminRow = db.findAdminAuthByUsername(username);
      if (!adminRow) {
        await constantTimeDummyVerify(password);
        return res.status(401).json({
          error: 'Invalid administrator credentials.',
        });
      }

      const matches = await verifyPassword(password, adminRow.password_hash);
      if (!matches) {
        return res.status(401).json({
          error: 'Invalid administrator credentials.',
        });
      }

      const lastLoginAt = db.updateAdminLastLogin(adminRow.id);
      const rawToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + config.adminSessionTtlMs).toISOString();
      db.createAdminSession({
        sessionIdHash: hashToken(rawToken),
        adminId: adminRow.id,
        expiresAt,
        userAgent: req.get('user-agent'),
      });
      setAdminCookie(res, rawToken);

      db.addAuditLog({
        adminUsername: adminRow.username,
        action: 'ADMIN_LOGIN',
        target: 'Admin Control Center',
        details: 'Authenticated administrator session started',
      });

      return res.status(200).json({
        message: 'Administrator access granted.',
        role: 'ADMIN',
        admin: {
          id: adminRow.id,
          username: adminRow.username,
          fullName: adminRow.full_name,
          email: adminRow.email,
          createdAt: adminRow.created_at,
          lastLoginAt,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', (req, res) => {
    const rawToken =
      req.signedCookies && req.signedCookies[config.adminCookieName];
    if (rawToken) {
      const session = db.findValidAdminSession(hashToken(rawToken));
      if (session) {
        db.addAuditLog({
          adminUsername: session.admin.username,
          action: 'ADMIN_LOGOUT',
          target: 'Admin Control Center',
          details: 'Administrator signed out',
        });
      }
      db.deleteAdminSession(hashToken(rawToken));
    }
    clearAdminCookie(res);
    return res.status(200).json({ message: 'Admin signed out.' });
  });

  router.get('/me', (req, res) => {
    const rawToken =
      req.signedCookies && req.signedCookies[config.adminCookieName];
    if (!rawToken) {
      return res.status(401).json({ authenticated: false, admin: null });
    }
    const session = db.findValidAdminSession(hashToken(rawToken));
    if (!session) {
      clearAdminCookie(res);
      return res.status(401).json({ authenticated: false, admin: null });
    }
    return res.status(200).json({
      authenticated: true,
      role: 'ADMIN',
      admin: session.admin,
    });
  });

  // Protected Admin Operations
  router.get('/overview', requireAdmin, (_req, res) => {
    const analytics = db.getAdminOverviewAnalytics();
    res.status(200).json(analytics);
  });

  router.get('/participants', requireAdmin, (_req, res) => {
    const participants = db.listAdminParticipants();
    res.status(200).json({ participants });
  });

  router.get('/participants/:subjectKey', requireAdmin, (req, res) => {
    const detail = db.getAdminParticipantDetail(req.params.subjectKey);
    if (!detail) {
      return res.status(404).json({ error: 'Participant not found.' });
    }
    return res.status(200).json(detail);
  });

  router.delete('/participants/:subjectKey', requireAdmin, (req, res) => {
    const { subjectKey } = req.params;
    const detail = db.getAdminParticipantDetail(subjectKey);
    if (!detail) {
      return res.status(404).json({ error: 'Participant not found.' });
    }

    const removed = db.deleteParticipantBySubjectKey(subjectKey);
    if (!removed) {
      return res.status(500).json({ error: 'Unable to remove participant.' });
    }

    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'REMOVE_PARTICIPANT',
      target: subjectKey,
      details: `Removed participant "${detail.participant?.name || subjectKey}" (${detail.participant?.registerNumber || ''}) and terminated active session.`,
    });

    return res.status(200).json({
      message: `Participant "${detail.participant?.name || subjectKey}" removed and active session terminated.`,
      subjectKey,
    });
  });

  router.get('/challenges', requireAdmin, (_req, res) => {
    const challenges = db.listChallenges();
    res.status(200).json({ challenges });
  });

  router.get('/hints/analytics', requireAdmin, (_req, res) => {
    const hintAnalytics = db.getAdminHintAnalytics();
    res.status(200).json({
      analytics: hintAnalytics,
      ...hintAnalytics,
    });
  });

  router.put('/challenges/:id', requireAdmin, (req, res) => {
    const existing = db.getChallengeRow(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const body = req.body || {};
    const title = String(body.title || '').trim();
    const difficulty = String(body.difficulty || '').trim();
    const cipher = String(body.cipher || '').trim();
    const points = Number(body.points);
    const description = String(body.description || '').trim();
    const ciphertextRaw = String(body.ciphertext || '').trim();
    const cipherInfo = String(body.cipherInfo || '').trim();
    const hint = String(body.hint || '').trim();
    const answer = String(body.answer || '').trim();
    const layers = Array.isArray(body.layers) ? body.layers : existing.layers || [];
    const hints = Array.isArray(body.hints)
      ? body.hints.map((h) => String(h || '').trim()).filter(Boolean)
      : existing.hints || [];
    const penaltyPerHint =
      body.penaltyPerHint !== undefined
        ? Math.max(0, Number(body.penaltyPerHint) || 0)
        : existing.penaltyPerHint ?? 10;
    const maxHints =
      body.maxHints !== undefined
        ? Math.max(0, Number(body.maxHints) || 0)
        : existing.maxHints ?? 3;
    const ciphertext =
      body.regenerateFromLayers && layers.length > 0
        ? encryptBossPipeline(answer, layers)
        : ciphertextRaw;

    if (
      !title ||
      !VALID_DIFFICULTIES.has(difficulty) ||
      !cipher ||
      !Number.isInteger(points) ||
      points < 10 ||
      points > 5000 ||
      !description ||
      !ciphertext ||
      !cipherInfo ||
      (!hint && hints.length === 0) ||
      !answer
    ) {
      return res.status(400).json({
        error:
          'All challenge fields are required, difficulty must be EASY/MEDIUM/HARD/FINAL BOSS, and points must be between 10 and 5000.',
      });
    }

    const updated = db.updateChallenge(existing.id, {
      title,
      difficulty,
      cipher,
      points,
      description,
      ciphertext,
      cipherInfo,
      hint: hints[0] || hint,
      hints: hints.length > 0 ? hints : (hint ? [hint] : []),
      penaltyPerHint,
      maxHints,
      answer,
      layers,
    });

    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'EDIT_CHALLENGE',
      target: updated.code,
      details: `Updated "${updated.title}" (${updated.points} PTS, ${updated.difficulty})`,
    });

    return res.status(200).json({
      message: `${updated.code} updated successfully.`,
      challenge: updated,
    });
  });

  router.post('/challenges/:id/lock', requireAdmin, (req, res) => {
    const existing = db.getChallengeRow(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Challenge not found.' });
    }

    const lockMode = String(req.body?.lockMode || '').trim();
    if (!VALID_LOCK_MODES.has(lockMode)) {
      return res.status(400).json({ error: 'Invalid lockMode value.' });
    }

    const updated = db.setChallengeLockMode(existing.id, lockMode);
    db.addAuditLog({
      adminUsername: req.admin.username,
      action:
        lockMode === 'unlocked'
          ? 'UNLOCK_CHALLENGE'
          : lockMode === 'locked'
            ? 'LOCK_CHALLENGE'
            : 'AUTO_CHALLENGE',
      target: updated.code,
      details: `Set availability mode to ${lockMode.toUpperCase()}`,
    });

    return res.status(200).json({
      message: `${updated.code} set to ${lockMode}.`,
      challenge: updated,
    });
  });

  router.post('/challenges/unlock-all', requireAdmin, (req, res) => {
    const challenges = db.setAllChallengesLockMode('unlocked');
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'UNLOCK_ALL_CHALLENGES',
      target: 'ALL (LEVEL 01–10)',
      details: 'Unlocked all 10 challenges for players',
    });
    res.status(200).json({
      message: 'All 10 challenges unlocked immediately.',
      challenges,
    });
  });

  router.post('/challenges/lock-all', requireAdmin, (req, res) => {
    const challenges = db.setAllChallengesLockMode('locked');
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'LOCK_ALL_CHALLENGES',
      target: 'ALL (LEVEL 01–10)',
      details: 'Locked all 10 challenges',
    });
    res.status(200).json({
      message: 'All 10 challenges locked.',
      challenges,
    });
  });

  router.get('/leaderboard', requireAdmin, (_req, res) => {
    const entries = db.getLeaderboard(null);
    res.status(200).json({ entries });
  });

  router.get('/submissions', requireAdmin, (req, res) => {
    const limit = Math.min(500, Math.max(20, Number(req.query.limit) || 250));
    const submissions = db.listAdminSubmissions(limit);
    res.status(200).json({ submissions });
  });

  router.get('/event', requireAdmin, (_req, res) => {
    res.status(200).json({
      eventState: db.getEventState(),
      auditLogs: db.listAuditLogs(50),
    });
  });

  router.post('/event/status', requireAdmin, (req, res) => {
    const status = String(req.body?.status || '')
      .trim()
      .toUpperCase();
    if (!VALID_EVENT_STATUSES.has(status)) {
      return res.status(400).json({
        error: 'Status must be UPCOMING, LIVE, PAUSED, COMPLETED, or STOPPED.',
      });
    }

    const resetTimer = Boolean(req.body?.resetTimer || req.body?.reset || status === 'STOPPED');
    const eventState = db.setEventStatus(status, { resetTimer });
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'SET_EVENT_STATUS',
      target: 'Competition State',
      details: `Event status changed to ${status}${resetTimer ? ' (timer reset to 00:00)' : ''}`,
    });

    return res.status(200).json({
      message: `Competition status updated to ${status}.`,
      eventState,
      auditLogs: db.listAuditLogs(50),
    });
  });

  router.post('/event/timer/reset', requireAdmin, (req, res) => {
    const eventState = db.resetEventTimer();
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'RESET_EVENT_TIMER',
      target: 'Competition State',
      details: 'Competition timer refreshed to 00:00',
    });

    return res.status(200).json({
      message: 'Competition timer refreshed to 00:00.',
      eventState,
      auditLogs: db.listAuditLogs(50),
    });
  });

  router.get('/settings', requireAdmin, (req, res) => {
    const challenges = db.listChallenges();
    const totalAvailablePoints = challenges.reduce((acc, c) => acc + c.points, 0);
    res.status(200).json({
      admin: req.admin,
      eventState: db.getEventState(),
      challengeConfig: {
        totalChallenges: challenges.length,
        totalAvailablePoints,
        unlockedCount: challenges.filter((c) => c.lockMode === 'unlocked').length,
        lockedCount: challenges.filter((c) => c.lockMode === 'locked').length,
        autoCount: challenges.filter((c) => c.lockMode === 'auto').length,
      },
      auditLogs: db.listAuditLogs(30),
    });
  });

  router.put('/settings/profile', requireAdmin, (req, res) => {
    const fullName = String(req.body?.fullName || '').trim();
    const emailCheck = validateEmail(req.body?.email);
    if (!fullName || fullName.length < 2 || fullName.length > 80) {
      return res.status(400).json({ error: 'Enter a valid administrator name.' });
    }
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error });
    }

    const updatedAdmin = db.updateAdminProfile(req.admin.id, {
      fullName,
      email: emailCheck.value,
    });
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'UPDATE_ADMIN_PROFILE',
      target: req.admin.username,
      details: `Updated admin contact email to ${emailCheck.value}`,
    });
    return res.status(200).json({
      message: 'Administrator profile updated.',
      admin: updatedAdmin,
    });
  });

  router.put('/settings/event', requireAdmin, (req, res) => {
    const competitionName = String(req.body?.competitionName || '').trim();
    const organizationName = String(req.body?.organizationName || '').trim();
    const scoringMode = String(req.body?.scoringMode || '').trim();
    if (!competitionName || !organizationName || !scoringMode) {
      return res.status(400).json({ error: 'All event configuration fields are required.' });
    }

    const eventState = db.updateEventConfig({
      competitionName,
      organizationName,
      scoringMode,
    });
    db.addAuditLog({
      adminUsername: req.admin.username,
      action: 'UPDATE_EVENT_CONFIG',
      target: 'Event Configuration',
      details: `${competitionName} | ${organizationName} | ${scoringMode}`,
    });
    return res.status(200).json({
      message: 'Event configuration updated.',
      eventState,
    });
  });

  router.put('/settings/password', requireAdmin, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required.' });
      }
      const pwCheck = validatePassword(newPassword);
      if (!pwCheck.valid) {
        return res.status(400).json({ error: pwCheck.error });
      }

      const adminRow = db.findAdminAuthByUsername(req.admin.username);
      const matches = await verifyPassword(currentPassword, adminRow.password_hash);
      if (!matches) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }

      const nextHash = await hashPassword(newPassword);
      db.updateAdminPassword(req.admin.id, nextHash);
      db.addAuditLog({
        adminUsername: req.admin.username,
        action: 'CHANGE_ADMIN_PASSWORD',
        target: req.admin.username,
        details: 'Updated administrator password hash',
      });

      return res.status(200).json({ message: 'Administrator password changed.' });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createAdminRouter };
