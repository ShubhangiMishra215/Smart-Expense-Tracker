const ErrorMessage = ({ message, onRetry }) => (
  <div className="py-6">
    <p className="text-sm text-danger">{message}</p>
    <button onClick={onRetry} className="btn-secondary mt-3">
      Try again
    </button>
  </div>
);

export default ErrorMessage;