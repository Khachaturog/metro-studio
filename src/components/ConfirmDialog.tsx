import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Удалить',
  cancelLabel = 'Отмена',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.56)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 220,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--ui-panel)',
          borderRadius: 14,
          width: 'min(400px, 92vw)',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.3)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderBottom: '1px solid var(--ui-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: '#FEF2F2',
                color: '#DC2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={15} />
            </div>
            <strong style={{ fontSize: 14, color: 'var(--ui-text)' }}>{title}</strong>
          </div>
          <button type="button" className="btn btn-icon" onClick={onCancel}>
            <X size={15} />
          </button>
        </div>

        {message && (
          <div style={{ padding: '14px 16px', fontSize: 13, color: 'var(--ui-text-muted)', lineHeight: 1.5 }}>
            {message}
          </div>
        )}

        <div
          style={{
            padding: '12px 16px',
            background: 'var(--ui-panel-subtle)',
            borderTop: '1px solid var(--ui-border)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
          }}
        >
          <button type="button" className="btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
