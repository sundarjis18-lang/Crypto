const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/db/database');
const { createApp } = require('../src/server');

const EXPECTED_ANSWERS = [
  'hello',
  'THE AGENT',
  'secret',
  'sos',
  'cyber',
  'crypto',
  'hello',
  'encrypt',
  'hello',
  'the quick brown fox',
];

describe('COLD CIPHER player dashboard, challenges & leaderboard API', () => {
  let db;
  let server;
  let baseUrl;
  let teamCookie;

  before(async () => {
    db = createDatabase(':memory:');
    const { app } = createApp({ db, rateLimit: false });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('rejects unauthenticated requests to dashboard endpoints', async () => {
    for (const path of [
      '/api/dashboard/overview',
      '/api/challenges',
      '/api/challenges/1',
      '/api/leaderboard',
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401);
    }
  });

  it('enforces challenge locking, case/whitespace normalization, duplicate-point prevention, and live leaderboard', async () => {
    // Create Team A
    const createRes = await fetch(`${baseUrl}/api/auth/create-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'Steep Squad',
        leaderName: 'Aarav Krishnan',
        leaderRegisterNumber: '24BCS108',
        leaderEmail: 'aarav@srcas.ac.in',
        participantName: 'Diya Menon',
        participantRegisterNumber: '24BCS114',
        participantEmail: 'diya@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });
    assert.equal(createRes.status, 201);
    teamCookie = createRes.headers.get('set-cookie').split(';')[0];

    // Create Team B (with 0 points) to verify leaderboard ordering & masking
    await fetch(`${baseUrl}/api/auth/create-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'Zero Team',
        leaderName: 'Kiran Raj',
        leaderRegisterNumber: '24BCS201',
        leaderEmail: 'kiran@srcas.ac.in',
        participantName: 'Meera Nair',
        participantRegisterNumber: '24BCS202',
        participantEmail: 'meera@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });

    // Overview starts with 0 points and Level 1 available, Levels 2-10 locked
    const overviewRes = await fetch(`${baseUrl}/api/dashboard/overview`, {
      headers: { Cookie: teamCookie },
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.stats.totalPoints, 0);
    assert.equal(overview.stats.completedCount, 0);
    assert.equal(overview.stats.totalChallenges, 10);
    assert.equal(overview.challenges.length, 10);
    assert.equal(overview.challenges[0].status, 'available');
    assert.equal(overview.challenges[1].status, 'locked');

    // Locked challenge access is blocked (403)
    const lockedRes = await fetch(`${baseUrl}/api/challenges/2`, {
      headers: { Cookie: teamCookie },
    });
    assert.equal(lockedRes.status, 403);

    const lockedSubmitRes = await fetch(`${baseUrl}/api/challenges/2/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ answer: 'THE AGENT' }),
    });
    assert.equal(lockedSubmitRes.status, 403);

    // Open Level 1 and verify answer/hint are not leaked
    const level1Res = await fetch(`${baseUrl}/api/challenges/1`, {
      headers: { Cookie: teamCookie },
    });
    assert.equal(level1Res.status, 200);
    const level1Body = await level1Res.json();
    assert.equal(level1Body.challenge.answer, undefined);
    assert.equal(level1Body.challenge.hint, undefined);
    assert.equal(level1Body.challenge.ciphertext, 'KHOOR');
    assert.equal(level1Body.challenge.difficulty, 'EASY');

    // Incorrect submission decreases accuracy and does not unlock Level 2
    const wrongRes = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ answer: 'WRONG GUESS' }),
    });
    assert.equal(wrongRes.status, 200);
    const wrongBody = await wrongRes.json();
    assert.equal(wrongBody.correct, false);
    assert.equal(wrongBody.pointsAwarded, 0);
    assert.equal(wrongBody.stats.accuracy, 0);
    assert.equal(wrongBody.challenges[1].status, 'locked');

    // Correct submission with lowercase & extra spaces awards 100 pts and unlocks Level 2
    const rightRes = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ answer: '   hello   ' }),
    });
    assert.equal(rightRes.status, 200);
    const rightBody = await rightRes.json();
    assert.equal(rightBody.correct, true);
    assert.equal(rightBody.alreadySolved, false);
    assert.equal(rightBody.pointsAwarded, 100);
    assert.equal(rightBody.unlockedNextId, 2);
    assert.equal(rightBody.stats.totalPoints, 100);
    assert.equal(rightBody.stats.completedCount, 1);
    assert.equal(rightBody.stats.accuracy, 50);
    assert.equal(rightBody.challenges[0].status, 'completed');
    assert.equal(rightBody.challenges[1].status, 'available');

    // Duplicate submission must NOT award duplicate points
    const dupSubmitRes = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ answer: 'HELLO' }),
    });
    assert.equal(dupSubmitRes.status, 200);
    const dupSubmitBody = await dupSubmitRes.json();
    assert.equal(dupSubmitBody.correct, true);
    assert.equal(dupSubmitBody.alreadySolved, true);
    assert.equal(dupSubmitBody.pointsAwarded, 0);
    assert.equal(dupSubmitBody.stats.totalPoints, 100);

    // Solve levels 2 through 10 sequentially
    for (let id = 2; id <= 10; id += 1) {
      const res = await fetch(`${baseUrl}/api/challenges/${id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
        body: JSON.stringify({ answer: EXPECTED_ANSWERS[id - 1] }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.correct, true, `Level ${id} should validate correctly`);
    }

    // Verify final stats (2,100 total points) and leaderboard masking
    const finalOverview = await (
      await fetch(`${baseUrl}/api/dashboard/overview`, {
        headers: { Cookie: teamCookie },
      })
    ).json();
    assert.equal(finalOverview.stats.totalPoints, 2100);
    assert.equal(finalOverview.stats.completedCount, 10);
    assert.equal(finalOverview.stats.currentRank, 1);

    const lbRes = await fetch(`${baseUrl}/api/leaderboard`, {
      headers: { Cookie: teamCookie },
    });
    assert.equal(lbRes.status, 200);
    const lb = await lbRes.json();
    assert.equal(lb.entries.length, 2);
    assert.equal(lb.entries[0].name, 'Steep Squad');
    assert.equal(lb.entries[0].isCurrentUser, true);
    assert.equal(lb.entries[0].maskedRegisterNumber, '24****08');
    assert.equal(lb.entries[0].totalPoints, 2100);
    assert.equal(lb.entries[1].name, 'Zero Team');
    assert.equal(lb.entries[1].maskedRegisterNumber, '24****01');
  });

  it('enforces progressive hint penalty system across Easy, Medium, Hard, and Final Boss challenges', async () => {
    // Register a fresh single player
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Hint Detective',
        registerNumber: '24BCS999',
        email: 'hint.detective@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });
    assert.equal(regRes.status, 201);
    const playerCookie = regRes.headers.get('set-cookie').split(';')[0];

    // 1. Level 1 (Easy): 100 pts original, 10 pts penalty/hint, max 3 hints
    const l1Detail = await (
      await fetch(`${baseUrl}/api/challenges/1`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l1Detail.challenge.points, 100);
    assert.equal(l1Detail.challenge.penaltyPerHint, 10);
    assert.equal(l1Detail.challenge.maxHints, 3);
    assert.equal(l1Detail.challenge.unlockedHintsCount, 0);
    assert.equal(l1Detail.challenge.currentPossibleReward, 100);
    assert.equal(l1Detail.challenge.nextHintPenalty, 10);
    assert.equal(l1Detail.challenge.remainingRewardAfterNext, 90);
    assert.equal(l1Detail.challenge.unlockedHints.length, 0);

    // Reveal Hint 1
    const h1Res = await fetch(`${baseUrl}/api/challenges/1/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    assert.equal(h1Res.status, 200);
    const h1Body = await h1Res.json();
    assert.equal(h1Body.hintTelemetry.unlockedCount, 1);
    assert.equal(h1Body.hintTelemetry.currentPossibleReward, 90);
    assert.equal(h1Body.hintTelemetry.nextHintPenalty, 10);
    assert.equal(h1Body.hintTelemetry.remainingRewardAfterNext, 80);
    assert.equal(
      h1Body.hintTelemetry.unlockedHints[0].text,
      'This is a substitution cipher.'
    );
    assert.equal(h1Body.hintTelemetry.unlockedHints[0].penalty, 10);

    // Reveal Hint 2
    const h2Res = await fetch(`${baseUrl}/api/challenges/1/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    assert.equal(h2Res.status, 200);
    const h2Body = await h2Res.json();
    assert.equal(h2Body.hintTelemetry.unlockedCount, 2);
    assert.equal(h2Body.hintTelemetry.currentPossibleReward, 80);
    assert.equal(
      h2Body.hintTelemetry.unlockedHints[1].text,
      'Each letter moves forward by three positions.'
    );

    // Reveal Hint 3 (Maximum for Easy)
    const h3Res = await fetch(`${baseUrl}/api/challenges/1/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    assert.equal(h3Res.status, 200);
    const h3Body = await h3Res.json();
    assert.equal(h3Body.hintTelemetry.unlockedCount, 3);
    assert.equal(h3Body.hintTelemetry.currentPossibleReward, 70);
    assert.equal(h3Body.hintTelemetry.allHintsUnlocked, true);
    assert.equal(
      h3Body.hintTelemetry.unlockedHints[2].text,
      'Reverse the shift to recover the original word.'
    );

    // Revealing beyond max hints is rejected with 400
    const h4Res = await fetch(`${baseUrl}/api/challenges/1/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    assert.equal(h4Res.status, 400);

    // Solved with 3 hints: reward must be exactly 70 pts (100 - 30)
    const solveL1 = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
      body: JSON.stringify({ answer: 'HELLO' }),
    });
    assert.equal(solveL1.status, 200);
    const solveL1Body = await solveL1.json();
    assert.equal(solveL1Body.correct, true);
    assert.equal(solveL1Body.pointsAwarded, 70);
    assert.equal(solveL1Body.hintPenaltyDeducted, 30);
    assert.equal(solveL1Body.stats.totalPoints, 70);
    assert.equal(solveL1Body.stats.totalHintsUsed, 3);
    assert.equal(solveL1Body.stats.totalHintPenalties, 30);

    // Check overview includes hint stats
    const ov = await (
      await fetch(`${baseUrl}/api/dashboard/overview`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(ov.stats.totalHintsUsed, 3);
    assert.equal(ov.stats.totalHintPenalties, 30);

    // Unlock all challenges via Admin to test Medium (5), Hard (8), and Final Boss (10)
    const adminLoginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'CYBERCLUB', password: 'SRCAS2K26' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminCookie = adminLoginRes.headers.get('set-cookie').split(';')[0];

    const unlockAllRes = await fetch(`${baseUrl}/api/admin/challenges/unlock-all`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(unlockAllRes.status, 200);

    // 2. Level 5 (Medium): 200 original pts, 25 pts penalty per hint
    const l5Detail = await (
      await fetch(`${baseUrl}/api/challenges/5`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l5Detail.challenge.points, 200);
    assert.equal(l5Detail.challenge.penaltyPerHint, 25);
    assert.equal(l5Detail.challenge.maxHints, 3);

    // Reveal 1 hint on Level 5
    const l5Hint = await (
      await fetch(`${baseUrl}/api/challenges/5/hint`, {
        method: 'POST',
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l5Hint.hintTelemetry.currentPossibleReward, 175);
    assert.equal(
      l5Hint.hintTelemetry.unlockedHints[0].text,
      'The message is written in binary.'
    );

    // Submit Level 5 answer: awards 175 pts
    const solveL5 = await (
      await fetch(`${baseUrl}/api/challenges/5/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
        body: JSON.stringify({ answer: 'CYBER' }),
      })
    ).json();
    assert.equal(solveL5.correct, true);
    assert.equal(solveL5.pointsAwarded, 175);
    assert.equal(solveL5.hintPenaltyDeducted, 25);

    // 3. Level 8 (Hard): 300 original pts, 50 pts penalty per hint
    const l8Detail = await (
      await fetch(`${baseUrl}/api/challenges/8`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l8Detail.challenge.points, 300);
    assert.equal(l8Detail.challenge.penaltyPerHint, 50);

    // Reveal 2 hints on Level 8 (penalty = 100)
    await fetch(`${baseUrl}/api/challenges/8/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    const l8Hint2 = await (
      await fetch(`${baseUrl}/api/challenges/8/hint`, {
        method: 'POST',
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l8Hint2.hintTelemetry.currentPossibleReward, 200);
    assert.equal(
      l8Hint2.hintTelemetry.unlockedHints[1].text,
      'Reverse the Atbash transformation first.'
    );

    // Submit Level 8: awards 200 pts
    const solveL8 = await (
      await fetch(`${baseUrl}/api/challenges/8/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
        body: JSON.stringify({ answer: 'ENCRYPT' }),
      })
    ).json();
    assert.equal(solveL8.correct, true);
    assert.equal(solveL8.pointsAwarded, 200);
    assert.equal(solveL8.hintPenaltyDeducted, 100);

    // 4. Level 10 (Final Boss): 500 original pts, 200 pts penalty, maxHints = 1
    const l10Detail = await (
      await fetch(`${baseUrl}/api/challenges/10`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l10Detail.challenge.points, 500);
    assert.equal(l10Detail.challenge.penaltyPerHint, 200);
    assert.equal(l10Detail.challenge.maxHints, 1);

    // Reveal the 1 hint on Final Boss
    const l10Hint = await (
      await fetch(`${baseUrl}/api/challenges/10/hint`, {
        method: 'POST',
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(l10Hint.hintTelemetry.currentPossibleReward, 300);
    assert.equal(l10Hint.hintTelemetry.allHintsUnlocked, true);
    assert.equal(
      l10Hint.hintTelemetry.unlockedHints[0].text,
      'The intercepted message uses a Caesar cipher with a shift of three.'
    );

    // Trying to reveal another hint on Boss fails (only 1 allowed)
    const l10Blocked = await fetch(`${baseUrl}/api/challenges/10/hint`, {
      method: 'POST',
      headers: { Cookie: playerCookie },
    });
    assert.equal(l10Blocked.status, 400);

    // Submit Level 10: awards 300 pts
    const solveL10 = await (
      await fetch(`${baseUrl}/api/challenges/10/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
        body: JSON.stringify({ answer: 'THE QUICK BROWN FOX' }),
      })
    ).json();
    assert.equal(solveL10.correct, true);
    assert.equal(solveL10.pointsAwarded, 300);
    assert.equal(solveL10.hintPenaltyDeducted, 200);

    // 5. Verify Admin Hint Analytics API
    const adminAnalyticsRes = await fetch(`${baseUrl}/api/admin/hints/analytics`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminAnalyticsRes.status, 200);
    const adminAnalytics = await adminAnalyticsRes.json();
    assert.ok(adminAnalytics.analytics);
    assert.ok(adminAnalytics.analytics.totalHintsUsed >= 7); // 3 (L1) + 1 (L5) + 2 (L8) + 1 (L10)
    assert.ok(adminAnalytics.analytics.playersUsingHints >= 1);
    assert.ok(Array.isArray(adminAnalytics.analytics.challenges));
    assert.equal(adminAnalytics.analytics.challenges.length, 10);

    const ch1Stats = adminAnalytics.analytics.challenges.find((c) => c.id === 1);
    assert.ok(ch1Stats.hintsUsedCount >= 3);
    assert.ok(ch1Stats.totalPenalties >= 30);
  });
});
