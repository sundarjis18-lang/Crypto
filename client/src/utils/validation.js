const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FULL_NAME_REGEX = /^[\p{L} .'-]+$/u;
const REGISTER_NUMBER_REGEX = /^[A-Z0-9][A-Z0-9-]{3,19}$/;
const TEAM_NAME_REGEX = /^[\p{L}0-9 ._'&-]+$/u;

export function validateFullName(raw, label = 'Full name') {
  const value = (raw || '').trim().replace(/\s+/g, ' ');
  if (!value) {
    return `${label} is required.`;
  }
  if (value.length < 2 || value.length > 80) {
    return `${label} must be between 2 and 80 characters.`;
  }
  if (!FULL_NAME_REGEX.test(value)) {
    return 'Use only letters, spaces, periods, hyphens, or apostrophes.';
  }
  return '';
}

export function validateTeamName(raw) {
  const value = (raw || '').trim().replace(/\s+/g, ' ');
  if (!value) {
    return 'Team name is required.';
  }
  if (value.length < 2 || value.length > 50) {
    return 'Team name must be between 2 and 50 characters.';
  }
  if (!TEAM_NAME_REGEX.test(value)) {
    return 'Use letters, numbers, spaces, hyphens, underscores, or &.';
  }
  return '';
}

export function validateRegisterNumber(raw) {
  const value = (raw || '').trim().toUpperCase();
  if (!value) {
    return 'Register number is required.';
  }
  if (!REGISTER_NUMBER_REGEX.test(value) || !/\d/.test(value)) {
    return 'Enter a valid register number (e.g. 24BCS108).';
  }
  return '';
}

export function validateEmail(raw) {
  const value = (raw || '').trim().toLowerCase();
  if (!value) {
    return 'Email address is required.';
  }
  if (value.length > 254 || value.includes('..') || !EMAIL_REGEX.test(value)) {
    return 'Enter a valid email address.';
  }
  return '';
}

export function validatePassword(raw) {
  const value = raw || '';
  if (!value) {
    return 'Password is required.';
  }
  if (value.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (value.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return 'Include uppercase, lowercase, and at least one number.';
  }
  return '';
}

export function validateLoginIdentifier(raw) {
  const value = (raw || '').trim();
  if (!value) {
    return 'Register number or email is required.';
  }
  if (value.includes('@')) {
    return validateEmail(value) ? 'Enter a valid register number or email address.' : '';
  }
  return validateRegisterNumber(value)
    ? 'Enter a valid register number or email address.'
    : '';
}

export function evaluatePasswordStrength(password) {
  const value = password || '';
  const checks = {
    length: value.length >= 8,
    mixedCase: /[a-z]/.test(value) && /[A-Z]/.test(value),
    number: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
  };

  let score = 0;
  if (checks.length) score += 1;
  if (checks.mixedCase) score += 1;
  if (checks.number) score += 1;
  if (checks.symbol) score += 1;

  if (value.length >= 12 && checks.mixedCase && checks.number && checks.symbol) {
    score = 4;
  }

  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const tones = ['empty', 'weak', 'fair', 'good', 'strong'];

  return {
    score: value ? Math.max(1, score) : 0,
    label: value ? labels[Math.max(1, score)] : 'Minimum 8 characters',
    tone: value ? tones[Math.max(1, score)] : 'empty',
    checks,
  };
}
