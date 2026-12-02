import React, { useState } from 'react';
import { ArrowRight, Hash, Loader2, Lock, Mail, User } from 'lucide-react';
import { registerPlayer } from '../utils/api';
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validateRegisterNumber,
} from '../utils/validation';
import { AlertBanner } from './AlertBanner';
import { FormField } from './FormField';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

const INITIAL_VALUES = {
  fullName: '',
  registerNumber: '',
  email: '',
  password: '',
};

export function PlayerRegisterForm({ onAuthenticated }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [formBanner, setFormBanner] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateSingle(name, value) {
    switch (name) {
      case 'fullName':
        return validateFullName(value, 'Full name');
      case 'registerNumber':
        return validateRegisterNumber(value);
      case 'email':
        return validateEmail(value);
      case 'password':
        return validatePassword(value);
      default:
        return '';
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setFormBanner(null);

    if (touched[name] || errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateSingle(name, value),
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

    const nextErrors = {};
    const nextTouched = {};
    for (const key of Object.keys(INITIAL_VALUES)) {
      nextTouched[key] = true;
      nextErrors[key] = validateSingle(key, values[key]);
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerPlayer({
        fullName: values.fullName.trim(),
        registerNumber: values.registerNumber.trim().toUpperCase(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });

      // Redirect immediately to dashboard on creation
      onAuthenticated(result.player, result.message);
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      setFormBanner({
        tone: 'error',
        message: err.message || 'Unable to register account. Please check your credentials.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-view">
      <div className="auth-card__header">
        <h2 className="auth-card__title">Create Your Account</h2>
        <p className="auth-card__subtitle">
          Register to access the Cold Cipher challenge.
        </p>
      </div>

      {formBanner ? (
        <AlertBanner tone={formBanner.tone} message={formBanner.message} />
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="reg-name"
          name="fullName"
          label="Full Name"
          type="text"
          value={values.fullName}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g. Aarav Krishnan"
          autoComplete="name"
          icon={User}
          error={errors.fullName}
          disabled={isSubmitting}
        />

        <FormField
          id="reg-number"
          name="registerNumber"
          label="College Register Number"
          type="text"
          value={values.registerNumber}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g. 24BCS108"
          autoComplete="off"
          icon={Hash}
          monospace
          uppercase
          error={errors.registerNumber}
          disabled={isSubmitting}
        />

        <FormField
          id="reg-email"
          name="email"
          label="Email Address"
          type="email"
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g. aarav.k@srcas.ac.in"
          autoComplete="email"
          icon={Mail}
          error={errors.email}
          disabled={isSubmitting}
        />

        <FormField
          id="reg-password"
          name="password"
          label="Password"
          type="password"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="Create a strong password"
          autoComplete="new-password"
          icon={Lock}
          error={errors.password}
          disabled={isSubmitting}
        />

        <PasswordStrengthMeter password={values.password} />

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="spinner" aria-hidden="true" />
              <span>Creating Account...</span>
            </>
          ) : (
            <>
              <span>Create Account</span>
              <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
