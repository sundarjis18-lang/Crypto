const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FULL_NAME_REGEX = /^[\p{L} .'-]+$/u;
const REGISTER_NUMBER_REGEX = /^[A-Z0-9][A-Z0-9-]{3,19}$/;
const TEAM_NAME_REGEX = /^[\p{L}0-9 ._'&-]+$/u;

function validateFullName(raw, label = 'Full name') {
  if (typeof raw !== 'string') {
    return { valid: false, error: `${label} is required.` };
  }
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, error: `${label} is required.` };
  }
  if (normalized.length < 2 || normalized.length > 80) {
    return { valid: false, error: `${label} must be between 2 and 80 characters.` };
  }
  if (!FULL_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      error: `${label} may only include letters, spaces, periods, hyphens, and apostrophes.`,
    };
  }
  return { valid: true, value: normalized };
}

function validateTeamName(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Team name is required.' };
  }
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, error: 'Team name is required.' };
  }
  if (normalized.length < 2 || normalized.length > 50) {
    return { valid: false, error: 'Team name must be between 2 and 50 characters.' };
  }
  if (!TEAM_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      error: 'Team name may include letters, numbers, spaces, hyphens, underscores, and &.',
    };
  }
  return { valid: true, value: normalized };
}

function validateRegisterNumber(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'College register number is required.' };
  }
  const normalized = raw.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'College register number is required.' };
  }
  if (!REGISTER_NUMBER_REGEX.test(normalized) || !/\d/.test(normalized)) {
    return {
      valid: false,
      error: 'Enter a valid register number (4–20 alphanumeric characters, e.g. 24BCS108).',
    };
  }
  return { valid: true, value: normalized };
}

function validateEmail(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Email address is required.' };
  }
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, error: 'Email address is required.' };
  }
  if (normalized.length > 254 || normalized.includes('..') || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  return { valid: true, value: normalized };
}

function validatePassword(raw) {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { valid: false, error: 'Password is required.' };
  }
  if (raw.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (raw.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (!/[a-z]/.test(raw) || !/[A-Z]/.test(raw) || !/\d/.test(raw)) {
    return {
      valid: false,
      error: 'Password must include uppercase, lowercase, and at least one number.',
    };
  }
  return { valid: true, value: raw };
}

function validateLoginIdentifier(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Register number or email is required.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Register number or email is required.' };
  }

  if (trimmed.includes('@')) {
    const emailCheck = validateEmail(trimmed);
    if (!emailCheck.valid) {
      return { valid: false, error: 'Enter a valid register number or email address.' };
    }
    return { valid: true, type: 'email', value: emailCheck.value };
  }

  const regCheck = validateRegisterNumber(trimmed);
  if (!regCheck.valid) {
    return { valid: false, error: 'Enter a valid register number or email address.' };
  }
  return { valid: true, type: 'registerNumber', value: regCheck.value };
}

function validateRegistrationPayload(body = {}) {
  const fullName = validateFullName(body.fullName);
  const registerNumber = validateRegisterNumber(body.registerNumber);
  const email = validateEmail(body.email);
  const password = validatePassword(body.password);

  const fieldErrors = {};
  if (!fullName.valid) fieldErrors.fullName = fullName.error;
  if (!registerNumber.valid) fieldErrors.registerNumber = registerNumber.error;
  if (!email.valid) fieldErrors.email = email.error;
  if (!password.valid) fieldErrors.password = password.error;

  if (Object.keys(fieldErrors).length > 0) {
    return { valid: false, fieldErrors };
  }

  return {
    valid: true,
    values: {
      fullName: fullName.value,
      registerNumber: registerNumber.value,
      email: email.value,
      password: password.value,
    },
  };
}

function validateCreateTeamPayload(body = {}) {
  const teamName = validateTeamName(body.teamName);
  const leaderName = validateFullName(body.leaderName, 'Leader name');
  const leaderRegisterNumber = validateRegisterNumber(body.leaderRegisterNumber);
  const leaderEmail = validateEmail(body.leaderEmail);
  const participantName = validateFullName(body.participantName, 'Participant name');
  const participantRegisterNumber = validateRegisterNumber(body.participantRegisterNumber);
  const participantEmail = validateEmail(body.participantEmail);
  const password = validatePassword(body.password);

  const fieldErrors = {};
  if (!teamName.valid) fieldErrors.teamName = teamName.error;
  if (!leaderName.valid) fieldErrors.leaderName = leaderName.error;
  if (!leaderRegisterNumber.valid) fieldErrors.leaderRegisterNumber = leaderRegisterNumber.error;
  if (!leaderEmail.valid) fieldErrors.leaderEmail = leaderEmail.error;
  if (!participantName.valid) fieldErrors.participantName = participantName.error;
  if (!participantRegisterNumber.valid) {
    fieldErrors.participantRegisterNumber = participantRegisterNumber.error;
  }
  if (!participantEmail.valid) fieldErrors.participantEmail = participantEmail.error;
  if (!password.valid) fieldErrors.password = password.error;

  if (
    leaderRegisterNumber.valid &&
    participantRegisterNumber.valid &&
    leaderRegisterNumber.value === participantRegisterNumber.value
  ) {
    fieldErrors.participantRegisterNumber =
      'Participant register number must differ from the leader.';
  }

  if (
    leaderEmail.valid &&
    participantEmail.valid &&
    leaderEmail.value === participantEmail.value
  ) {
    fieldErrors.participantEmail = 'Participant email must differ from the leader.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { valid: false, fieldErrors };
  }

  return {
    valid: true,
    values: {
      teamName: teamName.value,
      leaderName: leaderName.value,
      leaderRegisterNumber: leaderRegisterNumber.value,
      leaderEmail: leaderEmail.value,
      participantName: participantName.value,
      participantRegisterNumber: participantRegisterNumber.value,
      participantEmail: participantEmail.value,
      password: password.value,
    },
  };
}

module.exports = {
  validateFullName,
  validateTeamName,
  validateRegisterNumber,
  validateEmail,
  validatePassword,
  validateLoginIdentifier,
  validateRegistrationPayload,
  validateCreateTeamPayload,
};
