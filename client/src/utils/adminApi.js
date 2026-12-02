async function adminRequest(url, options = {}) {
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
    const error = new Error(payload.error || 'Admin request failed.');
    error.status = response.status;
    throw error;
  }

  return payload;
}

export function fetchAdminSession() {
  return adminRequest('/api/admin/me', { method: 'GET' });
}

export function loginAdmin({ username, password }) {
  return adminRequest('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logoutAdmin() {
  return adminRequest('/api/admin/logout', { method: 'POST' });
}

export function fetchAdminOverview() {
  return adminRequest('/api/admin/overview', { method: 'GET' });
}

export function fetchAdminParticipants() {
  return adminRequest('/api/admin/participants', { method: 'GET' });
}

export function fetchAdminParticipantDetail(subjectKey) {
  return adminRequest(`/api/admin/participants/${encodeURIComponent(subjectKey)}`, {
    method: 'GET',
  });
}

export function deleteAdminParticipant(subjectKey) {
  return adminRequest(`/api/admin/participants/${encodeURIComponent(subjectKey)}`, {
    method: 'DELETE',
  });
}

export function fetchAdminChallenges() {
  return adminRequest('/api/admin/challenges', { method: 'GET' });
}

export function fetchAdminHintAnalytics() {
  return adminRequest('/api/admin/hints/analytics', { method: 'GET' });
}

export function updateAdminChallenge(id, data) {
  return adminRequest(`/api/admin/challenges/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function setAdminChallengeLock(id, lockMode) {
  return adminRequest(`/api/admin/challenges/${id}/lock`, {
    method: 'POST',
    body: JSON.stringify({ lockMode }),
  });
}

export function unlockAllAdminChallenges() {
  return adminRequest('/api/admin/challenges/unlock-all', { method: 'POST' });
}

export function lockAllAdminChallenges() {
  return adminRequest('/api/admin/challenges/lock-all', { method: 'POST' });
}

export function fetchAdminLeaderboard() {
  return adminRequest('/api/admin/leaderboard', { method: 'GET' });
}

export function fetchAdminSubmissions(limit = 250) {
  return adminRequest(`/api/admin/submissions?limit=${limit}`, { method: 'GET' });
}

export function fetchAdminEventState() {
  return adminRequest('/api/admin/event', { method: 'GET' });
}

export function setAdminEventStatus(status, options = {}) {
  return adminRequest('/api/admin/event/status', {
    method: 'POST',
    body: JSON.stringify({ status, ...options }),
  });
}

export function resetAdminEventTimer() {
  return adminRequest('/api/admin/event/timer/reset', {
    method: 'POST',
  });
}

export function fetchAdminSettings() {
  return adminRequest('/api/admin/settings', { method: 'GET' });
}

export function updateAdminProfile(data) {
  return adminRequest('/api/admin/settings/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function updateAdminEventConfig(data) {
  return adminRequest('/api/admin/settings/event', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function changeAdminPassword(data) {
  return adminRequest('/api/admin/settings/password', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}
