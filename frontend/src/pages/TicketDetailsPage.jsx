import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../constants';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import AlertBanner from '../components/AlertBanner';

export default function TicketDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [commentText, setCommentText] = useState('');
  const [isResolution, setIsResolution] = useState(false);
  const [statusValue, setStatusValue] = useState('Open');
  const [resolutionNote, setResolutionNote] = useState('');
  const [selectedTechId, setSelectedTechId] = useState('');
  const [priorityValue, setPriorityValue] = useState('Medium');
  const [saving, setSaving] = useState(false);

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get(`/tickets/${id}`);
      const loadedTicket = res.data.ticket;
      setTicket(loadedTicket);
      setComments(res.data.comments || []);
      setStatusValue(loadedTicket.status);
      setPriorityValue(loadedTicket.priority);
      setSelectedTechId(loadedTicket.assignedTo?._id || '');

      if (user?.role === 'admin') {
        const techRes = await axiosClient.get('/users/technicians');
        setTechnicians(techRes.data.technicians || []);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  const handleAssignTechnician = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await axiosClient.patch(`/tickets/${ticket._id}/assign`, {
        technicianId: selectedTechId || null,
      });
      setTicket(res.data.ticket);
      setSuccess(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to assign technician.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePriorityChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await axiosClient.patch(`/tickets/${ticket._id}`, {
        priority: priorityValue,
      });
      setTicket(res.data.ticket);
      setSuccess('Ticket priority updated.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update ticket priority.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await axiosClient.patch(`/tickets/${ticket._id}/status`, {
        status: statusValue,
        resolutionComment: resolutionNote.trim() || undefined,
      });
      setTicket(res.data.ticket);
      setComments(res.data.comments || []);
      setResolutionNote('');
      setSuccess(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update ticket status.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await axiosClient.post(`/tickets/${ticket._id}/comments`, {
        message: commentText.trim(),
        isResolution,
      });
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText('');
      setIsResolution(false);
      setSuccess('Comment posted.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTicket = async () => {
    if (!window.confirm('Are you sure you want to delete this ticket?')) return;
    setSaving(true);
    try {
      await axiosClient.delete(`/tickets/${ticket._id}`);
      navigate('/tickets');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete ticket.'));
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading ticket details..." />;
  }

  if (!ticket) {
    return (
      <div>
        <AlertBanner type="error" message={error || 'Ticket not found.'} />
        <Link to="/tickets" className="btn btn-secondary">
          Back to Tickets
        </Link>
      </div>
    );
  }

  const canDelete =
    user?.role === 'admin' ||
    (ticket.createdBy?._id === user?._id && ticket.status === 'Open');

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <span className="ticket-code">{ticket.ticketId}</span>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
          <h1 className="page-title">{ticket.title}</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link to="/tickets" className="btn btn-secondary">
            Back to Tickets
          </Link>
          {canDelete && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleDeleteTicket}
              disabled={saving}
            >
              Delete Ticket
            </button>
          )}
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="two-col-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Issue Description</h2>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                Category: <strong>{ticket.category}</strong>
              </span>
            </div>
            <p style={{ whiteSpace: 'pre-wrap', color: '#1e293b' }}>
              {ticket.description}
            </p>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Comments &amp; Resolution Notes ({comments.length})</h2>
            </div>

            {comments.length === 0 ? (
              <p style={{ color: '#64748b', marginBottom: '16px', fontSize: '0.9rem' }}>
                No comments yet.
              </p>
            ) : (
              <div className="comment-list">
                {comments.map((comment) => (
                  <div
                    key={comment._id}
                    className={`comment-item ${comment.isResolution ? 'resolution' : ''}`}
                  >
                    <div className="comment-meta">
                      <span>
                        <strong>{comment.author?.name || 'User'}</strong> (
                        {comment.author?.role || 'user'})
                        {comment.isResolution && (
                          <span
                            className="badge badge-resolved"
                            style={{ marginLeft: '8px' }}
                          >
                            Resolution
                          </span>
                        )}
                      </span>
                      <span>{new Date(comment.createdAt).toLocaleString()}</span>
                    </div>
                    <p style={{ whiteSpace: 'pre-wrap' }}>{comment.message}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddComment}>
              <div className="form-group">
                <label className="form-label" htmlFor="new-comment">
                  Add Comment
                </label>
                <textarea
                  id="new-comment"
                  className="form-textarea"
                  style={{ minHeight: '85px' }}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a follow-up note or troubleshooting update..."
                  required
                />
              </div>

              {['technician', 'admin'].includes(user?.role) && (
                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    id="is-resolution"
                    type="checkbox"
                    checked={isResolution}
                    onChange={(e) => setIsResolution(e.target.checked)}
                  />
                  <label htmlFor="is-resolution" style={{ fontSize: '0.875rem' }}>
                    Mark as official resolution comment
                  </label>
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={saving}>
                Post Comment
              </button>
            </form>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Ticket Metadata</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.875rem' }}>
              <div>
                <span style={{ color: '#64748b' }}>Created By:</span>{' '}
                <strong>{ticket.createdBy?.name}</strong> ({ticket.createdBy?.email})
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Assigned Technician:</span>{' '}
                <strong>{ticket.assignedTo?.name || 'Unassigned'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Created Date:</span>{' '}
                {new Date(ticket.createdAt).toLocaleString()}
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Last Updated:</span>{' '}
                {new Date(ticket.updatedAt).toLocaleString()}
              </div>
            </div>
          </div>

          {['technician', 'admin'].includes(user?.role) && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Update Status</h2>
              </div>
              <form onSubmit={handleStatusUpdate}>
                <div className="form-group">
                  <label className="form-label" htmlFor="ticket-status">
                    Status
                  </label>
                  <select
                    id="ticket-status"
                    className="form-select"
                    value={statusValue}
                    onChange={(e) => setStatusValue(e.target.value)}
                  >
                    {TICKET_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="resolution-note">
                    Status / Resolution Note (Optional)
                  </label>
                  <textarea
                    id="resolution-note"
                    className="form-textarea"
                    style={{ minHeight: '75px' }}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Document steps taken..."
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                  Save Status
                </button>
              </form>
            </div>
          )}

          {user?.role === 'admin' && (
            <>
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Assign Technician</h2>
                </div>
                <form onSubmit={handleAssignTechnician}>
                  <div className="form-group">
                    <select
                      className="form-select"
                      value={selectedTechId}
                      onChange={(e) => setSelectedTechId(e.target.value)}
                    >
                      <option value="">-- Unassigned --</option>
                      {technicians.map((tech) => (
                        <option key={tech._id} value={tech._id}>
                          {tech.name} ({tech.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-secondary btn-full" disabled={saving}>
                    Update Assignment
                  </button>
                </form>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Change Priority</h2>
                </div>
                <form onSubmit={handlePriorityChange}>
                  <div className="form-group">
                    <select
                      className="form-select"
                      value={priorityValue}
                      onChange={(e) => setPriorityValue(e.target.value)}
                    >
                      {TICKET_PRIORITIES.map((pri) => (
                        <option key={pri} value={pri}>
                          {pri}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-secondary btn-full" disabled={saving}>
                    Update Priority
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
