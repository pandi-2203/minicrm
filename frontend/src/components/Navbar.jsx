import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { isAuthenticated } = useAuth();

  return (
    <header className="navbar">
      <nav className="navbar-inner" aria-label="Primary navigation">
        <NavLink to={isAuthenticated ? '/dashboard' : '/login'} className="navbar-brand">
          MiniCRM
        </NavLink>

        <div className="navbar-links">
          {isAuthenticated ? (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/crm"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                AI workspace
              </NavLink>
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                Login
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                Register
              </NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
