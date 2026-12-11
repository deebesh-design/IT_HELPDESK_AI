import { useCallback, useEffect, useState } from 'react';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import AlertBanner from '../components/AlertBanner';

export default function UsersManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'technician',
    department: 'IT Support',
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      const res = await axiosClient.get('/users', { params });
      setUsers(res.data.users || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch users.'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await axiosClient.post('/users', newUser);
      setUsers((prev) => [res.data.user, ...prev]);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'technician',
        department: 'IT Support',
      });
      setSuccess('User account created successfully.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create user.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setError('');
    setSuccess('');
    try {
      const res = await axiosClient.patch(`/users/${userId}`, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u._id === userId ? res.data.user : u)));
      setSuccess(`Updated role to ${nextRole}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const handleToggleActive = async (targetUser) => {
    setError('');
    setSuccess('');
    try {
      const res = await axiosClient.patch(`/users/${targetUser._id}`, {
        isActive: !targetUser.isActive,
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? res.data.user : u)));
      setSuccess(
        `${targetUser.name} is now ${res.data.user.isActive ? 'active' : 'deactivated'}.`
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update user status.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User &amp; Role Management</h1>
          <p className="page-subtitle">
            Create technician or admin accounts, update user roles, and manage access.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h2 className="card-title">Create User or Staff Account</h2>
        </div>

        <form onSubmit={handleCreateUser}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="new-user-name">
                Full Name
              </label>
              <input
                id="new-user-name"
                type="text"
                className="form-input"
                value={newUser.name}
                onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-user-email">
                Email
              </label>
              <input
                id="new-user-email"
                type="email"
                className="form-input"
                value={newUser.email}
                onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-user-password">
                Temporary Password
              </label>
              <input
                id="new-user-password"
                type="password"
                className="form-input"
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-user-role">
                Role
              </label>
              <select
                id="new-user-role"
                className="form-select"
                value={newUser.role}
                onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
              >
                <option value="user">User</option>
                <option value="technician">Technician</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-user-dept">
                Department
              </label>
              <input
                id="new-user-dept"
                type="text"
                className="form-input"
                value={newUser.department}
                onChange={(e) => setNewUser((p) => ({ ...p, department: e.target.value }))}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">All Users ({users.length})</h2>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-input"
              style={{ width: '220px' }}
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="form-select"
              style={{ width: '150px' }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="user">User</option>
              <option value="technician">Technician</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading users..." />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => {
                  const isSelf = item._id === currentUser?._id;
                  return (
                    <tr key={item._id}>
                      <td>{item.name}</td>
                      <td>{item.email}</td>
                      <td>{item.department || 'General'}</td>
                      <td>
                        <select
                          className="form-select"
                          style={{ width: '130px', padding: '5px 8px' }}
                          value={item.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(item._id, e.target.value)}
                        >
                          <option value="user">user</option>
                          <option value="technician">technician</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            item.isActive ? 'badge-resolved' : 'badge-closed'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isSelf}
                          onClick={() => handleToggleActive(item)}
                        >
                          {item.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
