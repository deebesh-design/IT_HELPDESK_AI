import { useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { TICKET_CATEGORIES } from '../constants';
import AlertBanner from '../components/AlertBanner';

const STARTER_PROMPTS = [
  'How do I reconnect to campus Wi-Fi if authentication keeps failing?',
  'My office printer is showing offline or paper jam errors.',
  'How do I reset my student account password?',
];

export default function AiAssistantPage() {
  const [question, setQuestion] = useState('');
  const [category, setCategory] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am the IT Helpdesk AI Assistant. Ask a technical question and I will search our verified troubleshooting knowledge base for step-by-step guidance.',
      sources: [],
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sendQuestion = async (textToAsk) => {
    const trimmed = textToAsk.trim();
    if (trimmed.length < 5) {
      setError('Please enter a question with at least 5 characters.');
      return;
    }

    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);

    try {
      const payload = { question: trimmed };
      if (category) payload.category = category;

      const res = await axiosClient.post('/ai/ask', payload);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.answer,
          steps: res.data.steps || [],
          sources: res.data.sources || [],
          hasKnowledgeMatch: res.data.hasKnowledgeMatch,
        },
      ]);
    } catch (err) {
      const msg = getErrorMessage(
        err,
        'AI troubleshooting service is currently unavailable.'
      );
      setError(msg);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Unable to generate a response right now: ${msg}`,
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(question);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Troubleshooting Assistant</h1>
          <p className="page-subtitle">
            Powered by Pinecone semantic search and Gemini AI grounded in our IT knowledge base.
          </p>
        </div>
        <Link to="/tickets/new" className="btn btn-secondary">
          Still Stuck? Create a Ticket
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="card chat-container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '180px' }}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={loading}
              onClick={() => sendQuestion(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="chat-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`chat-bubble ${msg.role}`}>
              <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="source-list">
                  <div>
                    <strong>Source Documents Used:</strong>
                  </div>
                  {msg.sources.map((src, sIdx) => (
                    <span key={`${src.documentId || src.title}-${sIdx}`} className="source-tag">
                      {src.title} ({src.fileName}) · {Math.round((src.relevanceScore || 0) * 100)}%
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="chat-bubble assistant">
              Searching knowledge base and generating troubleshooting steps...
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            className="form-input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Describe your IT problem (e.g. Outlook won't sync emails)..."
            disabled={loading}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Thinking...' : 'Ask AI'}
          </button>
        </form>
      </div>
    </div>
  );
}
