import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../styles/crm.css';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleLogout = async () => {
    setLoggingOut(true);
    setErrorMessage('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setErrorMessage('Could not complete sign out. Please try again.');
      setLoggingOut(false);
    }
  };

  return (
    <section className="dashboard-card" aria-labelledby="dashboard-title">
      <div className="card-header">
        <h1 id="dashboard-title" className="card-title">
          Welcome, {user?.name}
        </h1>
        <p className="card-subtitle">
          You are signed in to your MiniCRM account.
        </p>
      </div>

      {errorMessage && (
        <div className="status-banner error" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="profile-box">
        <div className="profile-row">
          <span className="profile-label">Full Name</span>
          <span className="profile-value">{user?.name}</span>
        </div>

        <div className="profile-row">
          <span className="profile-label">Email Address</span>
          <span className="profile-value">{user?.email}</span>
        </div>
      </div>

      <div className="profile-box dashboard-links">
        <h2 className="crm-subheading">AI workspace</h2>
        <p className="crm-text">Extract customer details, ask the CRM assistant, and search your documents.</p>
        <Link to="/crm">Open AI workspace</Link>
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <>
              <span className="spinner" aria-hidden="true" />
              <span>Signing out…</span>
            </>
          ) : (
            'Logout'
          )}
        </button>
      </div>
    </section>
  );
}
