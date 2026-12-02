const express = require('express');
const config = require('../config');
const {
  hashPassword,
  verifyPassword,
  constantTimeDummyVerify,
  generateOpaqueToken,
  hashToken,
} = require('../security/password');
const {
  validateRegistrationPayload,
  validateLoginIdentifier,
  validateCreateTeamPayload,
  validateTeamName,
} = require('../security/validation');

function createRateLimiter({ windowMs, maxRequests }) {
  const buckets = new Map();

  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const record = buckets.get(key);

    if (!record || now - record.windowStart >= windowMs) {
      buckets.set(key, { windowStart: now, count: 1 });
      return next();
    }

    if (record.count >= maxRequests) {
      const retryAfterSeconds = Math.ceil((windowMs - (now - record.windowStart)) / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many authentication attempts. Please wait a moment and try again.',
      });
    }

    record.count += 1;
    return next();
  };
}

function setSessionCookie(res, rawToken, rememberMe) {
  const maxAge = rememberMe ? config.rememberMeTtlMs : config.sessionTtlMs;
  res.cookie(config.cookieName, rawToken, {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
    ...(rememberMe ? { maxAge } : {}),
  });
}

function clearSessionCookie(res) {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    signed: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
  });
}

function createAuthRouter(db, options = {}) {
  const router = express.Router();
  const rateLimitEnabled = options.rateLimit !== false;
  const authLimiter = rateLimitEnabled
    ? createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25 })
    : (_req, _res, next) => next();

  // Create a 2-player team and issue a unique 5-digit team access code
  router.post('/create-team', authLimiter, async (req, res, next) => {
    try {
      const validation = validateCreateTeamPayload(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: 'Please review the highlighted fields and try again.',
          fieldErrors: validation.fieldErrors,
        });
      }

      const values = validation.values;
      const fieldErrors = {};

      if (db.findTeamByName(values.teamName)) {
        fieldErrors.teamName = 'This team name is already registered.';
      }
      if (db.findPlayerByRegisterNumber(values.leaderRegisterNumber)) {
        fieldErrors.leaderRegisterNumber = 'This register number is already registered.';
      }
      if (db.findPlayerByEmail(values.leaderEmail)) {
        fieldErrors.leaderEmail = 'This email address is already registered.';
      }
      if (db.findPlayerByRegisterNumber(values.participantRegisterNumber)) {
        fieldErrors.participantRegisterNumber =
          'This register number is already registered.';
      }
      if (db.findPlayerByEmail(values.participantEmail)) {
        fieldErrors.participantEmail = 'This email address is already registered.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return res.status(409).json({
          error: 'Team name, register number, or email is already registered.',
          fieldErrors,
        });
      }

      const passwordHash = await hashPassword(values.password);
      let team;
      try {
        team = db.createTeam({
          ...values,
          passwordHash,
        });
      } catch (err) {
        if (err && String(err.message).includes('UNIQUE')) {
          return res.status(409).json({
            error: 'Team name, register number, or email is already registered.',
          });
        }
        throw err;
      }

      const rawSessionToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();
      db.createTeamSession({
        sessionIdHash: hashToken(rawSessionToken),
        teamId: team.id,
        role: 'leader',
        rememberMe: false,
        expiresAt,
        userAgent: req.get('user-agent'),
      });
      setSessionCookie(res, rawSessionToken, false);

      return res.status(201).json({
        message: 'Team registered. Clearance granted for Cold Cipher.',
        role: 'leader',
        team,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Team Sign In (Team Name + Password)
  router.post('/team-login', authLimiter, async (req, res, next) => {
    try {
      const { teamName, password, rememberMe } = req.body || {};
      const fieldErrors = {};

      const nameCheck = validateTeamName(teamName);
      if (!nameCheck.valid) {
        fieldErrors.teamName = nameCheck.error;
      }
      if (typeof password !== 'string' || password.length === 0) {
        fieldErrors.password = 'Password is required.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return res.status(400).json({
          error: 'Enter your team name and password.',
          fieldErrors,
        });
      }

      const teamRecord = db.findTeamAuthByName(nameCheck.value);
      if (!teamRecord) {
        await constantTimeDummyVerify(password);
        return res.status(401).json({
          error: 'Invalid team name or password.',
        });
      }

      const passwordMatches = await verifyPassword(password, teamRecord.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({
          error: 'Invalid team name or password.',
        });
      }

      const updatedTeam = db.updateTeamLastLogin(teamRecord.id);
      const remember = Boolean(rememberMe);
      const ttl = remember ? config.rememberMeTtlMs : config.sessionTtlMs;
      const rawSessionToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + ttl).toISOString();

      db.createTeamSession({
        sessionIdHash: hashToken(rawSessionToken),
        teamId: updatedTeam.id,
        role: 'leader',
        rememberMe: remember,
        expiresAt,
        userAgent: req.get('user-agent'),
      });
      setSessionCookie(res, rawSessionToken, remember);

      return res.status(200).json({
        message: 'Authentication verified. Welcome back to Cold Cipher.',
        role: 'leader',
        team: updatedTeam,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Legacy single-player registration endpoint preserved for compatibility
  router.post('/register', authLimiter, async (req, res, next) => {
    try {
      const validation = validateRegistrationPayload(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: 'Please review the highlighted fields and try again.',
          fieldErrors: validation.fieldErrors,
        });
      }

      const { fullName, registerNumber, email, password } = validation.values;

      const existingReg = db.findPlayerByRegisterNumber(registerNumber);
      const existingEmail = db.findPlayerByEmail(email);

      if (existingReg || existingEmail) {
        const fieldErrors = {};
        if (existingReg) {
          fieldErrors.registerNumber = 'This register number is already registered.';
        }
        if (existingEmail) {
          fieldErrors.email = 'An account with this email address already exists.';
        }
        return res.status(409).json({
          error: 'An account with these credentials already exists.',
          fieldErrors,
        });
      }

      const passwordHash = await hashPassword(password);
      let player;
      try {
        player = db.createPlayer({
          fullName,
          registerNumber,
          email,
          passwordHash,
        });
      } catch (err) {
        if (err && String(err.message).includes('UNIQUE')) {
          return res.status(409).json({
            error: 'Registration number or email address is already registered.',
          });
        }
        throw err;
      }

      const rawSessionToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();
      db.createSession({
        sessionIdHash: hashToken(rawSessionToken),
        playerId: player.id,
        rememberMe: false,
        expiresAt,
        userAgent: req.get('user-agent'),
      });
      setSessionCookie(res, rawSessionToken, false);

      return res.status(201).json({
        message: 'Player account created. Clearance granted for Cold Cipher.',
        player,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      const { identifier, password, rememberMe } = req.body || {};
      const fieldErrors = {};

      const idCheck = validateLoginIdentifier(identifier);
      if (!idCheck.valid) {
        fieldErrors.identifier = idCheck.error;
      }

      if (typeof password !== 'string' || password.length === 0) {
        fieldErrors.password = 'Password is required.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return res.status(400).json({
          error: 'Enter your register number or email and password.',
          fieldErrors,
        });
      }

      const account = db.findAuthPlayerByIdentifier(idCheck.value);
      if (!account) {
        await constantTimeDummyVerify(password);
        return res.status(401).json({
          error: 'Invalid credentials. Verify your register number/email and password.',
        });
      }

      const passwordMatches = await verifyPassword(password, account.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({
          error: 'Invalid credentials. Verify your register number/email and password.',
        });
      }

      const lastLoginAt = db.updateLastLogin(account.id);
      const remember = Boolean(rememberMe);
      const ttl = remember ? config.rememberMeTtlMs : config.sessionTtlMs;
      const rawSessionToken = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + ttl).toISOString();

      db.createSession({
        sessionIdHash: hashToken(rawSessionToken),
        playerId: account.id,
        rememberMe: remember,
        expiresAt,
        userAgent: req.get('user-agent'),
      });
      setSessionCookie(res, rawSessionToken, remember);

      return res.status(200).json({
        message: 'Authentication verified. Welcome back to Cold Cipher.',
        player: {
          id: account.id,
          fullName: account.full_name,
          registerNumber: account.register_number,
          email: account.email,
          createdAt: account.created_at,
          lastLoginAt,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', (req, res) => {
    const rawToken = req.signedCookies && req.signedCookies[config.cookieName];
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      db.deleteTeamSession(tokenHash);
      db.deleteSession(tokenHash);
    }
    clearSessionCookie(res);
    return res.status(200).json({ message: 'Signed out successfully.' });
  });

  router.get('/me', (req, res) => {
    const rawToken = req.signedCookies && req.signedCookies[config.cookieName];
    if (!rawToken) {
      return res.status(401).json({ authenticated: false, team: null, player: null });
    }

    const tokenHash = hashToken(rawToken);
    const teamSession = db.findValidTeamSession(tokenHash);
    if (teamSession) {
      return res.status(200).json({
        authenticated: true,
        kind: 'team',
        role: teamSession.role,
        team: teamSession.team,
        rememberMe: teamSession.rememberMe,
        expiresAt: teamSession.expiresAt,
      });
    }

    const session = db.findValidSession(tokenHash);
    if (session) {
      return res.status(200).json({
        authenticated: true,
        kind: 'player',
        player: session.player,
        rememberMe: session.rememberMe,
        expiresAt: session.expiresAt,
      });
    }

    clearSessionCookie(res);
    return res.status(401).json({ authenticated: false, team: null, player: null });
  });

  router.post('/forgot-password', authLimiter, (req, res, next) => {
    try {
      const identifierRaw = String(req.body?.identifier || '').trim();
      if (!identifierRaw) {
        return res.status(400).json({
          error: 'Enter your team name, register number, or email.',
          fieldErrors: { identifier: 'Team name, register number, or email is required.' },
        });
      }

      const account = db.findAuthPlayerByIdentifier(identifierRaw);
      const rawResetToken = generateOpaqueToken(24);
      const expiresAt = new Date(Date.now() + config.resetTtlMs).toISOString();

      db.createPasswordResetRequest({
        playerId: account ? account.id : null,
        identifier: identifierRaw,
        tokenHash: hashToken(rawResetToken),
        expiresAt,
      });

      return res.status(200).json({
        message:
          'If a matching team or player account exists, a recovery request has been logged for SRCAS Cyber Security Club verification.',
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createAuthRouter };
