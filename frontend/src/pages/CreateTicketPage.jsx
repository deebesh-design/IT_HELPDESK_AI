import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../constants';
import AlertBanner from '../components/AlertBanner';

export default function CreateTicketPage() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    category: 'Network',
    priority: 'Medium',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await axiosClient.post('/tickets', formData);
      navigate(`/tickets/${res.data.ticket._id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create support ticket.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Create Support Ticket</h1>
          <p className="page-subtitle">
            Describe your technical issue clearly so IT support can resolve it quickly.
          </p>
        </div>
        <Link to="/ai-assistant" className="btn btn-secondary">
          Try AI Troubleshooter First
        </Link>
      </div>

      <div className="card" style={{ maxWidth: '760px' }}>
        <AlertBanner type="error" message={error} onClose={() => setError('')} />

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="ticket-title">
              Issue Title
            </label>
            <input
              id="ticket-title"
              name="title"
              type="text"
              className="form-input"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Unable to connect to Campus Wi-Fi in Lab 2"
              minLength={3}
              maxLength={150}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="ticket-category">
                Category
              </label>
              <select
                id="ticket-category"
                name="category"
                className="form-select"
                value={formData.category}
                onChange={handleChange}
              >
                {TICKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ticket-priority">
                Priority
              </label>
              <select
                id="ticket-priority"
                name="priority"
                className="form-select"
                value={formData.priority}
                onChange={handleChange}
              >
                {TICKET_PRIORITIES.map((pri) => (
                  <option key={pri} value={pri}>
                    {pri}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="ticket-description">
              Detailed Description
            </label>
            <textarea
              id="ticket-description"
              name="description"
              className="form-textarea"
              value={formData.description}
              onChange={handleChange}
              placeholder="Include error messages, device type, building/room number, and steps already tried..."
              minLength={10}
              maxLength={3000}
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting Ticket...' : 'Submit Ticket'}
            </button>
            <Link to="/tickets" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
