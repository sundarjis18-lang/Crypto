const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { CHALLENGES } = require('../challenges/catalog');
const { hashPasswordSync } = require('../security/password');

function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      register_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      player_id INTEGER NOT NULL,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      user_agent TEXT,
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER,
      identifier TEXT NOT NULL,
      token_hash TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      leader_player_id INTEGER NOT NULL,
      participant_player_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT,
      FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS team_sessions (
      id TEXT PRIMARY KEY,
      team_id INTEGER NOT NULL,
      role TEXT NOT NULL DEFAULT 'leader',
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      user_agent TEXT,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS challenge_solves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_key TEXT NOT NULL,
      challenge_id INTEGER NOT NULL,
      points_awarded INTEGER NOT NULL,
      solved_at TEXT NOT NULL,
      UNIQUE(subject_key, challenge_id)
    );

    CREATE TABLE IF NOT EXISTS challenge_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_key TEXT NOT NULL,
      challenge_id INTEGER NOT NULL,
      submitted_answer TEXT,
      is_correct INTEGER NOT NULL,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      attempted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenge_hint_unlocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_key TEXT NOT NULL,
      challenge_id INTEGER NOT NULL,
      hint_index INTEGER NOT NULL,
      penalty_applied INTEGER NOT NULL,
      unlocked_at TEXT NOT NULL,
      UNIQUE(subject_key, challenge_id, hint_index),
      FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      cipher TEXT NOT NULL,
      points INTEGER NOT NULL,
      description TEXT NOT NULL,
      ciphertext TEXT NOT NULL,
      cipher_info TEXT NOT NULL,
      hint TEXT NOT NULL,
      hints_json TEXT,
      penalty_per_hint INTEGER NOT NULL DEFAULT 10,
      max_hints INTEGER NOT NULL DEFAULT 3,
      answer TEXT NOT NULL,
      layers_json TEXT,
      lock_mode TEXT NOT NULL DEFAULT 'auto',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      status TEXT NOT NULL DEFAULT 'LIVE',
      competition_name TEXT NOT NULL DEFAULT 'COLD CIPHER',
      organization_name TEXT NOT NULL DEFAULT 'SRCAS Cyber Security Club',
      scoring_mode TEXT NOT NULL DEFAULT 'Standard Dynamic Points',
      elapsed_seconds INTEGER NOT NULL DEFAULT 0,
      timer_started_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      user_agent TEXT,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_username TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Ensure new columns on pre-existing challenge_attempts tables
  const attemptCols = db.prepare('PRAGMA table_info(challenge_attempts)').all();
  if (!attemptCols.some((c) => c.name === 'submitted_answer')) {
    db.exec('ALTER TABLE challenge_attempts ADD COLUMN submitted_answer TEXT');
  }
  if (!attemptCols.some((c) => c.name === 'points_awarded')) {
    db.exec(
      'ALTER TABLE challenge_attempts ADD COLUMN points_awarded INTEGER NOT NULL DEFAULT 0'
    );
  }

  const challengeCols = db.prepare('PRAGMA table_info(challenges)').all();
  if (!challengeCols.some((c) => c.name === 'layers_json')) {
    db.exec('ALTER TABLE challenges ADD COLUMN layers_json TEXT');
  }
  if (!challengeCols.some((c) => c.name === 'hints_json')) {
    db.exec('ALTER TABLE challenges ADD COLUMN hints_json TEXT');
  }
  if (!challengeCols.some((c) => c.name === 'penalty_per_hint')) {
    db.exec('ALTER TABLE challenges ADD COLUMN penalty_per_hint INTEGER NOT NULL DEFAULT 10');
  }
  if (!challengeCols.some((c) => c.name === 'max_hints')) {
    db.exec('ALTER TABLE challenges ADD COLUMN max_hints INTEGER NOT NULL DEFAULT 3');
  }

  const eventCols = db.prepare('PRAGMA table_info(event_state)').all();
  if (!eventCols.some((c) => c.name === 'elapsed_seconds')) {
    db.exec('ALTER TABLE event_state ADD COLUMN elapsed_seconds INTEGER NOT NULL DEFAULT 0');
  }
  if (!eventCols.some((c) => c.name === 'timer_started_at')) {
    db.exec('ALTER TABLE event_state ADD COLUMN timer_started_at TEXT');
  }

  // Migrate legacy teams table that had a NOT NULL team_code column
  const teamColumns = db.prepare('PRAGMA table_info(teams)').all();
  if (teamColumns.some((col) => col.name === 'team_code')) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN IMMEDIATE;
      CREATE TABLE teams_migrated (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        team_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        leader_player_id INTEGER NOT NULL,
        participant_player_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        last_login_at TEXT,
        FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE,
        FOREIGN KEY (participant_player_id) REFERENCES players(id) ON DELETE CASCADE
      );
      INSERT INTO teams_migrated (id, team_name, password_hash, leader_player_id, participant_player_id, created_at, last_login_at)
      SELECT id, team_name, password_hash, leader_player_id, participant_player_id, created_at, last_login_at FROM teams;
      DROP TABLE teams;
      ALTER TABLE teams_migrated RENAME TO teams;
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Seed default challenges, event_state, and admin account if missing,
  // or upgrade v1 catalog (SECRET MESSAGE / Beginner) to the official 10 challenges.
  const seedNow = new Date().toISOString();
  const challengeCount = db.prepare('SELECT COUNT(*) AS c FROM challenges').get().c;
  const legacyChallenge1 = db
    .prepare('SELECT title, difficulty FROM challenges WHERE id = 1 LIMIT 1')
    .get();
  const shouldUpgradeLegacyCatalog =
    legacyChallenge1 &&
    legacyChallenge1.title === 'SECRET MESSAGE' &&
    legacyChallenge1.difficulty === 'Beginner';

  if (challengeCount === 0) {
    const seedChallenge = db.prepare(`
      INSERT INTO challenges (
        id, code, title, difficulty, cipher, points, description, ciphertext, cipher_info, hint, hints_json, penalty_per_hint, max_hints, answer, layers_json, lock_mode, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'auto', ?)
    `);
    for (const ch of CHALLENGES) {
      seedChallenge.run(
        ch.id,
        ch.code,
        ch.title,
        ch.difficulty,
        ch.cipher,
        ch.points,
        ch.description,
        ch.ciphertext,
        ch.cipherInfo,
        ch.hints && ch.hints[0] ? ch.hints[0] : (ch.hint || ''),
        JSON.stringify(ch.hints || []),
        ch.penaltyPerHint || 10,
        ch.maxHints || 3,
        ch.answer,
        JSON.stringify(ch.layers || []),
        seedNow
      );
    }
  } else if (shouldUpgradeLegacyCatalog) {
    const updateSeeded = db.prepare(`
      UPDATE challenges
      SET code = ?, title = ?, difficulty = ?, cipher = ?, points = ?, description = ?, ciphertext = ?, cipher_info = ?, hint = ?, hints_json = ?, penalty_per_hint = ?, max_hints = ?, answer = ?, layers_json = ?, updated_at = ?
      WHERE id = ?
    `);
    for (const ch of CHALLENGES) {
      updateSeeded.run(
        ch.code,
        ch.title,
        ch.difficulty,
        ch.cipher,
        ch.points,
        ch.description,
        ch.ciphertext,
        ch.cipherInfo,
        ch.hints && ch.hints[0] ? ch.hints[0] : (ch.hint || ''),
        JSON.stringify(ch.hints || []),
        ch.penaltyPerHint || 10,
        ch.maxHints || 3,
        ch.answer,
        JSON.stringify(ch.layers || []),
        seedNow,
        ch.id
      );
    }
  } else {
    // Ensure all existing challenges have progressive hints populated
    const updateChallengeHintsSeed = db.prepare(`
      UPDATE challenges
      SET hints_json = ?, penalty_per_hint = ?, max_hints = ?, hint = ?, updated_at = ?
      WHERE id = ? AND (hints_json IS NULL OR hints_json = '' OR hints_json = '[]')
    `);
    for (const ch of CHALLENGES) {
      updateChallengeHintsSeed.run(
        JSON.stringify(ch.hints || []),
        ch.penaltyPerHint || 10,
        ch.maxHints || 3,
        ch.hints && ch.hints[0] ? ch.hints[0] : (ch.hint || ''),
        seedNow,
        ch.id
      );
    }
  }

  const eventRow = db.prepare('SELECT id FROM event_state WHERE id = 1').get();
  if (!eventRow) {
    db.prepare(
      'INSERT INTO event_state (id, status, competition_name, organization_name, scoring_mode, elapsed_seconds, timer_started_at, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?, ?)'
    ).run('LIVE', 'COLD CIPHER', 'SRCAS Cyber Security Club', 'Standard Per-Level Points', 0, seedNow, seedNow);
  }

  const defaultAdmin = db
    .prepare('SELECT id FROM admins WHERE username = ? COLLATE NOCASE LIMIT 1')
    .get('CYBERCLUB');
  if (!defaultAdmin) {
    db.prepare(
      'INSERT INTO admins (username, full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      'CYBERCLUB',
      'SRCAS Cyber Club Administrator',
      'cyberclub@srcas.ac.in',
      hashPasswordSync('SRCAS2K26'),
      seedNow
    );
  }

  const statements = {
    findByEmail: db.prepare(
      'SELECT id, full_name, register_number, email, created_at, last_login_at FROM players WHERE email = ? COLLATE NOCASE LIMIT 1'
    ),
    findByRegisterNumber: db.prepare(
      'SELECT id, full_name, register_number, email, created_at, last_login_at FROM players WHERE register_number = ? COLLATE NOCASE LIMIT 1'
    ),
    findAuthByIdentifier: db.prepare(
      'SELECT id, full_name, register_number, email, password_hash, created_at, last_login_at FROM players WHERE email = ? COLLATE NOCASE OR register_number = ? COLLATE NOCASE LIMIT 1'
    ),
    insertPlayer: db.prepare(
      'INSERT INTO players (full_name, register_number, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ),
    findPublicById: db.prepare(
      'SELECT id, full_name, register_number, email, created_at, last_login_at FROM players WHERE id = ? LIMIT 1'
    ),
    updateLastLogin: db.prepare('UPDATE players SET last_login_at = ? WHERE id = ?'),
    insertSession: db.prepare(
      'INSERT INTO sessions (id, player_id, remember_me, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    findSessionWithPlayer: db.prepare(`
      SELECT
        s.id AS session_id,
        s.remember_me,
        s.expires_at,
        p.id,
        p.full_name,
        p.register_number,
        p.email,
        p.created_at,
        p.last_login_at
      FROM sessions s
      INNER JOIN players p ON p.id = s.player_id
      WHERE s.id = ? AND s.expires_at > ?
      LIMIT 1
    `),
    deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
    purgeExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    insertPasswordResetRequest: db.prepare(
      'INSERT INTO password_reset_requests (player_id, identifier, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
    ),

    // Team statements
    findTeamByName: db.prepare(`
      SELECT
        t.id,
        t.team_name,
        t.password_hash,
        t.created_at,
        t.last_login_at,
        l.id AS leader_id,
        l.full_name AS leader_name,
        l.register_number AS leader_register_number,
        l.email AS leader_email,
        p.id AS participant_id,
        p.full_name AS participant_name,
        p.register_number AS participant_register_number,
        p.email AS participant_email
      FROM teams t
      INNER JOIN players l ON l.id = t.leader_player_id
      INNER JOIN players p ON p.id = t.participant_player_id
      WHERE t.team_name = ? COLLATE NOCASE
      LIMIT 1
    `),
    findTeamById: db.prepare(`
      SELECT
        t.id,
        t.team_name,
        t.created_at,
        t.last_login_at,
        l.id AS leader_id,
        l.full_name AS leader_name,
        l.register_number AS leader_register_number,
        l.email AS leader_email,
        p.id AS participant_id,
        p.full_name AS participant_name,
        p.register_number AS participant_register_number,
        p.email AS participant_email
      FROM teams t
      INNER JOIN players l ON l.id = t.leader_player_id
      INNER JOIN players p ON p.id = t.participant_player_id
      WHERE t.id = ?
      LIMIT 1
    `),
    findTeamByMemberIdentifier: db.prepare(`
      SELECT t.id, t.team_name
      FROM teams t
      INNER JOIN players l ON l.id = t.leader_player_id
      INNER JOIN players p ON p.id = t.participant_player_id
      WHERE l.email = ? COLLATE NOCASE
         OR l.register_number = ? COLLATE NOCASE
         OR p.email = ? COLLATE NOCASE
         OR p.register_number = ? COLLATE NOCASE
      LIMIT 1
    `),
    insertTeam: db.prepare(
      'INSERT INTO teams (team_name, password_hash, leader_player_id, participant_player_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ),
    updateTeamLastLogin: db.prepare('UPDATE teams SET last_login_at = ? WHERE id = ?'),
    insertTeamSession: db.prepare(
      'INSERT INTO team_sessions (id, team_id, role, remember_me, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ),
    findTeamSessionWithTeam: db.prepare(`
      SELECT
        ts.id AS session_id,
        ts.role,
        ts.remember_me,
        ts.expires_at,
        t.id,
        t.team_name,
        t.created_at,
        t.last_login_at,
        l.id AS leader_id,
        l.full_name AS leader_name,
        l.register_number AS leader_register_number,
        l.email AS leader_email,
        p.id AS participant_id,
        p.full_name AS participant_name,
        p.register_number AS participant_register_number,
        p.email AS participant_email
      FROM team_sessions ts
      INNER JOIN teams t ON t.id = ts.team_id
      INNER JOIN players l ON l.id = t.leader_player_id
      INNER JOIN players p ON p.id = t.participant_player_id
      WHERE ts.id = ? AND ts.expires_at > ?
      LIMIT 1
    `),
    deleteTeamSession: db.prepare('DELETE FROM team_sessions WHERE id = ?'),
    purgeExpiredTeamSessions: db.prepare('DELETE FROM team_sessions WHERE expires_at <= ?'),

    // Challenge progress & leaderboard statements
    findSolvesBySubject: db.prepare(
      'SELECT challenge_id, points_awarded, solved_at FROM challenge_solves WHERE subject_key = ? ORDER BY challenge_id ASC'
    ),
    findSolveOne: db.prepare(
      'SELECT id, points_awarded, solved_at FROM challenge_solves WHERE subject_key = ? AND challenge_id = ? LIMIT 1'
    ),
    insertSolve: db.prepare(
      'INSERT INTO challenge_solves (subject_key, challenge_id, points_awarded, solved_at) VALUES (?, ?, ?, ?)'
    ),
    insertAttempt: db.prepare(
      'INSERT INTO challenge_attempts (subject_key, challenge_id, submitted_answer, is_correct, points_awarded, attempted_at) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    findHintUnlocksBySubjectAndChallenge: db.prepare(
      'SELECT hint_index, penalty_applied, unlocked_at FROM challenge_hint_unlocks WHERE subject_key = ? AND challenge_id = ? ORDER BY hint_index ASC'
    ),
    findHintUnlocksBySubject: db.prepare(
      'SELECT challenge_id, hint_index, penalty_applied, unlocked_at FROM challenge_hint_unlocks WHERE subject_key = ? ORDER BY challenge_id ASC, hint_index ASC'
    ),
    getHintStatsBySubject: db.prepare(
      'SELECT COUNT(*) AS hints_used, COALESCE(SUM(penalty_applied), 0) AS total_penalties FROM challenge_hint_unlocks WHERE subject_key = ?'
    ),
    insertHintUnlock: db.prepare(
      'INSERT INTO challenge_hint_unlocks (subject_key, challenge_id, hint_index, penalty_applied, unlocked_at) VALUES (?, ?, ?, ?, ?)'
    ),
    getGlobalHintStats: db.prepare(
      'SELECT COUNT(*) AS total_hints_used, COUNT(DISTINCT subject_key) AS players_using_hints, COALESCE(SUM(penalty_applied), 0) AS total_penalties FROM challenge_hint_unlocks'
    ),
    getHintStatsPerChallenge: db.prepare(
      'SELECT challenge_id, COUNT(*) AS hints_used, COUNT(DISTINCT subject_key) AS unique_players, COALESCE(SUM(penalty_applied), 0) AS total_penalties FROM challenge_hint_unlocks GROUP BY challenge_id'
    ),
    listAllChallenges: db.prepare('SELECT * FROM challenges ORDER BY id ASC'),
    findChallengeRowById: db.prepare('SELECT * FROM challenges WHERE id = ? LIMIT 1'),
    updateChallengeRow: db.prepare(`
      UPDATE challenges
      SET title = ?, difficulty = ?, cipher = ?, points = ?, description = ?, ciphertext = ?, cipher_info = ?, hint = ?, answer = ?, layers_json = ?, hints_json = ?, penalty_per_hint = ?, max_hints = ?, updated_at = ?
      WHERE id = ?
    `),
    updateChallengeLockMode: db.prepare(
      'UPDATE challenges SET lock_mode = ?, updated_at = ? WHERE id = ?'
    ),
    updateAllChallengeLockModes: db.prepare(
      'UPDATE challenges SET lock_mode = ?, updated_at = ?'
    ),
    getEventState: db.prepare('SELECT * FROM event_state WHERE id = 1 LIMIT 1'),
    updateEventStateStatus: db.prepare(
      'UPDATE event_state SET status = ?, updated_at = ? WHERE id = 1'
    ),
    updateEventStateFull: db.prepare(
      'UPDATE event_state SET status = ?, elapsed_seconds = ?, timer_started_at = ?, updated_at = ? WHERE id = 1'
    ),
    updateEventConfig: db.prepare(
      'UPDATE event_state SET competition_name = ?, organization_name = ?, scoring_mode = ?, updated_at = ? WHERE id = 1'
    ),
    findAdminAuthByUsername: db.prepare(
      'SELECT * FROM admins WHERE username = ? COLLATE NOCASE LIMIT 1'
    ),
    findAdminById: db.prepare(
      'SELECT id, username, full_name, email, created_at, last_login_at FROM admins WHERE id = ? LIMIT 1'
    ),
    updateAdminLastLogin: db.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?'),
    updateAdminProfile: db.prepare(
      'UPDATE admins SET full_name = ?, email = ? WHERE id = ?'
    ),
    updateAdminPassword: db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?'),
    insertAdminSession: db.prepare(
      'INSERT INTO admin_sessions (id, admin_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?)'
    ),
    findAdminSession: db.prepare(`
      SELECT s.id AS session_id, s.expires_at, a.id, a.username, a.full_name, a.email, a.created_at, a.last_login_at
      FROM admin_sessions s
      INNER JOIN admins a ON a.id = s.admin_id
      WHERE s.id = ? AND s.expires_at > ?
      LIMIT 1
    `),
    deleteAdminSession: db.prepare('DELETE FROM admin_sessions WHERE id = ?'),
    purgeExpiredAdminSessions: db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?'),
    insertAuditLog: db.prepare(
      'INSERT INTO admin_audit_logs (admin_username, action, target, details, created_at) VALUES (?, ?, ?, ?, ?)'
    ),
    listAuditLogs: db.prepare(
      'SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT ?'
    ),
    listAdminSubmissions: db.prepare(`
      SELECT
        ca.id,
        ca.subject_key,
        ca.challenge_id,
        ca.submitted_answer,
        ca.is_correct,
        ca.points_awarded,
        ca.attempted_at,
        ch.code AS challenge_code,
        ch.title AS challenge_title
      FROM challenge_attempts ca
      LEFT JOIN challenges ch ON ch.id = ca.challenge_id
      ORDER BY ca.id DESC
      LIMIT ?
    `),
    listChallengeCompletionCounts: db.prepare(`
      SELECT challenge_id, COUNT(*) AS solve_count
      FROM challenge_solves
      GROUP BY challenge_id
    `),
    listChallengeAttemptCounts: db.prepare(`
      SELECT
        challenge_id,
        COUNT(*) AS attempt_count,
        COALESCE(SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END), 0) AS correct_count
      FROM challenge_attempts
      GROUP BY challenge_id
    `),
    getGlobalAttemptCounts: db.prepare(`
      SELECT
        COUNT(*) AS total_attempts,
        COALESCE(SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END), 0) AS correct_attempts,
        COALESCE(SUM(CASE WHEN is_correct = 0 THEN 1 ELSE 0 END), 0) AS incorrect_attempts
      FROM challenge_attempts
    `),
    getGlobalSolveCount: db.prepare('SELECT COUNT(*) AS total_solves FROM challenge_solves'),
    getActiveTeamSessionCount: db.prepare(
      'SELECT COUNT(DISTINCT team_id) AS c FROM team_sessions WHERE expires_at > ?'
    ),
    getActivePlayerSessionCount: db.prepare(
      'SELECT COUNT(DISTINCT player_id) AS c FROM sessions WHERE expires_at > ?'
    ),
    listAllTeamsDetailed: db.prepare(`
      SELECT
        t.id,
        ('team:' || t.id) AS subject_key,
        t.team_name,
        t.created_at,
        t.last_login_at,
        l.full_name AS leader_name,
        l.register_number AS leader_reg,
        l.email AS leader_email,
        p.full_name AS participant_name,
        p.register_number AS participant_reg,
        p.email AS participant_email,
        COALESCE(SUM(cs.points_awarded), 0) AS total_points,
        COUNT(cs.challenge_id) AS completed_count,
        MAX(cs.solved_at) AS last_solve_at
      FROM teams t
      INNER JOIN players l ON l.id = t.leader_player_id
      INNER JOIN players p ON p.id = t.participant_player_id
      LEFT JOIN challenge_solves cs ON cs.subject_key = ('team:' || t.id)
      GROUP BY t.id
    `),
    listAllStandalonePlayersDetailed: db.prepare(`
      SELECT
        p.id,
        ('player:' || p.id) AS subject_key,
        p.full_name,
        p.register_number,
        p.email,
        p.created_at,
        p.last_login_at,
        COALESCE(SUM(cs.points_awarded), 0) AS total_points,
        COUNT(cs.challenge_id) AS completed_count,
        MAX(cs.solved_at) AS last_solve_at
      FROM players p
      LEFT JOIN teams tl ON tl.leader_player_id = p.id
      LEFT JOIN teams tp ON tp.participant_player_id = p.id
      LEFT JOIN challenge_solves cs ON cs.subject_key = ('player:' || p.id)
      WHERE tl.id IS NULL AND tp.id IS NULL
      GROUP BY p.id
    `),
    findAttemptsBySubject: db.prepare(`
      SELECT
        ca.id,
        ca.challenge_id,
        ca.submitted_answer,
        ca.is_correct,
        ca.points_awarded,
        ca.attempted_at,
        ch.code AS challenge_code,
        ch.title AS challenge_title
      FROM challenge_attempts ca
      LEFT JOIN challenges ch ON ch.id = ca.challenge_id
      WHERE ca.subject_key = ?
      ORDER BY ca.id DESC
    `),
    getAttemptStatsBySubject: db.prepare(`
      SELECT
        COUNT(*) AS total_attempts,
        COALESCE(SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END), 0) AS correct_attempts
      FROM challenge_attempts
      WHERE subject_key = ?
    `),
    listTeamLeaderboardRows: db.prepare(`
      SELECT
        ('team:' || t.id) AS subject_key,
        t.team_name AS display_name,
        l.full_name AS secondary_name,
        l.register_number AS register_number,
        t.created_at AS created_at,
        COALESCE(SUM(cs.points_awarded), 0) AS total_points,
        COUNT(cs.challenge_id) AS completed_count,
        MAX(cs.solved_at) AS last_solve_at,
        MIN(cs.solved_at) AS first_solve_at
      FROM teams t
      INNER JOIN players l ON l.id = t.leader_player_id
      LEFT JOIN challenge_solves cs ON cs.subject_key = ('team:' || t.id)
      GROUP BY t.id
    `),
    listStandalonePlayerRows: db.prepare(`
      SELECT
        ('player:' || p.id) AS subject_key,
        p.full_name AS display_name,
        NULL AS secondary_name,
        p.register_number AS register_number,
        p.created_at AS created_at,
        COALESCE(SUM(cs.points_awarded), 0) AS total_points,
        COUNT(cs.challenge_id) AS completed_count,
        MAX(cs.solved_at) AS last_solve_at,
        MIN(cs.solved_at) AS first_solve_at
      FROM players p
      LEFT JOIN teams tl ON tl.leader_player_id = p.id
      LEFT JOIN teams tp ON tp.participant_player_id = p.id
      LEFT JOIN challenge_solves cs ON cs.subject_key = ('player:' || p.id)
      WHERE tl.id IS NULL AND tp.id IS NULL
      GROUP BY p.id
    `),
  };

  function toPublicPlayer(row) {
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.full_name,
      registerNumber: row.register_number,
      email: row.email,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at || null,
    };
  }

  function toPublicTeam(row) {
    if (!row) return null;
    return {
      id: row.id,
      teamName: row.team_name,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at || null,
      leader: {
        id: row.leader_id,
        fullName: row.leader_name,
        registerNumber: row.leader_register_number,
        email: row.leader_email,
      },
      participant: {
        id: row.participant_id,
        fullName: row.participant_name,
        registerNumber: row.participant_register_number,
        email: row.participant_email,
      },
    };
  }

  return {
    raw: db,
    findPlayerByEmail(email) {
      return toPublicPlayer(statements.findByEmail.get(email));
    },
    findPlayerByRegisterNumber(registerNumber) {
      return toPublicPlayer(statements.findByRegisterNumber.get(registerNumber));
    },
    findAuthPlayerByIdentifier(identifier) {
      return statements.findAuthByIdentifier.get(identifier, identifier) || null;
    },
    createPlayer({ fullName, registerNumber, email, passwordHash }) {
      const now = new Date().toISOString();
      const result = statements.insertPlayer.run(
        fullName,
        registerNumber,
        email,
        passwordHash,
        now
      );
      return toPublicPlayer(statements.findPublicById.get(Number(result.lastInsertRowid)));
    },
    updateLastLogin(playerId) {
      const now = new Date().toISOString();
      statements.updateLastLogin.run(now, playerId);
      return now;
    },
    createSession({ sessionIdHash, playerId, rememberMe, expiresAt, userAgent }) {
      const now = new Date().toISOString();
      statements.purgeExpiredSessions.run(now);
      statements.insertSession.run(
        sessionIdHash,
        playerId,
        rememberMe ? 1 : 0,
        expiresAt,
        now,
        userAgent ? String(userAgent).slice(0, 255) : null
      );
    },
    findValidSession(sessionIdHash) {
      const now = new Date().toISOString();
      const row = statements.findSessionWithPlayer.get(sessionIdHash, now);
      if (!row) return null;
      return {
        sessionId: row.session_id,
        rememberMe: Boolean(row.remember_me),
        expiresAt: row.expires_at,
        player: toPublicPlayer(row),
      };
    },
    deleteSession(sessionIdHash) {
      statements.deleteSession.run(sessionIdHash);
    },
    createPasswordResetRequest({ playerId, identifier, tokenHash, expiresAt }) {
      const now = new Date().toISOString();
      statements.insertPasswordResetRequest.run(
        playerId ?? null,
        identifier,
        tokenHash ?? null,
        expiresAt,
        now
      );
    },

    // Team methods
    findTeamAuthByName(teamName) {
      return statements.findTeamByName.get(teamName) || null;
    },
    findTeamByName(teamName) {
      return toPublicTeam(statements.findTeamByName.get(teamName));
    },
    findTeamByMemberIdentifier(identifier) {
      return (
        statements.findTeamByMemberIdentifier.get(
          identifier,
          identifier,
          identifier,
          identifier
        ) || null
      );
    },
    createTeam({
      teamName,
      leaderName,
      leaderRegisterNumber,
      leaderEmail,
      participantName,
      participantRegisterNumber,
      participantEmail,
      passwordHash,
    }) {
      const now = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        const leaderRes = statements.insertPlayer.run(
          leaderName,
          leaderRegisterNumber,
          leaderEmail,
          passwordHash,
          now
        );
        const participantRes = statements.insertPlayer.run(
          participantName,
          participantRegisterNumber,
          participantEmail,
          passwordHash,
          now
        );
        const teamRes = statements.insertTeam.run(
          teamName,
          passwordHash,
          Number(leaderRes.lastInsertRowid),
          Number(participantRes.lastInsertRowid),
          now
        );
        db.exec('COMMIT');
        return toPublicTeam(statements.findTeamById.get(Number(teamRes.lastInsertRowid)));
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore rollback error if not in transaction
        }
        throw err;
      }
    },
    updateTeamLastLogin(teamId) {
      const now = new Date().toISOString();
      statements.updateTeamLastLogin.run(now, teamId);
      return toPublicTeam(statements.findTeamById.get(teamId));
    },
    createTeamSession({ sessionIdHash, teamId, role, rememberMe, expiresAt, userAgent }) {
      const now = new Date().toISOString();
      statements.purgeExpiredTeamSessions.run(now);
      statements.insertTeamSession.run(
        sessionIdHash,
        teamId,
        role || 'leader',
        rememberMe ? 1 : 0,
        expiresAt,
        now,
        userAgent ? String(userAgent).slice(0, 255) : null
      );
    },
    findValidTeamSession(sessionIdHash) {
      const now = new Date().toISOString();
      const row = statements.findTeamSessionWithTeam.get(sessionIdHash, now);
      if (!row) return null;
      return {
        sessionId: row.session_id,
        role: row.role,
        rememberMe: Boolean(row.remember_me),
        expiresAt: row.expires_at,
        team: toPublicTeam(row),
      };
    },
    deleteTeamSession(sessionIdHash) {
      statements.deleteTeamSession.run(sessionIdHash);
    },
    getSubjectProgress(subjectKey) {
      const solveRows = statements.findSolvesBySubject.all(subjectKey);
      const solvedMap = new Map();
      let totalPoints = 0;

      for (const row of solveRows) {
        solvedMap.set(row.challenge_id, {
          pointsAwarded: row.points_awarded,
          solvedAt: row.solved_at,
        });
        totalPoints += row.points_awarded;
      }

      const attemptStats = statements.getAttemptStatsBySubject.get(subjectKey) || {
        total_attempts: 0,
        correct_attempts: 0,
      };
      const totalAttempts = Number(attemptStats.total_attempts || 0);
      const correctAttempts = Number(attemptStats.correct_attempts || 0);
      const accuracy =
        totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

      const hintStats = statements.getHintStatsBySubject.get(subjectKey) || {
        hints_used: 0,
        total_penalties: 0,
      };
      const totalHintsUsed = Number(hintStats.hints_used || 0);
      const totalHintPenalties = Number(hintStats.total_penalties || 0);

      return {
        solvedMap,
        totalPoints,
        completedCount: solvedMap.size,
        totalAttempts,
        correctAttempts,
        accuracy,
        totalHintsUsed,
        totalHintPenalties,
      };
    },
    recordChallengeSubmission({
      subjectKey,
      challengeId,
      submittedAnswer,
      isCorrect,
      points,
    }) {
      const now = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        const existingSolve = statements.findSolveOne.get(subjectKey, challengeId);
        const alreadySolved = Boolean(existingSolve);

        let pointsAwarded = 0;
        let hintPenaltyDeducted = 0;
        if (isCorrect && !alreadySolved) {
          const hintUnlocks = statements.findHintUnlocksBySubjectAndChallenge.all(
            subjectKey,
            challengeId
          );
          hintPenaltyDeducted = hintUnlocks.reduce(
            (acc, u) => acc + Number(u.penalty_applied || 0),
            0
          );
          const finalReward = Math.max(0, Number(points) - hintPenaltyDeducted);

          statements.insertSolve.run(subjectKey, challengeId, finalReward, now);
          pointsAwarded = finalReward;
        }

        statements.insertAttempt.run(
          subjectKey,
          challengeId,
          submittedAnswer ? String(submittedAnswer).slice(0, 200) : '',
          isCorrect ? 1 : 0,
          pointsAwarded,
          now
        );

        db.exec('COMMIT');
        return {
          alreadySolved,
          pointsAwarded,
          hintPenaltyDeducted,
          recordedAt: now,
        };
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    },
    getLeaderboard(activeSubjectKey) {
      const rows = [
        ...statements.listTeamLeaderboardRows.all(),
        ...statements.listStandalonePlayerRows.all(),
      ];

      rows.sort((a, b) => {
        if (b.total_points !== a.total_points) {
          return b.total_points - a.total_points;
        }
        if (b.completed_count !== a.completed_count) {
          return b.completed_count - a.completed_count;
        }
        if (a.last_solve_at && b.last_solve_at && a.last_solve_at !== b.last_solve_at) {
          return a.last_solve_at.localeCompare(b.last_solve_at);
        }
        if (a.last_solve_at && !b.last_solve_at) return -1;
        if (!a.last_solve_at && b.last_solve_at) return 1;
        return a.created_at.localeCompare(b.created_at);
      });

      const eventState = this.getEventState();
      const eventStartMs = eventState.timerStartedAt
        ? new Date(eventState.timerStartedAt).getTime()
        : null;

      return rows.map((row, idx) => {
        let timingSeconds = null;
        let timingFormatted = '—';

        if (row.completed_count > 0 && row.last_solve_at) {
          const lastSolveMs = new Date(row.last_solve_at).getTime();
          if (eventStartMs && !isNaN(eventStartMs) && lastSolveMs >= eventStartMs) {
            timingSeconds = Math.max(0, Math.floor((lastSolveMs - eventStartMs) / 1000));
          } else if (row.first_solve_at) {
            const firstSolveMs = new Date(row.first_solve_at).getTime();
            const baseMs = new Date(row.created_at).getTime();
            if (!isNaN(baseMs) && lastSolveMs >= baseMs) {
              timingSeconds = Math.max(0, Math.floor((lastSolveMs - baseMs) / 1000));
            } else {
              timingSeconds = Math.max(0, Math.floor((lastSolveMs - firstSolveMs) / 1000));
            }
          } else {
            timingSeconds = 0;
          }
          if (timingSeconds !== null) {
            timingFormatted = formatEventTime(timingSeconds);
          }
        }

        return {
          rank: idx + 1,
          subjectKey: row.subject_key,
          name: row.display_name,
          leaderName: row.secondary_name || null,
          maskedRegisterNumber: maskRegisterNumber(row.register_number),
          registerNumber: row.register_number,
          totalPoints: Number(row.total_points || 0),
          completedCount: Number(row.completed_count || 0),
          lastActivity: row.last_solve_at || row.created_at,
          timingSeconds,
          timingFormatted,
          playerTiming: timingFormatted,
          isCurrentUser: row.subject_key === activeSubjectKey,
        };
      });
    },
    listChallenges() {
      const solveCounts = new Map(
        statements.listChallengeCompletionCounts
          .all()
          .map((r) => [r.challenge_id, Number(r.solve_count || 0)])
      );
      const attemptCounts = new Map(
        statements.listChallengeAttemptCounts.all().map((r) => [
          r.challenge_id,
          {
            attempts: Number(r.attempt_count || 0),
            correctAttempts: Number(r.correct_count || 0),
          },
        ])
      );
      const hintUsageCounts = new Map(
        statements.getHintStatsPerChallenge.all().map((r) => [
          r.challenge_id,
          {
            hintsUsed: Number(r.hints_used || 0),
            uniquePlayers: Number(r.unique_players || 0),
            totalPenalties: Number(r.total_penalties || 0),
          },
        ])
      );
      const totalSquads =
        db.prepare('SELECT COUNT(*) AS c FROM teams').get().c +
        statements.listAllStandalonePlayersDetailed.all().length;

      return statements.listAllChallenges.all().map((row) => {
        const completions = solveCounts.get(row.id) || 0;
        const att = attemptCounts.get(row.id) || { attempts: 0, correctAttempts: 0 };
        const hStats = hintUsageCounts.get(row.id) || {
          hintsUsed: 0,
          uniquePlayers: 0,
          totalPenalties: 0,
        };
        let layers = [];
        try {
          layers = row.layers_json ? JSON.parse(row.layers_json) : [];
        } catch {
          layers = [];
        }
        let hints = [];
        try {
          hints = row.hints_json ? JSON.parse(row.hints_json) : [];
        } catch {
          hints = row.hint ? [row.hint] : [];
        }
        if (!Array.isArray(hints) || hints.length === 0) {
          hints = row.hint ? [row.hint] : [];
        }
        return {
          id: row.id,
          code: row.code,
          title: row.title,
          difficulty: row.difficulty,
          cipher: row.cipher,
          points: row.points,
          description: row.description,
          ciphertext: row.ciphertext,
          cipherInfo: row.cipher_info,
          hint: row.hint,
          hints,
          penaltyPerHint: Number(row.penalty_per_hint ?? 10),
          maxHints: Number(row.max_hints ?? 3),
          answer: row.answer,
          layers,
          lockMode: row.lock_mode,
          updatedAt: row.updated_at,
          completions,
          attempts: att.attempts,
          hintsUsedCount: hStats.hintsUsed,
          uniquePlayersUsingHints: hStats.uniquePlayers,
          totalPenaltiesIncurred: hStats.totalPenalties,
          completionRate:
            totalSquads > 0 ? Math.round((completions / totalSquads) * 100) : 0,
        };
      });
    },
    getChallengeRow(id) {
      const row = statements.findChallengeRowById.get(Number(id));
      if (!row) return null;
      let layers = [];
      try {
        layers = row.layers_json ? JSON.parse(row.layers_json) : [];
      } catch {
        layers = [];
      }
      let hints = [];
      try {
        hints = row.hints_json ? JSON.parse(row.hints_json) : [];
      } catch {
        hints = row.hint ? [row.hint] : [];
      }
      if (!Array.isArray(hints) || hints.length === 0) {
        hints = row.hint ? [row.hint] : [];
      }
      return {
        id: row.id,
        code: row.code,
        title: row.title,
        difficulty: row.difficulty,
        cipher: row.cipher,
        points: row.points,
        description: row.description,
        ciphertext: row.ciphertext,
        cipherInfo: row.cipher_info,
        hint: row.hint,
        hints,
        penaltyPerHint: Number(row.penalty_per_hint ?? 10),
        maxHints: Number(row.max_hints ?? 3),
        answer: row.answer,
        layers,
        lockMode: row.lock_mode,
        updatedAt: row.updated_at,
      };
    },
    getSubjectChallengeHintTelemetry(subjectKey, challengeId) {
      const challenge = this.getChallengeRow(challengeId);
      if (!challenge) return null;

      const hints =
        Array.isArray(challenge.hints) && challenge.hints.length > 0
          ? challenge.hints
          : (challenge.hint ? [challenge.hint] : []);

      const maxHints = Number(challenge.maxHints ?? challenge.max_hints ?? 3);
      const penaltyPerHint = Number(challenge.penaltyPerHint ?? challenge.penalty_per_hint ?? 10);

      const unlocks = statements.findHintUnlocksBySubjectAndChallenge.all(
        subjectKey,
        Number(challengeId)
      );
      const unlockedHints = unlocks.map((u) => ({
        index: u.hint_index,
        penalty: u.penalty_applied,
        unlockedAt: u.unlocked_at,
        text: hints[u.hint_index - 1] || '',
      }));

      const unlockedCount = unlocks.length;
      const penaltyTotal = unlocks.reduce((acc, u) => acc + Number(u.penalty_applied || 0), 0);
      const currentPossibleReward = Math.max(0, challenge.points - penaltyTotal);

      const canUnlockMore = unlockedCount < maxHints && unlockedCount < hints.length;
      const nextHintIndex = canUnlockMore ? unlockedCount + 1 : null;
      const nextHintPenalty = canUnlockMore ? penaltyPerHint : 0;
      const remainingRewardAfterNext = canUnlockMore
        ? Math.max(0, currentPossibleReward - penaltyPerHint)
        : currentPossibleReward;

      return {
        hintsCount: hints.length,
        maxHints,
        penaltyPerHint,
        unlockedHints,
        unlockedCount,
        penaltyTotal,
        currentPossibleReward,
        nextHintIndex,
        nextHintPenalty,
        remainingRewardAfterNext,
        allHintsUnlocked: !canUnlockMore,
      };
    },
    unlockSubjectHint(subjectKey, challengeId) {
      const challenge = this.getChallengeRow(challengeId);
      if (!challenge) {
        return { error: 'Challenge not found.' };
      }

      const hints =
        Array.isArray(challenge.hints) && challenge.hints.length > 0
          ? challenge.hints
          : (challenge.hint ? [challenge.hint] : []);

      const maxHints = Number(challenge.maxHints ?? challenge.max_hints ?? 3);
      const penaltyPerHint = Number(challenge.penaltyPerHint ?? challenge.penalty_per_hint ?? 10);

      db.exec('BEGIN IMMEDIATE');
      try {
        const existingUnlocks = statements.findHintUnlocksBySubjectAndChallenge.all(
          subjectKey,
          Number(challengeId)
        );

        const unlockedCount = existingUnlocks.length;
        if (unlockedCount >= maxHints || unlockedCount >= hints.length) {
          db.exec('COMMIT');
          return {
            error: 'All available hints for this challenge have already been revealed.',
            alreadyMaxed: true,
          };
        }

        const nextIndex = unlockedCount + 1;
        const now = new Date().toISOString();

        statements.insertHintUnlock.run(
          subjectKey,
          Number(challengeId),
          nextIndex,
          penaltyPerHint,
          now
        );

        db.exec('COMMIT');

        const telemetry = this.getSubjectChallengeHintTelemetry(subjectKey, challengeId);
        const unlockedHint = {
          index: nextIndex,
          penalty: penaltyPerHint,
          text: hints[nextIndex - 1] || '',
          unlockedAt: now,
        };

        return {
          success: true,
          unlockedHint,
          telemetry,
        };
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch { }
        throw err;
      }
    },
    getAdminHintAnalytics() {
      const globalStats = statements.getGlobalHintStats.get() || {
        total_hints_used: 0,
        players_using_hints: 0,
        total_penalties: 0,
      };

      const totalHintsUsed = Number(globalStats.total_hints_used || 0);
      const playersUsingHints = Number(globalStats.players_using_hints || 0);
      const totalPenalties = Number(globalStats.total_penalties || 0);

      const totalParticipants =
        db.prepare('SELECT COUNT(*) AS c FROM players').get().c +
        db.prepare('SELECT COUNT(*) AS c FROM teams').get().c;

      const averageHintsPerPlayer =
        playersUsingHints > 0
          ? Number((totalHintsUsed / playersUsingHints).toFixed(1))
          : 0;

      const perChallengeMap = new Map(
        statements.getHintStatsPerChallenge.all().map((r) => [
          r.challenge_id,
          {
            hintsUsed: Number(r.hints_used || 0),
            uniquePlayers: Number(r.unique_players || 0),
            totalPenalties: Number(r.total_penalties || 0),
          },
        ])
      );

      const challenges = this.listChallenges().map((ch) => {
        const stats = perChallengeMap.get(ch.id) || {
          hintsUsed: 0,
          uniquePlayers: 0,
          totalPenalties: 0,
        };
        return {
          id: ch.id,
          code: ch.code,
          title: ch.title,
          difficulty: ch.difficulty,
          maxHints: ch.maxHints,
          penaltyPerHint: ch.penaltyPerHint,
          hintsCount: ch.hints.length,
          hintsUsedCount: stats.hintsUsed,
          uniquePlayersCount: stats.uniquePlayers,
          totalPenalties: stats.totalPenalties,
          averageHintsPerPlayer:
            stats.uniquePlayers > 0
              ? Number((stats.hintsUsed / stats.uniquePlayers).toFixed(1))
              : 0,
        };
      });

      return {
        global: {
          totalHintsUsed,
          playersUsingHints,
          totalPenalties,
          totalParticipants,
          averageHintsPerPlayer,
        },
        totalHintsUsed,
        playersUsingHints,
        totalPenalties,
        totalParticipants,
        averageHintsPerPlayer,
        challenges,
      };
    },
    updateChallenge(id, fields) {
      const now = new Date().toISOString();
      const existing = this.getChallengeRow(id);
      const hints = Array.isArray(fields.hints)
        ? fields.hints
        : (existing ? existing.hints : []);
      const primaryHint = hints[0] || fields.hint || (existing ? existing.hint : '');
      const penaltyPerHint = Number(fields.penaltyPerHint ?? existing?.penaltyPerHint ?? 10);
      const maxHints = Number(fields.maxHints ?? existing?.maxHints ?? 3);

      statements.updateChallengeRow.run(
        fields.title,
        fields.difficulty,
        fields.cipher,
        Number(fields.points),
        fields.description,
        fields.ciphertext,
        fields.cipherInfo,
        primaryHint,
        fields.answer,
        JSON.stringify(fields.layers || []),
        JSON.stringify(hints),
        penaltyPerHint,
        maxHints,
        now,
        Number(id)
      );
      return this.getChallengeRow(id);
    },
    setChallengeLockMode(id, lockMode) {
      const now = new Date().toISOString();
      statements.updateChallengeLockMode.run(lockMode, now, Number(id));
      return this.getChallengeRow(id);
    },
    setAllChallengesLockMode(lockMode) {
      const now = new Date().toISOString();
      statements.updateAllChallengeLockModes.run(lockMode, now);
      return this.listChallenges();
    },
    getEventState() {
      const row = statements.getEventState.get();
      if (!row) {
        return {
          status: 'LIVE',
          competitionName: 'COLD CIPHER',
          organizationName: 'SRCAS Cyber Security Club',
          scoringMode: 'Standard Dynamic Points',
          updatedAt: new Date().toISOString(),
          elapsedSeconds: 0,
          timerStartedAt: null,
          isTimerRunning: false,
        };
      }
      let currentElapsed = Number(row.elapsed_seconds || 0);
      const isRunning = row.status === 'LIVE' && Boolean(row.timer_started_at);
      if (isRunning) {
        const startMs = new Date(row.timer_started_at).getTime();
        if (!isNaN(startMs)) {
          const diffSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
          currentElapsed += diffSec;
        }
      }
      return {
        status: row.status,
        competitionName: row.competition_name,
        organizationName: row.organization_name,
        scoringMode: row.scoring_mode,
        updatedAt: row.updated_at,
        elapsedSeconds: currentElapsed,
        timerStartedAt: row.timer_started_at || null,
        isTimerRunning: isRunning,
      };
    },
    setEventStatus(status, { resetTimer = false } = {}) {
      const row = statements.getEventState.get() || {
        status: 'LIVE',
        elapsed_seconds: 0,
        timer_started_at: null,
      };
      const now = new Date();
      const nowIso = now.toISOString();
      let elapsedSeconds = Number(row.elapsed_seconds || 0);
      let timerStartedAt = row.timer_started_at || null;

      if (row.status === 'LIVE' && timerStartedAt) {
        const startMs = new Date(timerStartedAt).getTime();
        if (!isNaN(startMs)) {
          const sessionSec = Math.max(0, Math.floor((now.getTime() - startMs) / 1000));
          elapsedSeconds += sessionSec;
        }
      }

      const normalizedStatus = String(status || '').trim().toUpperCase();

      if (normalizedStatus === 'LIVE') {
        if (resetTimer) {
          elapsedSeconds = 0;
        }
        timerStartedAt = nowIso;
      } else if (normalizedStatus === 'PAUSED') {
        // Freeze timer at current accumulated elapsed
        timerStartedAt = null;
      } else if (
        normalizedStatus === 'STOPPED' ||
        normalizedStatus === 'UPCOMING' ||
        resetTimer
      ) {
        // Stopped/Reset: refresh timer to 00:00!
        elapsedSeconds = 0;
        timerStartedAt = null;
      } else if (normalizedStatus === 'COMPLETED') {
        // Freeze timer at finished elapsed
        timerStartedAt = null;
      }

      statements.updateEventStateFull.run(
        normalizedStatus,
        elapsedSeconds,
        timerStartedAt,
        nowIso
      );
      return this.getEventState();
    },
    resetEventTimer() {
      return this.setEventStatus('STOPPED', { resetTimer: true });
    },
    updateEventConfig({ competitionName, organizationName, scoringMode }) {
      const now = new Date().toISOString();
      statements.updateEventConfig.run(
        competitionName,
        organizationName,
        scoringMode,
        now
      );
      return this.getEventState();
    },
    findAdminAuthByUsername(username) {
      return statements.findAdminAuthByUsername.get(username) || null;
    },
    updateAdminLastLogin(adminId) {
      const now = new Date().toISOString();
      statements.updateAdminLastLogin.run(now, adminId);
      return now;
    },
    createAdminSession({ sessionIdHash, adminId, expiresAt, userAgent }) {
      const now = new Date().toISOString();
      statements.purgeExpiredAdminSessions.run(now);
      statements.insertAdminSession.run(
        sessionIdHash,
        adminId,
        expiresAt,
        now,
        userAgent ? String(userAgent).slice(0, 255) : null
      );
    },
    findValidAdminSession(sessionIdHash) {
      const now = new Date().toISOString();
      const row = statements.findAdminSession.get(sessionIdHash, now);
      if (!row) return null;
      return {
        sessionId: row.session_id,
        expiresAt: row.expires_at,
        admin: {
          id: row.id,
          username: row.username,
          fullName: row.full_name,
          email: row.email,
          createdAt: row.created_at,
          lastLoginAt: row.last_login_at || null,
        },
      };
    },
    deleteAdminSession(sessionIdHash) {
      statements.deleteAdminSession.run(sessionIdHash);
    },
    updateAdminProfile(adminId, { fullName, email }) {
      statements.updateAdminProfile.run(fullName, email, adminId);
      const row = statements.findAdminById.get(adminId);
      return row
        ? {
          id: row.id,
          username: row.username,
          fullName: row.full_name,
          email: row.email,
          createdAt: row.created_at,
          lastLoginAt: row.last_login_at || null,
        }
        : null;
    },
    updateAdminPassword(adminId, passwordHash) {
      statements.updateAdminPassword.run(passwordHash, adminId);
    },
    addAuditLog({ adminUsername, action, target, details }) {
      const now = new Date().toISOString();
      statements.insertAuditLog.run(
        adminUsername,
        action,
        target,
        details || null,
        now
      );
    },
    listAuditLogs(limit = 40) {
      return statements.listAuditLogs.all(limit).map((row) => ({
        id: row.id,
        adminUsername: row.admin_username,
        action: row.action,
        target: row.target,
        details: row.details || '',
        createdAt: row.created_at,
      }));
    },
    listAdminParticipants() {
      const leaderboard = this.getLeaderboard(null);
      const rankMap = new Map(leaderboard.map((e) => [e.subjectKey, e.rank]));

      const teamRows = statements.listAllTeamsDetailed.all().map((row) => ({
        subjectKey: row.subject_key,
        kind: 'team',
        name: row.team_name,
        leaderName: row.leader_name,
        registerNumber: row.leader_reg,
        email: row.leader_email,
        participantName: row.participant_name,
        participantRegisterNumber: row.participant_reg,
        participantEmail: row.participant_email,
        registeredAt: row.created_at,
        lastLoginAt: row.last_login_at || null,
        completedCount: Number(row.completed_count || 0),
        totalPoints: Number(row.total_points || 0),
        rank: rankMap.get(row.subject_key) || null,
        status:
          Number(row.completed_count || 0) > 0 || row.last_login_at
            ? 'Active'
            : 'Registered',
      }));

      const playerRows = statements.listAllStandalonePlayersDetailed
        .all()
        .map((row) => ({
          subjectKey: row.subject_key,
          kind: 'player',
          name: row.full_name,
          leaderName: null,
          registerNumber: row.register_number,
          email: row.email,
          participantName: null,
          participantRegisterNumber: null,
          participantEmail: null,
          registeredAt: row.created_at,
          lastLoginAt: row.last_login_at || null,
          completedCount: Number(row.completed_count || 0),
          totalPoints: Number(row.total_points || 0),
          rank: rankMap.get(row.subject_key) || null,
          status:
            Number(row.completed_count || 0) > 0 || row.last_login_at
              ? 'Active'
              : 'Registered',
        }));

      return [...teamRows, ...playerRows].sort((a, b) => (a.rank || 9999) - (b.rank || 9999));
    },
    deleteParticipantBySubjectKey(subjectKey) {
      if (typeof subjectKey !== 'string') return false;

      if (subjectKey.startsWith('player:')) {
        const playerId = Number(subjectKey.slice(7));
        if (!Number.isInteger(playerId) || playerId <= 0) return false;

        db.prepare('DELETE FROM challenge_solves WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM challenge_attempts WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM challenge_hint_unlocks WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM sessions WHERE player_id = ?').run(playerId);
        db.prepare('DELETE FROM password_reset_requests WHERE player_id = ?').run(playerId);

        const linkedTeams = db
          .prepare(
            'SELECT id FROM teams WHERE leader_player_id = ? OR participant_player_id = ?'
          )
          .all(playerId, playerId);

        for (const t of linkedTeams) {
          db.prepare('DELETE FROM team_sessions WHERE team_id = ?').run(t.id);
          db.prepare('DELETE FROM challenge_solves WHERE subject_key = ?').run(`team:${t.id}`);
          db.prepare('DELETE FROM challenge_attempts WHERE subject_key = ?').run(`team:${t.id}`);
          db.prepare('DELETE FROM challenge_hint_unlocks WHERE subject_key = ?').run(`team:${t.id}`);
          db.prepare('DELETE FROM teams WHERE id = ?').run(t.id);
        }

        const res = db.prepare('DELETE FROM players WHERE id = ?').run(playerId);
        return res.changes > 0;
      }

      if (subjectKey.startsWith('team:')) {
        const teamId = Number(subjectKey.slice(5));
        if (!Number.isInteger(teamId) || teamId <= 0) return false;

        const team = db
          .prepare('SELECT leader_player_id, participant_player_id FROM teams WHERE id = ?')
          .get(teamId);

        db.prepare('DELETE FROM challenge_solves WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM challenge_attempts WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM challenge_hint_unlocks WHERE subject_key = ?').run(subjectKey);
        db.prepare('DELETE FROM team_sessions WHERE team_id = ?').run(teamId);

        const res = db.prepare('DELETE FROM teams WHERE id = ?').run(teamId);

        if (team) {
          if (team.leader_player_id) {
            db.prepare('DELETE FROM sessions WHERE player_id = ?').run(team.leader_player_id);
            db.prepare('DELETE FROM players WHERE id = ?').run(team.leader_player_id);
          }
          if (team.participant_player_id) {
            db.prepare('DELETE FROM sessions WHERE player_id = ?').run(team.participant_player_id);
            db.prepare('DELETE FROM players WHERE id = ?').run(team.participant_player_id);
          }
        }

        return res.changes > 0;
      }

      return false;
    },
    getAdminParticipantDetail(subjectKey) {
      const participants = this.listAdminParticipants();
      const participant = participants.find((p) => p.subjectKey === subjectKey);
      if (!participant) return null;

      const solves = statements.findSolvesBySubject.all(subjectKey).map((s) => {
        const ch = this.getChallengeRow(s.challenge_id);
        return {
          challengeId: s.challenge_id,
          code: ch ? ch.code : `LEVEL ${String(s.challenge_id).padStart(2, '0')}`,
          title: ch ? ch.title : '',
          pointsAwarded: s.points_awarded,
          solvedAt: s.solved_at,
        };
      });

      const submissions = statements.findAttemptsBySubject.all(subjectKey).map((a) => ({
        id: a.id,
        challengeId: a.challenge_id,
        challengeCode: a.challenge_code || `LEVEL ${String(a.challenge_id).padStart(2, '0')}`,
        challengeTitle: a.challenge_title || '',
        submittedAnswer: a.submitted_answer || '',
        isCorrect: Boolean(a.is_correct),
        pointsAwarded: Number(a.points_awarded || 0),
        attemptedAt: a.attempted_at,
      }));

      const hintUnlocks = statements.findHintUnlocksBySubject.all(subjectKey).map((u) => {
        const ch = this.getChallengeRow(u.challenge_id);
        return {
          challengeId: u.challenge_id,
          challengeCode: ch ? ch.code : `LEVEL ${String(u.challenge_id).padStart(2, '0')}`,
          challengeTitle: ch ? ch.title : '',
          hintIndex: u.hint_index,
          penaltyApplied: u.penalty_applied,
          unlockedAt: u.unlocked_at,
        };
      });

      return {
        participant,
        solves,
        submissions,
        hintUnlocks,
      };
    },
    listAdminSubmissions(limit = 200) {
      const participants = this.listAdminParticipants();
      const nameMap = new Map(participants.map((p) => [p.subjectKey, p]));

      return statements.listAdminSubmissions.all(limit).map((row) => {
        const owner = nameMap.get(row.subject_key);
        return {
          id: row.id,
          subjectKey: row.subject_key,
          playerName: owner ? owner.name : row.subject_key,
          registerNumber: owner ? owner.registerNumber : '—',
          challengeId: row.challenge_id,
          challengeCode:
            row.challenge_code || `LEVEL ${String(row.challenge_id).padStart(2, '0')}`,
          challengeTitle: row.challenge_title || '',
          submittedAnswer: row.submitted_answer || '',
          isCorrect: Boolean(row.is_correct),
          pointsAwarded: Number(row.points_awarded || 0),
          attemptedAt: row.attempted_at,
        };
      });
    },
    getAdminOverviewAnalytics() {
      const now = new Date().toISOString();
      const participants = this.listAdminParticipants();
      const totalRegisteredPlayers = db.prepare('SELECT COUNT(*) AS c FROM players').get().c;
      const totalSquads = participants.length;
      const activeTeamSessions = statements.getActiveTeamSessionCount.get(now).c;
      const activePlayerSessions = statements.getActivePlayerSessionCount.get(now).c;
      const activeByActivity = participants.filter((p) => p.status === 'Active').length;
      const activePlayers = Math.max(
        activeTeamSessions + activePlayerSessions,
        activeByActivity
      );

      const attemptTotals = statements.getGlobalAttemptCounts.get();
      const solveTotals = statements.getGlobalSolveCount.get();
      const eventState = this.getEventState();
      const leaderboard = this.getLeaderboard(null);
      const topEntry = leaderboard[0] || null;

      const challengeSolveCounts = new Map(
        statements.listChallengeCompletionCounts
          .all()
          .map((r) => [r.challenge_id, Number(r.solve_count || 0)])
      );

      const challenges = this.listChallenges().map((ch) => {
        const completions = challengeSolveCounts.get(ch.id) || 0;
        const rate =
          totalSquads > 0 ? Math.round((completions / totalSquads) * 100) : 0;
        return {
          id: ch.id,
          code: ch.code,
          title: ch.title,
          completions,
          completionRate: rate,
        };
      });

      return {
        stats: {
          totalRegisteredPlayers: Number(totalRegisteredPlayers || 0),
          totalSquads,
          activePlayers,
          challengesCompleted: Number(solveTotals.total_solves || 0),
          totalSubmissions: Number(attemptTotals.total_attempts || 0),
          correctSubmissions: Number(attemptTotals.correct_attempts || 0),
          incorrectSubmissions: Number(attemptTotals.incorrect_attempts || 0),
          eventStatus: eventState.status,
          topPlayer: topEntry
            ? {
              name: topEntry.name,
              points: topEntry.totalPoints,
              completedCount: topEntry.completedCount,
            }
            : null,
        },
        eventState,
        challengeCompletionRates: challenges,
        recentRegistrations: participants
          .slice()
          .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
          .slice(0, 6),
      };
    },
    toPublicTeam,
    close() {
      db.close();
    },
  };
}

function formatEventTime(totalSec = 0) {
  const safeSec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function maskRegisterNumber(regNo) {
  const value = String(regNo || '').trim().toUpperCase();
  if (value.length <= 4) {
    return value.slice(0, 1) + '*'.repeat(Math.max(1, value.length - 1));
  }
  const head = value.slice(0, 2);
  const tail = value.slice(-2);
  return `${head}${'*'.repeat(value.length - 4)}${tail}`;
}

module.exports = { createDatabase, maskRegisterNumber, formatEventTime };
