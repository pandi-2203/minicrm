import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import InputField from '../components/InputField';
import { useAuth } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^\+?[0-9]{10,15}$/;

function extractErrorMessage(err) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail[0]?.msg || 'Please check your input and try again.';
  }
  return 'Unable to complete registration. Please try again.';
}

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobile_number: '',
    password: '',
    confirm_password: '',
  });
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const validate = (values) => {
    const nextErrors = {};
    const trimmedName = values.name.trim();
    const trimmedEmail = values.email.trim();
    const normalizedMobile = values.mobile_number.trim().replace(/[\s\-()]/g, '');

    if (!trimmedName) {
      nextErrors.name = 'Full name is required.';
    } else if (trimmedName.length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!normalizedMobile) {
      nextErrors.mobile_number = 'Mobile number is required.';
    } else if (!MOBILE_REGEX.test(normalizedMobile)) {
      nextErrors.mobile_number = 'Enter 10 to 15 digits (optional leading +).';
    }

    if (!values.password) {
      nextErrors.password = 'Password is required.';
    } else if (values.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (!values.confirm_password) {
      nextErrors.confirm_password = 'Please confirm your password.';
    } else if (values.password !== values.confirm_password) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }

    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (statusMessage.text) {
      setStatusMessage({ type: '', text: '' });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validate(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusMessage({
        type: 'error',
        text: 'Please correct the highlighted fields and try again.',
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage({ type: '', text: '' });

    try {
      const result = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        mobile_number: formData.mobile_number.trim(),
        password: formData.password,
        confirm_password: formData.confirm_password,
      });

      const message = result?.message || 'Account created successfully. Redirecting to sign in…';
      setStatusMessage({ type: 'success', text: message });

      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { registrationSuccess: 'Account created successfully. Please sign in.' },
        });
      }, 1000);
    } catch (err) {
      setStatusMessage({ type: 'error', text: extractErrorMessage(err) });
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <div className="card-header">
        <h1 id="register-title" className="card-title">
          Create your account
        </h1>
        <p className="card-subtitle">
          Enter your details below to register for MiniCRM.
        </p>
      </div>

      {statusMessage.text && (
        <div
          className={`status-banner ${statusMessage.type}`}
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {statusMessage.text}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <InputField
          id="register-name"
          name="name"
          label="Full Name"
          type="text"
          value={formData.name}
          onChange={handleChange}
          error={errors.name}
          required
          autoComplete="name"
          placeholder="Jane Doe"
          disabled={submitting}
        />

        <InputField
          id="register-email"
          name="email"
          label="Email Address"
          type="email"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
          required
          autoComplete="email"
          placeholder="jane@example.com"
          disabled={submitting}
        />

        <InputField
          id="register-mobile"
          name="mobile_number"
          label="Mobile Number"
          type="tel"
          value={formData.mobile_number}
          onChange={handleChange}
          error={errors.mobile_number}
          helperText="10 to 15 digits, optional country code prefix (e.g. +14155550199)."
          required
          autoComplete="tel"
          placeholder="+14155550199"
          disabled={submitting}
        />

        <InputField
          id="register-password"
          name="password"
          label="Password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          helperText="Use at least 8 characters."
          required
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          disabled={submitting}
        />

        <InputField
          id="register-confirm-password"
          name="confirm_password"
          label="Confirm Password"
          type="password"
          value={formData.confirm_password}
          onChange={handleChange}
          error={errors.confirm_password}
          required
          autoComplete="new-password"
          placeholder="Re-enter your password"
          disabled={submitting}
        />

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Creating account…</span>
              </>
            ) : (
              'Create account'
            )}
          </button>
        </div>
      </form>

      <div className="card-footer">
        Already have an account? <Link to="/login">Sign in</Link>
      </div>
    </section>
  );
}
