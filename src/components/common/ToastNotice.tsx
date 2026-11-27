import { useEffect } from 'react';

export type ToastNoticeKind = 'success' | 'danger' | 'info' | 'warning';

export interface ToastNoticeData {
  readonly id?: string;
  readonly kind: ToastNoticeKind;
  readonly title?: string;
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

interface ToastNoticeProps {
  readonly notice: ToastNoticeData | null;
  readonly onDismiss: () => void;
  readonly autoHideMs?: number;
}

const ICON_BY_KIND: Record<ToastNoticeKind, string> = {
  success: 'fas fa-check-circle',
  danger: 'fas fa-exclamation-circle',
  warning: 'fas fa-exclamation-triangle',
  info: 'fas fa-info-circle',
};

/** Accessible toast notification replacing native browser alert/confirm feedback */
export function ToastNotice({ notice, onDismiss, autoHideMs = 4000 }: ToastNoticeProps) {
  useEffect(() => {
    if (!notice || autoHideMs <= 0) {
      return undefined;
    }
    const timer = window.setTimeout(onDismiss, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [notice, autoHideMs, onDismiss]);

  if (!notice) {
    return null;
  }

  const isAssertive = notice.kind === 'danger' || notice.kind === 'warning';

  return (
    <div
      className={`toast-notice toast-notice--${notice.kind}`}
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
    >
      <span className="toast-notice-icon" aria-hidden="true">
        <i className={ICON_BY_KIND[notice.kind]} />
      </span>

      <div className="toast-notice-body">
        {notice.title ? <strong className="toast-notice-title">{notice.title}</strong> : null}
        <p className="toast-notice-message">{notice.message}</p>
        {notice.actionLabel && notice.onAction ? (
          <button
            type="button"
            className="btn btn-outline-primary"
            style={{ marginTop: '0.45rem', padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
            onClick={notice.onAction}
          >
            {notice.actionLabel}
          </button>
        ) : null}
      </div>

      <button
        type="button"
        className="toast-notice-close"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        <i className="fas fa-times" aria-hidden="true" />
      </button>
    </div>
  );
}
