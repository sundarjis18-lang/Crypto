import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Lock, Shield, UserCheck } from 'lucide-react';
import { loginAdmin } from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';
import { FormField } from '../FormField';

export function AdminLoginPage({ onAuthenticated, onBackToPlayerPortal }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter administrator username and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginAdmin({
        username: username.trim(),
        password,
      });
      onAuthenticated(result.admin);
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="portal-shell">
      <div className="admin-login-wrap">
        <div className="admin-login-header">
          <button
            type="button"
            className="back-link"
            onClick={onBackToPlayerPortal}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Player Portal</span>
          </button>
        </div>

        <section className="auth-card" aria-label="Administrator Sign In">
          <div className="auth-card__body">
            <div className="admin-login-brand">
              <span className="wordmark__emblem" aria-hidden="true">
                <Shield size={17} strokeWidth={1.9} />
              </span>
              <div className="wordmark__text">
                <span className="wordmark__name">COLD CIPHER</span>
                <span className="wordmark__tagline">ADMIN CONTROL CENTER · SRCAS</span>
              </div>
            </div>

            <div className="auth-card__header">
              <h1 className="auth-card__title">Administrator Sign In</h1>
              <p className="auth-card__subtitle">
                Authorized SRCAS Cyber Security Club personnel only.
              </p>
            </div>

            {error ? <AlertBanner tone="error" message={error} /> : null}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <FormField
                id="admin-username"
                name="username"
                label="Administrator Username"
                type="text"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError('');
                }}
                placeholder="Enter admin username"
                autoComplete="username"
                icon={UserCheck}
                disabled={isSubmitting}
                monospace
                uppercase
              />

              <FormField
                id="admin-password"
                name="password"
                label="Password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError('');
                }}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                icon={Lock}
                disabled={isSubmitting}
              />

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="spin" size={16} aria-hidden="true" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        <p className="auth-panel__legal">
          Role-based access enforced · Cold Cipher Operations Desk
        </p>
      </div>
    </main>
  );
}
