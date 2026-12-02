const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/db/database');
const { createApp } = require('../src/server');

describe('COLD CIPHER Admin Control Center & RBAC', () => {
  let db;
  let server;
  let baseUrl;
  let playerCookie;
  let adminCookie;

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

    const teamRes = await fetch(`${baseUrl}/api/auth/create-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'Admin Test Squad',
        leaderName: 'Rohan Verma',
        leaderRegisterNumber: '24BCS301',
        leaderEmail: 'rohan@srcas.ac.in',
        participantName: 'Ananya S',
        participantRegisterNumber: '24BCS302',
        participantEmail: 'ananya@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });
    assert.equal(teamRes.status, 201);
    playerCookie = teamRes.headers.get('set-cookie').split(';')[0];
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('enforces strict role-based access control on /api/admin/*', async () => {
    // Unauthenticated rejected
    const unauthRes = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(unauthRes.status, 401);

    // Player cookie cannot access admin endpoints
    const playerAttempt = await fetch(`${baseUrl}/api/admin/challenges`, {
      headers: { Cookie: playerCookie },
    });
    assert.equal(playerAttempt.status, 401);

    // Wrong admin credentials rejected
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'CYBERCLUB', password: 'WRONG' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid admin credentials (CYBERCLUB / SRCAS2K26) succeed
    const goodLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'CYBERCLUB', password: 'SRCAS2K26' }),
    });
    assert.equal(goodLogin.status, 200);
    const body = await goodLogin.json();
    assert.equal(body.role, 'ADMIN');
    assert.equal(body.admin.username, 'CYBERCLUB');
    adminCookie = goodLogin.headers.get('set-cookie').split(';')[0];
  });

  it('unlocks/locks/edits challenges and pauses/resumes event with immediate player reflection', async () => {
    // Unlock all challenges
    const unlockAll = await fetch(`${baseUrl}/api/admin/challenges/unlock-all`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(unlockAll.status, 200);

    // Player can now access Level 5 directly
    const lvl5 = await fetch(`${baseUrl}/api/challenges/5`, {
      headers: { Cookie: playerCookie },
    });
    assert.equal(lvl5.status, 200);

    // Admin locks Level 5 individually -> player immediately gets 403
    const lock5 = await fetch(`${baseUrl}/api/admin/challenges/5/lock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ lockMode: 'locked' }),
    });
    assert.equal(lock5.status, 200);

    const lvl5Blocked = await fetch(`${baseUrl}/api/challenges/5`, {
      headers: { Cookie: playerCookie },
    });
    assert.equal(lvl5Blocked.status, 403);

    // Admin pauses event -> player submissions blocked (403)
    const pauseRes = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'PAUSED' }),
    });
    assert.equal(pauseRes.status, 200);

    const pausedSubmit = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
      body: JSON.stringify({ answer: 'HELLO' }),
    });
    assert.equal(pausedSubmit.status, 403);

    // Admin resumes event -> player can submit again
    await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'LIVE' }),
    });

    const liveSubmit = await fetch(`${baseUrl}/api/challenges/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: playerCookie },
      body: JSON.stringify({ answer: 'HELLO' }),
    });
    assert.equal(liveSubmit.status, 200);
    const submitBody = await liveSubmit.json();
    assert.equal(submitBody.correct, true);

    // Admin overview, participants, submissions, and audit logs return genuine data
    const overview = await (
      await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.equal(overview.stats.totalRegisteredPlayers, 2);
    assert.equal(overview.stats.challengesCompleted, 1);
    assert.equal(overview.stats.totalSubmissions, 1);
    assert.equal(overview.stats.topPlayer.name, 'Admin Test Squad');

    const subs = await (
      await fetch(`${baseUrl}/api/admin/submissions`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.equal(subs.submissions.length, 1);
    assert.equal(subs.submissions[0].submittedAnswer, 'HELLO');

    // Verify Level 10 multi-layer boss engine reconfiguration via admin edit
    const level10Before = await (
      await fetch(`${baseUrl}/api/challenges/10`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(level10Before.challenge.ciphertext, 'QEB NRFZH YOLTK CLU');
    assert.equal(level10Before.challenge.difficulty, 'FINAL BOSS');

    const bossEdit = await fetch(`${baseUrl}/api/admin/challenges/10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        title: 'OPERATION COLD CIPHER',
        difficulty: 'FINAL BOSS',
        cipher: 'Multi-layer Encryption',
        points: 500,
        description: 'Updated multi-layer boss.',
        ciphertext: 'QEB NRFZH YOLTK CLU',
        cipherInfo: 'Caesar (-3) + Base64',
        hint: 'Decode Base64 then shift +3.',
        answer: 'THE QUICK BROWN FOX',
        layers: [{ type: 'caesar', shift: -3 }, { type: 'base64' }],
        regenerateFromLayers: true,
      }),
    });
    assert.equal(bossEdit.status, 200);
    const bossEditBody = await bossEdit.json();
    assert.equal(
      bossEditBody.challenge.ciphertext,
      Buffer.from('QEB NRFZH YOLTK CLU', 'utf8').toString('base64')
    );

    const eventRes = await (
      await fetch(`${baseUrl}/api/admin/event`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.ok(eventRes.auditLogs.length >= 4);
  });

  it('removes a participant via admin, invalidates their session, and causes 401 termination', async () => {
    // 1. Register a test player
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Target Participant',
        registerNumber: '24BCS999',
        email: 'target999@srcas.ac.in',
        password: 'PlayerPass#2026',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    const activePlayerCookie = regRes.headers.get('set-cookie').split(';')[0];
    const subjectKey = `player:${regData.player.id}`;

    // 2. Active player can access dashboard
    const dashBefore = await fetch(`${baseUrl}/api/dashboard/overview`, {
      headers: { Cookie: activePlayerCookie },
    });
    assert.equal(dashBefore.status, 200);

    // 3. Admin lists participants and sees the player
    const partListBefore = await (
      await fetch(`${baseUrl}/api/admin/participants`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.ok(partListBefore.participants.some((p) => p.subjectKey === subjectKey));

    // 4. Admin removes the participant
    const removeRes = await fetch(`${baseUrl}/api/admin/participants/${encodeURIComponent(subjectKey)}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(removeRes.status, 200);
    const removeBody = await removeRes.json();
    assert.ok(removeBody.message.includes('removed'));

    // 5. Participant is gone from admin participants list
    const partListAfter = await (
      await fetch(`${baseUrl}/api/admin/participants`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.ok(!partListAfter.participants.some((p) => p.subjectKey === subjectKey));

    // 6. Terminated participant's next request receives 401 Unauthorized
    const dashAfter = await fetch(`${baseUrl}/api/dashboard/overview`, {
      headers: { Cookie: activePlayerCookie },
    });
    assert.equal(dashAfter.status, 401);

    // 7. Session endpoint /me also reports 401
    const meAfter = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: activePlayerCookie },
    });
    assert.equal(meAfter.status, 401);
  });

  it('manages competition timings: starts when LIVE, freezes when PAUSED, and refreshes to 00:00 when STOPPED', async () => {
    // 1. Reset timer to 00:00 and STOPPED
    const stopRes = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'STOPPED', resetTimer: true }),
    });
    assert.equal(stopRes.status, 200);
    const stopBody = await stopRes.json();
    assert.equal(stopBody.eventState.status, 'STOPPED');
    assert.equal(stopBody.eventState.elapsedSeconds, 0);
    assert.equal(stopBody.eventState.isTimerRunning, false);

    // Verify player overview also sees 00:00 and STOPPED
    const playerOvStopped = await (
      await fetch(`${baseUrl}/api/dashboard/overview`, {
        headers: { Cookie: playerCookie },
      })
    ).json();
    assert.equal(playerOvStopped.eventState.elapsedSeconds, 0);
    assert.equal(playerOvStopped.eventState.isTimerRunning, false);

    // 2. Start Event (LIVE) -> timer starts running
    const startRes = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'LIVE' }),
    });
    assert.equal(startRes.status, 200);
    const startBody = await startRes.json();
    assert.equal(startBody.eventState.status, 'LIVE');
    assert.equal(startBody.eventState.isTimerRunning, true);
    assert.ok(startBody.eventState.timerStartedAt);

    // Wait a brief period (1.1s)
    await new Promise((r) => setTimeout(r, 1100));

    // 3. Pause Event -> timer freezes
    const pauseRes = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'PAUSED' }),
    });
    assert.equal(pauseRes.status, 200);
    const pauseBody = await pauseRes.json();
    assert.equal(pauseBody.eventState.status, 'PAUSED');
    assert.equal(pauseBody.eventState.isTimerRunning, false);
    const frozenSeconds = pauseBody.eventState.elapsedSeconds;
    assert.ok(frozenSeconds >= 1, 'Timer should have accumulated at least 1 second');

    // Wait 400ms to verify it remains frozen
    await new Promise((r) => setTimeout(r, 400));
    const stillFrozenRes = await (
      await fetch(`${baseUrl}/api/admin/event`, {
        headers: { Cookie: adminCookie },
      })
    ).json();
    assert.equal(
      stillFrozenRes.eventState.elapsedSeconds,
      frozenSeconds,
      'Timer must remain frozen while PAUSED'
    );

    // 4. Resume Event -> timer continues advancing from frozenSeconds
    const resumeRes = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'LIVE' }),
    });
    assert.equal(resumeRes.status, 200);
    const resumeBody = await resumeRes.json();
    assert.equal(resumeBody.eventState.isTimerRunning, true);

    // 5. Explicit Reset to 00:00 -> resets timer back to 0
    const resetRes = await fetch(`${baseUrl}/api/admin/event/timer/reset`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(resetRes.status, 200);
    const resetBody = await resetRes.json();
    assert.equal(resetBody.eventState.elapsedSeconds, 0);
    assert.equal(resetBody.eventState.isTimerRunning, false);

    // Re-enable LIVE so teardown is clean
    await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'LIVE' }),
    });
  });
});
