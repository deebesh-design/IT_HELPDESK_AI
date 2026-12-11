import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();

  const handleLinkClick = () => {
    if (onClose) onClose();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div>
            <div className="brand-title">IT Helpdesk</div>
            <div className="brand-sub">Support &amp; AI Assistant</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Workspace</div>
          <NavLink to="/dashboard" className="nav-link" onClick={handleLinkClick}>
            Dashboard
          </NavLink>
          <NavLink to="/tickets" className="nav-link" onClick={handleLinkClick}>
            {user?.role === 'user'
              ? 'My Tickets'
              : user?.role === 'technician'
                ? 'Assigned Tickets'
                : 'All Tickets'}
          </NavLink>
          <NavLink to="/tickets/new" className="nav-link" onClick={handleLinkClick}>
            New Support Ticket
          </NavLink>
          <NavLink to="/ai-assistant" className="nav-link" onClick={handleLinkClick}>
            AI Troubleshooter
          </NavLink>

          {user?.role === 'admin' && (
            <>
              <div className="nav-section-label">Administration</div>
              <NavLink to="/admin/users" className="nav-link" onClick={handleLinkClick}>
                Manage Users
              </NavLink>
              <NavLink to="/admin/knowledge-base" className="nav-link" onClick={handleLinkClick}>
                Knowledge Base
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="user-chip-name">{user?.name}</span>
            <span className="user-chip-role">
              {user?.role} {user?.department ? `· ${user.department}` : ''}
            </span>
          </div>
          <button type="button" className="btn btn-secondary btn-full" onClick={logout}>
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
