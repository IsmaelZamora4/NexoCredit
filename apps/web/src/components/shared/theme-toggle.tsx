import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { applyThemePreference, THEME_STORAGE_KEY, type ThemePreference } from '@/lib/theme';

const options: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Oscuro', Icon: Moon },
  { value: 'system', label: 'Sistema', Icon: Monitor },
];

interface Props {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: Props) {
  const [preference, setPreference] = useState<ThemePreference>('system');

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* Storage may be disabled by the browser. */ }
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      setPreference(saved);
      applyThemePreference(saved);
    }
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const syncSystemTheme = () => {
      let current: string | null = null;
      try { current = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* System theme still works without storage. */ }
      if (current === 'system' || !current) {
        applyThemePreference('system');
      }
    };
    systemTheme.addEventListener('change', syncSystemTheme);
    return () => systemTheme.removeEventListener('change', syncSystemTheme);
  }, []);

  function chooseTheme(next: ThemePreference) {
    setPreference(next);
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* Keep this selection active for the current page. */ }
    applyThemePreference(next);
  }

  return (
    <fieldset className={compact ? 'theme-toggle-compact' : 'inline-flex rounded-lg border border-border bg-card p-1'} aria-label="Preferencia de tema">
      <legend className="sr-only">Tema de apariencia</legend>
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => chooseTheme(value)}
          aria-pressed={preference === value}
          aria-label={`Tema ${label.toLowerCase()}`}
          title={label}
          className={compact
            ? 'theme-toggle-compact-button'
            : 'inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-secondary aria-pressed:text-foreground sm:px-3'}
        >
          <Icon aria-hidden="true" size={compact ? 20 : 16} />
          <span className={compact ? 'sr-only' : 'sr-only sm:not-sr-only'}>{label}</span>
        </button>
      ))}
    </fieldset>
  );
}
