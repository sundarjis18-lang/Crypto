import React, { useEffect, useState } from 'react';
import {
  changeAdminPassword,
  fetchAdminSettings,
  updateAdminEventConfig,
  updateAdminProfile,
} from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';

export function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const [competitionName, setCompetitionName] = useState('COLD CIPHER');
  const [organizationName, setOrganizationName] = useState(
    'SRCAS Cyber Security Club'
  );
  const [scoringMode, setScoringMode] = useState('Standard Per-Level Points');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    fetchAdminSettings()
      .then((res) => {
        setSettings(res);
        setFullName(res.admin?.fullName || '');
        setEmail(res.admin?.email || '');
        setCompetitionName(res.eventState?.competitionName || 'COLD CIPHER');
        setOrganizationName(
          res.eventState?.organizationName || 'SRCAS Cyber Security Club'
        );
        setScoringMode(
          res.eventState?.scoringMode || 'Standard Per-Level Points'
        );
      })
      .catch((err) => {
        setBanner({
          tone: 'error',
          message: err.message || 'Unable to load settings.',
        });
      })
      .finally(() => setIsLoading(false));
  }, []);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await updateAdminProfile({ fullName, email });
      setSettings((p) => (p ? { ...p, admin: res.admin } : p));
      setBanner({ tone: 'success', message: res.message });
    } catch (err) {
      setBanner({ tone: 'error', message: err.message });
    }
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await updateAdminEventConfig({
        competitionName,
        organizationName,
        scoringMode,
      });
      setSettings((p) => (p ? { ...p, eventState: res.eventState } : p));
      setBanner({ tone: 'success', message: res.message });
    } catch (err) {
      setBanner({ tone: 'error', message: err.message });
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setBanner(null);
    if (newPassword !== confirmPassword) {
      setBanner({ tone: 'error', message: 'New passwords do not match.' });
      return;
    }
    try {
      const res = await changeAdminPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setBanner({ tone: 'success', message: res.message });
    } catch (err) {
      setBanner({ tone: 'error', message: err.message });
    }
  }

  if (isLoading) {
    return (
      <div className="detail-card">
        <p className="section-header__subtitle">Loading administrator settings...</p>
      </div>
    );
  }

  const chCfg = settings?.challengeConfig || {};

  return (
    <section className="admin-section" aria-label="Admin Settings">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">ADMIN SETTINGS</h1>
          <p className="section-header__subtitle">
            Manage administrator credentials, event metadata, and scoring configuration.
          </p>
        </div>
      </div>

      {banner ? <AlertBanner tone={banner.tone} message={banner.message} /> : null}

      <div className="settings-grid">
        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Admin Profile</h2>
          </div>

          <form className="edit-challenge-form" onSubmit={handleSaveProfile}>
            <label className="edit-field">
              <span>Username</span>
              <input
                type="text"
                value={settings?.admin?.username || 'CYBERCLUB'}
                disabled
              />
            </label>
            <label className="edit-field">
              <span>Administrator Name</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </label>
            <label className="edit-field">
              <span>Admin Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn-primary">
              Save Admin Profile
            </button>
          </form>
        </article>

        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Change Admin Password</h2>
          </div>

          <form className="edit-challenge-form" onSubmit={handleChangePassword}>
            <label className="edit-field">
              <span>Current Password</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </label>
            <label className="edit-field">
              <span>New Password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower, number"
                required
              />
            </label>
            <label className="edit-field">
              <span>Confirm New Password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn-secondary">
              Update Password
            </button>
          </form>
        </article>

        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Event Information</h2>
          </div>

          <form className="edit-challenge-form" onSubmit={handleSaveEvent}>
            <label className="edit-field">
              <span>Competition Name</span>
              <input
                type="text"
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
                required
              />
            </label>
            <label className="edit-field">
              <span>Organization</span>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                required
              />
            </label>
            <label className="edit-field">
              <span>Scoring Configuration</span>
              <input
                type="text"
                value={scoringMode}
                onChange={(e) => setScoringMode(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn-secondary">
              Save Event Info
            </button>
          </form>
        </article>

        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Challenge & Scoring Summary</h2>
          </div>

          <div className="profile-metrics">
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">TOTAL LEVELS</span>
              <span className="profile-metric__val">
                {chCfg.totalChallenges ?? 10}
              </span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">MAX POINTS</span>
              <span className="profile-metric__val">
                {chCfg.totalAvailablePoints ?? 2000}
              </span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">FORCE UNLOCKED</span>
              <span className="profile-metric__val">
                {chCfg.unlockedCount ?? 0}
              </span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">FORCE LOCKED</span>
              <span className="profile-metric__val">
                {chCfg.lockedCount ?? 0}
              </span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
