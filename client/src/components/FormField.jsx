import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function FormField({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  hint,
  icon: Icon,
  required = true,
  disabled = false,
  inputMode,
  maxLength,
  monospace = false,
  uppercase = false,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const errorId = error ? `${id}-error` : undefined;
  const hintId = !error && hint ? `${id}-hint` : undefined;

  return (
    <div className="form-field">
      <label className="form-field__label" htmlFor={id}>
        <span>{label}</span>
        {required ? (
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <div
        className={[
          'input-shell',
          error ? 'input-shell--error' : '',
          disabled ? 'input-shell--disabled' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {Icon ? (
          <Icon className="input-shell__leading" size={16} aria-hidden="true" />
        ) : null}

        <input
          id={id}
          name={name}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={errorId || hintId}
          className={[
            'input-shell__control',
            monospace ? 'font-mono-input' : '',
            uppercase ? 'font-mono-uppercase' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />

        {isPassword ? (
          <button
            type="button"
            className="input-shell__toggle"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            disabled={disabled}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : null}
      </div>

      {error ? (
        <p id={errorId} className="form-field__error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="form-field__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
