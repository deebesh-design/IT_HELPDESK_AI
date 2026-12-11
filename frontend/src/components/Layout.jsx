import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from './Sidebar';

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              Menu
            </button>
            <span style={{ fontWeight: 600, fontSize: '0.95rem', color: '#334155' }}>
              IT Service Portal
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link to="/ai-assistant" className="btn btn-secondary btn-sm">
              Ask AI
            </Link>
            <Link to="/tickets/new" className="btn btn-primary btn-sm">
              + Create Ticket
            </Link>
            <span
              style={{
                fontSize: '0.8rem',
                color: '#64748b',
                textTransform: 'capitalize',
              }}
            >
              {user?.role}
            </span>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
