import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-fade-in fixed bottom-6 left-1/2 z-[1200] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
        toast.tone === 'error'
          ? 'border-[#b9382c]/30 bg-[#fef2f2] text-[#991b1b]'
          : 'border-[#0c1c33]/15 bg-[#0c1c33] text-white'
      }`}
    >
      {toast.tone === 'error' ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-[#b9382c]" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#e3bd63]" />
      )}
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 rounded p-0.5 opacity-75 transition-opacity hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
