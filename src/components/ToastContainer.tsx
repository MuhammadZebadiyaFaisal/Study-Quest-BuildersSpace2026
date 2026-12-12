import React from 'react';
import { useApp } from '../context/AppContext';
import { X, Sparkles, Trophy, CheckCircle2, Info } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        let icon = <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
        let borderClass = 'border-[var(--sq-border-strong)]';
        let bgClass = 'bg-[var(--sq-surface)]';

        if (toast.type === 'level') {
          icon = <Sparkles className="w-5 h-5 text-amber-500 animate-bounce" />;
          borderClass = 'border-amber-400/50';
          bgClass = 'bg-amber-50 dark:bg-amber-950/60';
        } else if (toast.type === 'badge') {
          icon = <Trophy className="w-5 h-5 text-[var(--sq-accent-fg)]" />;
          borderClass = 'border-[var(--sq-accent-border)]';
          bgClass = 'bg-[var(--sq-accent-soft)]';
        } else if (toast.type === 'info') {
          icon = <Info className="w-5 h-5 text-[var(--sq-accent-fg)]" />;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-lg transition-all duration-300 ${borderClass} ${bgClass}`}
          >
            <div className="shrink-0 mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[var(--sq-text)] truncate">
                  {toast.title}
                </h4>
                {toast.xp && (
                  <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 tabular-nums">
                    +{toast.xp} XP
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--sq-text-secondary)] mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="shrink-0 text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] p-1 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
