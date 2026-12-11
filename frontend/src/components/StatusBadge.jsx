export default function StatusBadge({ status }) {
  const map = {
    Open: 'badge badge-open',
    'In Progress': 'badge badge-progress',
    Resolved: 'badge badge-resolved',
    Closed: 'badge badge-closed',
  };

  return <span className={map[status] || 'badge badge-closed'}>{status}</span>;
}
