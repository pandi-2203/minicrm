import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import InputField from '../components/InputField';
import { useAuth } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractErrorMessage(err) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail[0]?.msg || 'Invalid email or password.';
  }
  return 'Unable to sign in. Please try again.';
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    remember_me: false,
  });
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState(() => {
    if (location.state?.registrationSuccess) {
      return { type: 'success', text: location.state.registrationSuccess };
    }
    return { type: '', text: '' };
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const validate = (values) => {
    const nextErrors = {};
    const trimmedEmail = values.email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!values.password) {
      nextErrors.password = 'Password is required.';
    }

    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, type, checked, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (statusMessage.text) {
      setStatusMessage({ type: '', text: '' });
    }
  };

  const handleForgotPassword = () => {
    setStatusMessage({
      type: 'info',
      text: 'Password reset is not available yet. Please contact your administrator for assistance.',
    });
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
      await login({
        email: formData.email.trim(),
        password: formData.password,
        remember_me: formData.remember_me,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setStatusMessage({ type: 'error', text: extractErrorMessage(err) });
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <div className="card-header">
        <h1 id="login-title" className="card-title">
          Sign in to MiniCRM
        </h1>
        <p className="card-subtitle">
          Enter your credentials to access your dashboard.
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
          id="login-email"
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
          id="login-password"
          name="password"
          label="Password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          required
          autoComplete="current-password"
          placeholder="Enter your password"
          disabled={submitting}
        />

        <div className="form-options-row">
          <label className="checkbox-label" htmlFor="login-remember">
            <input
              id="login-remember"
              name="remember_me"
              type="checkbox"
              className="checkbox-input"
              checked={formData.remember_me}
              onChange={handleChange}
              disabled={submitting}
            />
            <span>Remember Me</span>
          </label>

          <button
            type="button"
            className="text-link-btn"
            onClick={handleForgotPassword}
            disabled={submitting}
          >
            Forgot Password?
          </button>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </div>
      </form>

      <div className="card-footer">
        Don&apos;t have an account? <Link to="/register">Create one</Link>
      </div>
    </section>
  );
}
