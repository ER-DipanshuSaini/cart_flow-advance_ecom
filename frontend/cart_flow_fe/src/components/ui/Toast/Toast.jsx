import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import './Toast.css';

const TOAST_ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export default function Toast({
  id,
  type = 'success', // 'success' | 'error' | 'warning' | 'info'
  title,
  message,
  duration = 5000,
  onClose,
}) {
  const Icon = TOAST_ICONS[type] || Info;
  const [isPaused, setIsPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(0);

  useEffect(() => {
    remainingRef.current = duration;
  }, [duration]);

  useEffect(() => {
    if (!onClose || !duration || duration <= 0 || isPaused) return;
    if (remainingRef.current <= 0) {
      onClose(id);
      return;
    }

    startedAtRef.current = Date.now();
    const timer = setTimeout(() => {
      remainingRef.current = 0;
      onClose(id);
    }, remainingRef.current);

    return () => {
      clearTimeout(timer);
      if (startedAtRef.current > 0) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = 0;
      }
    };
  }, [id, duration, isPaused, onClose]);

  return (
    <div
      className={`cf-ui-toast cf-ui-toast-${type}${isPaused ? ' is-paused' : ''}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="cf-ui-toast-icon-wrap">
        <Icon size={18} />
      </div>
      <div className="cf-ui-toast-content">
        {title && <h5 className="cf-ui-toast-title">{title}</h5>}
        {message && <p className="cf-ui-toast-msg">{message}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          className="cf-ui-toast-close"
          onClick={() => onClose(id)}
          aria-label="Dismiss toast"
        >
          <X size={14} />
        </button>
      )}
      {onClose && duration > 0 && (
        <div
          className="cf-ui-toast-progress"
          style={{ animationDuration: `${duration}ms` }}
        />
      )}
    </div>
  );
}

export function ToastContainer({ toasts = [], onClose, removeToast }) {
  if (toasts.length === 0) return null;
  const handleClose = onClose || removeToast;

  return (
    <div className="cf-ui-toast-container">
      {toasts.map((toast) => (
        <Toast key={toast.id} {...toast} onClose={handleClose} />
      ))}
    </div>
  );
}
