async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      !url.includes('/api/auth/login') &&
      !url.includes('/api/auth/register') &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
    const error = new Error(payload.error || 'Request could not be completed.');
    error.status = response.status;
    error.fieldErrors = payload.fieldErrors || {};
    throw error;
  }

  return payload;
}

export function loginPlayer(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function registerPlayer(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function requestPasswordReset(identifier) {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ identifier }),
  });
}

export function createTeam(payload) {
  return request('/api/auth/create-team', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutSession() {
  return request('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchSession() {
  return request('/api/auth/me', {
    method: 'GET',
  });
}

export function fetchDashboardOverview() {
  return request('/api/dashboard/overview', { method: 'GET' });
}

export function fetchChallenges() {
  return request('/api/challenges', { method: 'GET' });
}

export function fetchChallengeDetail(id) {
  return request(`/api/challenges/${id}`, { method: 'GET' });
}

export function fetchChallengeHint(id) {
  return request(`/api/challenges/${id}/hint`, { method: 'GET' });
}

export function revealChallengeHint(id) {
  return request(`/api/challenges/${id}/hint`, { method: 'POST' });
}

export function submitChallengeAnswer(id, answer) {
  return request(`/api/challenges/${id}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answer }),
  });
}

export function fetchLeaderboard() {
  return request('/api/leaderboard', { method: 'GET' });
}
