import React from 'react';
import { useApp } from '../context/AppContext';
import { Building2, Sparkles } from 'lucide-react';

interface ThemeStyleSwitcherProps {
  compact?: boolean;
}

export const ThemeStyleSwitcher: React.FC<ThemeStyleSwitcherProps> = ({ compact = false }) => {
  const { uiThemeStyle, setUiThemeStyle } = useApp();

  return (
    <div
      role="group"
      aria-label="Visual theme preset"
      className="inline-flex items-center p-0.5 rounded-lg bg-[var(--sq-subtle)] border border-[var(--sq-border)] shrink-0"
    >
      <button
        type="button"
        onClick={() => setUiThemeStyle('ums')}
        aria-pressed={uiThemeStyle === 'ums'}
        title="Academic theme (Institutional Alabaster & Royal Cobalt)"
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          uiThemeStyle === 'ums'
            ? 'bg-[var(--sq-surface)] text-[var(--sq-accent-fg)] shadow-2xs border border-[var(--sq-border)]'
            : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] border border-transparent'
        }`}
      >
        <Building2 className="w-3 h-3 shrink-0" />
        <span>Academic</span>
      </button>

      <button
        type="button"
        onClick={() => setUiThemeStyle('warm')}
        aria-pressed={uiThemeStyle === 'warm'}
        title="Warm theme (Warm Cream & Terracotta)"
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          uiThemeStyle === 'warm'
            ? 'bg-[var(--sq-surface)] text-[var(--sq-accent-fg)] shadow-2xs border border-[var(--sq-border)]'
            : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] border border-transparent'
        }`}
      >
        <Sparkles className="w-3 h-3 shrink-0" />
        <span>Warm</span>
      </button>
    </div>
  );
};
