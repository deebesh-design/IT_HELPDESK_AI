import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import AlertBanner from '../components/AlertBanner';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axiosClient.get('/dashboard/stats');
        setStats(res.data.stats);
        setCached(Boolean(res.data.cached));
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load dashboard statistics.'));
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const roleHeadingMap = {
    admin: 'Admin Operations Dashboard',
    technician: 'Technician Support Queue',
    user: 'My Support Dashboard',
  };

  const roleSubtitleMap = {
    admin: 'Monitor system-wide ticket volume, assignments, and knowledge base resources.',
    technician: 'Track tickets assigned to you and update resolution statuses.',
    user: 'Track your support requests or get instant help from the AI assistant.',
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{roleHeadingMap[user?.role] || 'Dashboard'}</h1>
          <p className="page-subtitle">{roleSubtitleMap[user?.role]}</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {!loading && stats && (
            <span className="badge badge-closed">
              {cached ? 'Redis Cache Hit (60s)' : 'Live Database Stats'}
            </span>
          )}
          <Link to="/tickets/new" className="btn btn-primary">
            + New Ticket
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner text="Loading dashboard metrics..." />
      ) : (
        stats && (
          <>
            <div className="stats-grid">
              <StatCard label="Total Tickets" value={stats.total} hint="In your role scope" />
              <StatCard label="Open" value={stats.open} hint="Awaiting action" />
              <StatCard
                label="In Progress"
                value={stats.inProgress}
                hint="Actively being worked on"
              />
              <StatCard
                label="Resolved & Closed"
                value={(stats.resolved || 0) + (stats.closed || 0)}
                hint={`${stats.resolved || 0} resolved · ${stats.closed || 0} closed`}
              />
            </div>

            {user?.role === 'admin' && stats.adminSummary && (
              <div className="stats-grid">
                <StatCard label="Registered Users" value={stats.adminSummary.totalUsers} />
                <StatCard
                  label="Active Technicians"
                  value={stats.adminSummary.totalTechnicians}
                />
                <StatCard
                  label="Knowledge Documents"
                  value={stats.adminSummary.totalKnowledgeDocs}
                />
              </div>
            )}

            <div className="two-col-grid">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Recent Tickets</h2>
                  <Link to="/tickets" className="btn btn-secondary btn-sm">
                    View All
                  </Link>
                </div>

                {stats.recentTickets?.length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                    No tickets found yet. Create a new support ticket to get started.
                  </p>
                ) : (
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Ticket ID</th>
                          <th>Title</th>
                          <th>Priority</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.recentTickets.map((ticket) => (
                          <tr key={ticket._id}>
                            <td>
                              <Link to={`/tickets/${ticket._id}`} className="ticket-code">
                                {ticket.ticketId}
                              </Link>
                            </td>
                            <td>
                              <Link to={`/tickets/${ticket._id}`}>{ticket.title}</Link>
                            </td>
                            <td>
                              <PriorityBadge priority={ticket.priority} />
                            </td>
                            <td>
                              <StatusBadge status={ticket.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Priority Breakdown</h2>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>High Priority</span>
                    <strong>{stats.byPriority?.High || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Medium Priority</span>
                    <strong>{stats.byPriority?.Medium || 0}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Low Priority</span>
                    <strong>{stats.byPriority?.Low || 0}</strong>
                  </div>
                </div>

                <hr style={{ margin: '18px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />

                <div className="card-header" style={{ marginBottom: '10px' }}>
                  <h2 className="card-title">Quick Actions</h2>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <Link to="/ai-assistant" className="btn btn-secondary">
                    Ask AI Troubleshooter
                  </Link>
                  {user?.role === 'admin' && (
                    <>
                      <Link to="/admin/knowledge-base" className="btn btn-secondary">
                        Upload Knowledge Doc
                      </Link>
                      <Link to="/admin/users" className="btn btn-secondary">
                        Manage Users &amp; Staff
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
