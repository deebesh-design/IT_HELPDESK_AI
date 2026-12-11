export default function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="spinner-box" role="status">
      <div className="spinner" />
      <span>{text}</span>
    </div>
  );
}
