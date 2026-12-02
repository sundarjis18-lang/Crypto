const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/db/database');
const { createApp } = require('../src/server');
const { hashPassword, verifyPassword } = require('../src/security/password');

describe('COLD CIPHER authentication & team registration API', () => {
  let db;
  let server;
  let baseUrl;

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

  it('hashes passwords with scrypt and never stores plaintext', async () => {
    const hash = await hashPassword('CipherKey#2026');
    assert.ok(hash.startsWith('scrypt$'));
    assert.ok(!hash.includes('CipherKey#2026'));
    assert.equal(await verifyPassword('CipherKey#2026', hash), true);
    assert.equal(await verifyPassword('WrongPass#2026', hash), false);
  });

  it('creates a team, prevents duplicates, and authenticates via team-login without exposing any team code', async () => {
    const createRes = await fetch(`${baseUrl}/api/auth/create-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'Cipher Vanguard',
        leaderName: 'Aarav Krishnan',
        leaderRegisterNumber: '24bcs108',
        leaderEmail: 'Aarav.K@srcas.ac.in',
        participantName: 'Diya Menon',
        participantRegisterNumber: '24bcs114',
        participantEmail: 'Diya.M@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });

    assert.equal(createRes.status, 201);
    const createBody = await createRes.json();
    assert.equal(createBody.team.teamName, 'Cipher Vanguard');
    assert.equal(createBody.team.teamCode, undefined);
    assert.equal(createBody.team.leader.registerNumber, '24BCS108');
    assert.equal(createBody.team.participant.registerNumber, '24BCS114');

    // Verify stored team password in SQLite is hashed, not plaintext
    const teamRow = db.raw
      .prepare('SELECT password_hash FROM teams WHERE team_name = ?')
      .get('Cipher Vanguard');
    assert.ok(teamRow.password_hash.startsWith('scrypt$'));
    assert.notEqual(teamRow.password_hash, 'CipherPass#2026');

    // Reject duplicate team name / register numbers / emails
    const dupRes = await fetch(`${baseUrl}/api/auth/create-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'cipher vanguard',
        leaderName: 'Other Leader',
        leaderRegisterNumber: '24BCS114',
        leaderEmail: 'new1@srcas.ac.in',
        participantName: 'Other Member',
        participantRegisterNumber: '24BCS200',
        participantEmail: 'aarav.k@srcas.ac.in',
        password: 'CipherPass#2026',
      }),
    });
    assert.equal(dupRes.status, 409);
    const dupBody = await dupRes.json();
    assert.ok(dupBody.fieldErrors.teamName);
    assert.ok(dupBody.fieldErrors.leaderRegisterNumber);
    assert.ok(dupBody.fieldErrors.participantEmail);

    // Reject join-team endpoint (removed)
    const joinRes = await fetch(`${baseUrl}/api/auth/join-team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamName: 'Cipher Vanguard' }),
    });
    assert.equal(joinRes.status, 404);

    // Team login with Team Name + Password
    const loginRes = await fetch(`${baseUrl}/api/auth/team-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamName: 'cipher vanguard',
        password: 'CipherPass#2026',
        rememberMe: true,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.team.teamName, 'Cipher Vanguard');
    assert.equal(loginBody.team.teamCode, undefined);
    const loginCookie = loginRes.headers.get('set-cookie').split(';')[0];

    // Check /me session endpoint returns team
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: loginCookie },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.authenticated, true);
    assert.equal(meBody.kind, 'team');
    assert.equal(meBody.team.teamName, 'Cipher Vanguard');

    // Logout clears session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: loginCookie },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: loginCookie },
    });
    assert.equal(meAfterLogout.status, 401);
  });

  it('records password reset requests without leaking account existence', async () => {
    const res = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'unknown@srcas.ac.in' }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.message);
  });

  it('creates a single player, prevents duplicates, and authenticates via login with session cookie', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Vikram Seth',
        registerNumber: '24bcs201',
        email: 'vikram.seth@srcas.ac.in',
        password: 'PlayerPass#2026',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    assert.equal(regBody.player.fullName, 'Vikram Seth');
    assert.equal(regBody.player.registerNumber, '24BCS201');
    assert.equal(regBody.player.email, 'vikram.seth@srcas.ac.in');
    assert.ok(regRes.headers.get('set-cookie'), 'Cookie set on register');

    // Duplicate check
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Vikram Duplicate',
        registerNumber: '24bcs201',
        email: 'other@srcas.ac.in',
        password: 'PlayerPass#2026',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Login via register number
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '24bcs201',
        password: 'PlayerPass#2026',
        rememberMe: true,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.player.registerNumber, '24BCS201');
    const sessionCookie = loginRes.headers.get('set-cookie').split(';')[0];

    // Verify /api/auth/me returns single player
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.authenticated, true);
    assert.equal(meBody.kind, 'player');
    assert.equal(meBody.player.registerNumber, '24BCS201');

    // Verify dashboard overview works for single player
    const dashRes = await fetch(`${baseUrl}/api/dashboard/overview`, {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(dashRes.status, 200);
    const dashBody = await dashRes.json();
    assert.equal(dashBody.agent.registerNumber, '24BCS201');
    assert.equal(dashBody.agent.displayName, 'Vikram Seth');
    assert.equal(dashBody.stats.totalPoints, 0);
  });
});
