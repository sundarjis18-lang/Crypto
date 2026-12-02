import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { requestPasswordReset } from '../utils/api';
import { AlertBanner } from './AlertBanner';
import { FormField } from './FormField';

export function ForgotPasswordView({ onBack }) {
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  const [formBanner, setFormBanner] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function validate(val) {
    const trimmed = (val || '').trim();
    if (!trimmed) {
      return 'Register number or email is required.';
    }
    return '';
  }

  function handleChange(event) {
    const val = event.target.value;
    setIdentifier(val);
    setFormBanner(null);
    if (touched || error) {
      setError(validate(val));
    }
  }

  function handleBlur() {
    setTouched(true);
    setError(validate(identifier));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormBanner(null);

    const err = validate(identifier);
    setTouched(true);
    setError(err);
    if (err) return;

    setIsSubmitting(true);
    try {
      const res = await requestPasswordReset(identifier.trim());
      setSubmitted(true);
      setFormBanner({
        tone: 'success',
        message: res.message || 'Recovery request submitted to SRCAS Cyber Security Club administrators.',
      });
    } catch (apiErr) {
      setFormBanner({
        tone: 'error',
        message: apiErr.message || 'Unable to submit recovery request.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-view">
      <div className="auth-card__header">
        <h2 className="auth-card__title">Reset Password</h2>
        <p className="auth-card__subtitle">
          Enter your register number or email address to request clearance recovery from SRCAS Cyber Security Club.
        </p>
      </div>

      {formBanner ? (
        <AlertBanner tone={formBanner.tone} message={formBanner.message} />
      ) : null}

      {!submitted ? (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <FormField
            id="forgot-identifier"
            name="identifier"
            label="Register Number or Email"
            type="text"
            value={identifier}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="e.g. 24BCS108 or agent@srcas.ac.in"
            autoComplete="username"
            icon={Mail}
            error={error}
            disabled={isSubmitting}
          />

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="spinner" aria-hidden="true" />
                <span>Submitting Request...</span>
              </>
            ) : (
              <span>Request Recovery</span>
            )}
          </button>
        </form>
      ) : (
        <div style={{ textAlign: 'center', padding: '1rem 0' }}>
          <CheckCircle2 size={36} color="var(--success)" style={{ margin: '0 auto 0.75rem' }} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>
            Your clearance recovery notice has been dispatched. Contact the SRCAS Cyber Security Club control desk if you need immediate clearance.
          </p>
        </div>
      )}

      <div className="auth-card__footer">
        <button
          type="button"
          className="link-button back-link"
          onClick={onBack}
          disabled={isSubmitting}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to Sign In</span>
        </button>
      </div>
    </div>
  );
}
