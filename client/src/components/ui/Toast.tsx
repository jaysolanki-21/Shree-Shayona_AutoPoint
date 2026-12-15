import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = React.useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 sm:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 rounded-card border px-4 py-3 text-sm font-medium shadow-card-hover',
              toast.variant === 'warning' &&
                'border-status-warning/40 bg-surface text-ink',
              toast.variant === 'success' &&
                'border-status-available/40 bg-surface text-ink',
              toast.variant === 'error' &&
                'border-accent/40 bg-surface text-accent',
              toast.variant === 'info' &&
                'border-border bg-charcoal text-white'
            )}
          >
            <div className="flex items-center gap-2.5">
              {toast.variant === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-status-available" />
              )}
              {toast.variant === 'warning' && (
                <AlertCircle className="h-4 w-4 shrink-0 text-status-warning" />
              )}
              {toast.variant === 'error' && (
                <AlertCircle className="h-4 w-4 shrink-0 text-accent" />
              )}
              {toast.variant === 'info' && (
                <Info className="h-4 w-4 shrink-0 text-accent" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
