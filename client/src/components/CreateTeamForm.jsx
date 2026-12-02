import React, { useState } from 'react';
import {
  ArrowRight,
  Hash,
  Loader2,
  Lock,
  Mail,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { createTeam } from '../utils/api';
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validateRegisterNumber,
  validateTeamName,
} from '../utils/validation';
import { AlertBanner } from './AlertBanner';
import { FormField } from './FormField';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

const INITIAL_VALUES = {
  teamName: '',
  leaderName: '',
  leaderRegisterNumber: '',
  leaderEmail: '',
  participantName: '',
  participantRegisterNumber: '',
  participantEmail: '',
  password: '',
};

export function CreateTeamForm({ onAuthenticated }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [formBanner, setFormBanner] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateSingle(name, value, allValues = values) {
    switch (name) {
      case 'teamName':
        return validateTeamName(value);
      case 'leaderName':
        return validateFullName(value, 'Leader name');
      case 'leaderRegisterNumber':
        return validateRegisterNumber(value);
      case 'leaderEmail':
        return validateEmail(value);
      case 'participantName':
        return validateFullName(value, 'Participant name');
      case 'participantRegisterNumber': {
        const baseErr = validateRegisterNumber(value);
        if (baseErr) return baseErr;
        if (
          value.trim().toUpperCase() ===
          (allValues.leaderRegisterNumber || '').trim().toUpperCase()
        ) {
          return 'Participant register number must differ from the leader.';
        }
        return '';
      }
      case 'participantEmail': {
        const baseErr = validateEmail(value);
        if (baseErr) return baseErr;
        if (
          value.trim().toLowerCase() ===
          (allValues.leaderEmail || '').trim().toLowerCase()
        ) {
          return 'Participant email must differ from the leader.';
        }
        return '';
      }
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
        [name]: validateSingle(name, value, nextValues),
      }));
    }
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({
      ...prev,
      [name]: validateSingle(name, value, values),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormBanner(null);

    const nextErrors = {};
    const nextTouched = {};
    for (const key of Object.keys(INITIAL_VALUES)) {
      nextTouched[key] = true;
      nextErrors[key] = validateSingle(key, values[key], values);
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createTeam({
        teamName: values.teamName.trim(),
        leaderName: values.leaderName.trim(),
        leaderRegisterNumber: values.leaderRegisterNumber.trim().toUpperCase(),
        leaderEmail: values.leaderEmail.trim().toLowerCase(),
        participantName: values.participantName.trim(),
        participantRegisterNumber: values.participantRegisterNumber
          .trim()
          .toUpperCase(),
        participantEmail: values.participantEmail.trim().toLowerCase(),
        password: values.password,
      });

      onAuthenticated(result.team, result.message, result.role);
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      setFormBanner({
        tone: 'error',
        message: err.message || 'Unable to register team. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-view">
      <div className="auth-card__header">
        <h2 className="auth-card__title">Create Your Team</h2>
        <p className="auth-card__subtitle">
          Register your team leader and participant to access the Cold Cipher challenge.
        </p>
      </div>

      {formBanner ? (
        <AlertBanner tone={formBanner.tone} message={formBanner.message} />
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="team-name"
          name="teamName"
          label="Team Name"
          type="text"
          value={values.teamName}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="e.g. Cipher Vanguard"
          autoComplete="organization"
          icon={Shield}
          error={errors.teamName}
          disabled={isSubmitting}
        />

        <div className="member-group">
          <div className="member-group__header">
            <User size={13} aria-hidden="true" />
            <span>TEAM LEADER</span>
          </div>

          <FormField
            id="leader-name"
            name="leaderName"
            label="Leader Name"
            type="text"
            value={values.leaderName}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="e.g. Aarav Krishnan"
            autoComplete="name"
            icon={User}
            error={errors.leaderName}
            disabled={isSubmitting}
          />

          <div className="field-row-2">
            <FormField
              id="leader-reg"
              name="leaderRegisterNumber"
              label="Register No."
              type="text"
              value={values.leaderRegisterNumber}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="24BCS108"
              icon={Hash}
              error={errors.leaderRegisterNumber}
              disabled={isSubmitting}
              monospace
              uppercase
            />

            <FormField
              id="leader-email"
              name="leaderEmail"
              label="Email Address"
              type="email"
              value={values.leaderEmail}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="leader@srcas.ac.in"
              inputMode="email"
              icon={Mail}
              error={errors.leaderEmail}
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="member-group">
          <div className="member-group__header">
            <Users size={13} aria-hidden="true" />
            <span>PARTICIPANT</span>
          </div>

          <FormField
            id="participant-name"
            name="participantName"
            label="Participant Name"
            type="text"
            value={values.participantName}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="e.g. Diya Menon"
            icon={User}
            error={errors.participantName}
            disabled={isSubmitting}
          />

          <div className="field-row-2">
            <FormField
              id="participant-reg"
              name="participantRegisterNumber"
              label="Register No."
              type="text"
              value={values.participantRegisterNumber}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="24BCS114"
              icon={Hash}
              error={errors.participantRegisterNumber}
              disabled={isSubmitting}
              monospace
              uppercase
            />

            <FormField
              id="participant-email"
              name="participantEmail"
              label="Email Address"
              type="email"
              value={values.participantEmail}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="member@srcas.ac.in"
              inputMode="email"
              icon={Mail}
              error={errors.participantEmail}
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="password-block">
          <FormField
            id="team-password"
            name="password"
            label="Team Password"
            type="password"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="Create a strong team password"
            autoComplete="new-password"
            icon={Lock}
            error={errors.password}
            disabled={isSubmitting}
          />
          <PasswordStrengthMeter password={values.password} />
        </div>

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="spin" size={16} aria-hidden="true" />
              <span>Creating Team...</span>
            </>
          ) : (
            <>
              <span>Create Team</span>
              <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
