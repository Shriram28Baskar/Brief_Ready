'use client';
import { useSyncExternalStore } from 'react';
import { MoonIcon, SunIcon } from './marks';

export const THEME_KEY = 'briefready:theme';
export type Theme = 'light' | 'dark';

const THEME_EVENT = 'briefready:theme-change';

function getSnapshot(): Theme {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === 'light' || explicit === 'dark') return explicit;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function subscribe(onStoreChange: () => void): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY) {
      if (e.newValue === 'light' || e.newValue === 'dark') document.documentElement.dataset.theme = e.newValue;
      else delete document.documentElement.dataset.theme;
      onStoreChange();
    }
  };
  mq.addEventListener('change', onStoreChange);
  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener('storage', onStorage);
  return () => {
    mq.removeEventListener('change', onStoreChange);
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Switches between Light and Dark mode, persisting the user's explicit choice in localStorage
 * while keeping OS prefers-color-scheme as the default until toggled.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getSnapshot, () => null);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';

  const toggle = () => {
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode or blocked storage still switches the live document theme.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const label = theme === null ? 'Switch color theme' : next === 'light' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-shell-muted/40 px-2.5 text-[0.95rem] font-medium text-shell-ink hover:bg-white/10 ${className}`}
    >
      {theme === 'dark' ? <SunIcon className="size-4.5 shrink-0" /> : <MoonIcon className="size-4.5 shrink-0" />}
      <span className="max-sm:sr-only">{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}
