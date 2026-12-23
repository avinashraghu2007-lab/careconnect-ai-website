import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastNotice } from '../lib/types';

interface ToastStackProps {
  notices: ToastNotice[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ notices, onDismiss }: ToastStackProps) {
  if (notices.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none no-print"
      aria-live="polite"
    >
      {notices.map((n) => {
        const styles =
          n.type === 'success'
            ? 'bg-white border-teal-200 text-[#0B172A]'
            : n.type === 'error'
              ? 'bg-white border-rose-200 text-rose-900'
              : 'bg-white border-cyan-200 text-[#0B172A]';
        const Icon =
          n.type === 'success'
            ? CheckCircle2
            : n.type === 'error'
              ? AlertCircle
              : Info;
        const iconColor =
          n.type === 'success'
            ? 'text-teal-600'
            : n.type === 'error'
              ? 'text-rose-600'
              : 'text-cyan-600';

        return (
          <div
            key={n.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-sm transition-all ${styles}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <p className="text-sm flex-1 leading-snug">{n.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(n.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
