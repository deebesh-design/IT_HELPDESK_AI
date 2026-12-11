import { useCallback, useEffect, useState } from 'react';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { TICKET_CATEGORIES } from '../constants';
import LoadingSpinner from '../components/LoadingSpinner';
import AlertBanner from '../components/AlertBanner';

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Network');
  const [file, setFile] = useState(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/knowledge');
      setDocuments(res.data.documents || []);
      setSearchMode('');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load knowledge documents.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose a PDF or TXT file to upload.');
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('file', file);

      const res = await axiosClient.post('/knowledge', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setDocuments((prev) => [res.data.document, ...prev]);
      setTitle('');
      setFile(null);
      e.target.reset();
      setSuccess(res.data.message);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to upload knowledge document.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      loadDocuments();
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/knowledge/search', {
        params: { q: searchQuery.trim() },
      });
      setDocuments(res.data.documents || []);
      setSearchMode(res.data.mode || '');
    } catch (err) {
      setError(getErrorMessage(err, 'Search failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (docId) => {
    if (!window.confirm('Delete this document and its Pinecone vectors?')) return;
    setError('');
    setSuccess('');

    try {
      await axiosClient.delete(`/knowledge/${docId}`);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
      setSuccess('Knowledge document deleted.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete document.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Knowledge Base (RAG Documents)</h1>
          <p className="page-subtitle">
            Upload PDF or TXT troubleshooting guides. Documents are chunked, embedded via Gemini, and stored in Pinecone.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h2 className="card-title">Upload Troubleshooting Document</h2>
        </div>

        <form onSubmit={handleUpload}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="kb-title">
                Document Title
              </label>
              <input
                id="kb-title"
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Campus Wi-Fi Setup & Troubleshooting"
                minLength={3}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="kb-category">
                Category
              </label>
              <select
                id="kb-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="kb-file">
                File (.pdf or .txt, max 5 MB)
              </label>
              <input
                id="kb-file"
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                className="form-input"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={uploading}>
            {uploading ? 'Extracting, Embedding & Indexing...' : 'Upload & Index Document'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Indexed Documents ({documents.length})</h2>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              className="form-input"
              style={{ width: '240px' }}
              placeholder="Semantic search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              Search
            </button>
            {searchQuery && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearchQuery('');
                  loadDocuments();
                }}
              >
                Reset
              </button>
            )}
          </form>
        </div>

        {searchMode && (
          <div className="alert alert-info" style={{ marginBottom: '14px' }}>
            <span>
              Search results mode:{' '}
              <strong>
                {searchMode === 'semantic'
                  ? 'Pinecone Vector Semantic Search'
                  : 'Keyword Fallback Search'}
              </strong>
            </span>
          </div>
        )}

        {loading ? (
          <LoadingSpinner text="Loading knowledge documents..." />
        ) : documents.length === 0 ? (
          <p style={{ color: '#64748b' }}>
            No knowledge documents found. Upload a PDF or TXT guide to power the AI assistant.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>File</th>
                  <th>Category</th>
                  <th>Chunks</th>
                  <th>Uploaded By</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc._id}>
                    <td>
                      <strong>{doc.title}</strong>
                      {doc.textPreview && (
                        <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                          {doc.textPreview.slice(0, 110)}...
                        </div>
                      )}
                    </td>
                    <td>
                      {doc.fileName} ({doc.fileType?.toUpperCase()})
                    </td>
                    <td>{doc.category}</td>
                    <td>{doc.chunkCount}</td>
                    <td>{doc.uploadedBy?.name || 'Admin'}</td>
                    <td>{new Date(doc.createdAt).toLocaleDateString()}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(doc._id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
