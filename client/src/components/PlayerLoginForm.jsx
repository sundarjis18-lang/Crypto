import React, { useState } from 'react';
import { ArrowRight, Loader2, Lock, User } from 'lucide-react';
import { loginPlayer } from '../utils/api';
import { validateLoginIdentifier } from '../utils/validation';
import { AlertBanner } from './AlertBanner';
import { FormField } from './FormField';

export function PlayerLoginForm({
  onAuthenticated,
  onSwitchToRegister,
  onForgotPassword,
}) {
  const [values, setValues] = useState({
    identifier: '',
    password: '',
    rememberMe: false,
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [formBanner, setFormBanner] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateSingle(name, value) {
    if (name === 'identifier') {
      return validateLoginIdentifier(value);
    }
    if (name === 'password') {
      return value ? '' : 'Password is required.';
    }
    return '';
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    const resolvedValue = type === 'checkbox' ? checked : value;
    const nextValues = { ...values, [name]: resolvedValue };
    setValues(nextValues);
    setFormBanner(null);

    if (type !== 'checkbox' && (touched[name] || errors[name])) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateSingle(name, resolvedValue),
      }));
    }
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({
      ...prev,
      [name]: validateSingle(name, value),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormBanner(null);

    const nextErrors = {
      identifier: validateSingle('identifier', values.identifier),
      password: validateSingle('password', values.password),
    };

    setTouched({ identifier: true, password: true });
    setErrors(nextErrors);

    if (nextErrors.identifier || nextErrors.password) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginPlayer({
        identifier: values.identifier.trim(),
        password: values.password,
        rememberMe: values.rememberMe,
      });

      onAuthenticated(result.player, result.message);
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      setFormBanner({
        tone: 'error',
        message: err.message || 'Invalid credentials. Verify your register number/email and password.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-view">
      <div className="auth-card__header">
        <h2 className="auth-card__title">Welcome Back</h2>
        <p className="auth-card__subtitle">
          Sign in to continue your cryptography mission.
        </p>
      </div>

      {formBanner ? (
        <AlertBanner tone={formBanner.tone} message={formBanner.message} />
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="login-identifier"
          name="identifier"
          label="Register Number or Email"
          type="text"
          value={values.identifier}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g. 24BCS108 or agent@srcas.ac.in"
          autoComplete="username"
          icon={User}
          error={errors.identifier}
          disabled={isSubmitting}
        />

        <FormField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="Enter your secret passphrase"
          autoComplete="current-password"
          icon={Lock}
          error={errors.password}
          disabled={isSubmitting}
        />

        <div className="form-options">
          <label className="checkbox-field" htmlFor="remember-me">
            <input
              id="remember-me"
              name="rememberMe"
              type="checkbox"
              checked={values.rememberMe}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            <span className="checkbox-field__box" aria-hidden="true" />
            <span className="checkbox-field__label">Remember me</span>
          </label>

          <button
            type="button"
            className="link-button link-button--muted"
            onClick={onForgotPassword}
            disabled={isSubmitting}
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="spinner" aria-hidden="true" />
              <span>Verifying Clearance...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="auth-card__footer">
        <span>Don't have an account? </span>
        <button
          type="button"
          className="link-button"
          onClick={onSwitchToRegister}
          disabled={isSubmitting}
        >
          Create Account
        </button>
      </div>
    </div>
  );
}
