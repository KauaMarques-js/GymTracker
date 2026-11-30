import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      className={`toast ${isError ? 'toast-error' : 'toast-success'}`}
      role="status"
      aria-live="polite"
    >
      {isError ? (
        <AlertCircle size={18} color="var(--danger-color)" aria-hidden="true" />
      ) : (
        <CheckCircle2 size={18} color="var(--success-color)" aria-hidden="true" />
      )}
      <span style={{ flex: 1 }}>{toast.message}</span>
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={onDismiss}
        aria-label="Fechar notificação"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export default Toast;
