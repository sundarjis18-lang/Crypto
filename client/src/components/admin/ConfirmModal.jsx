import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'warning',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="modal-card modal-card--sm">
        <div className="modal-card__header">
          <div className="modal-card__title-wrap">
            <AlertTriangle
              size={18}
              className={
                tone === 'danger' ? 'text-danger' : 'text-accent'
              }
              aria-hidden="true"
            />
            <h3 id="confirm-modal-title" className="modal-card__title">
              {title}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close confirmation"
          >
            <X size={16} />
          </button>
        </div>

        <p className="modal-card__body">{message}</p>

        <div className="modal-card__actions">
          <button
            type="button"
            className="btn-secondary modal-btn"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              tone === 'danger'
                ? 'btn-danger modal-btn'
                : 'btn-primary modal-btn'
            }
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
