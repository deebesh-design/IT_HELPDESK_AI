export default function AlertBanner({ type = 'error', message, onClose }) {
  if (!message) return null;

  const classMap = {
    error: 'alert alert-error',
    success: 'alert alert-success',
    info: 'alert alert-info',
  };

  return (
    <div className={classMap[type] || 'alert alert-info'} role="alert">
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={onClose}
          aria-label="Dismiss notification"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
