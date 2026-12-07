'use client';
import { useSyncExternalStore } from 'react';
import { canShare } from './copy';

/** Media query as external state (SSR snapshot = false, so the server renders mobile-first). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** `?engine=rules` forces rules-only (spec M9). Read once from the URL; no effect needed. */
export function useEngineRulesParam(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('engine') === 'rules',
    () => false,
  );
}

/** Whether to offer a Share button (SSR snapshot = false, so server and first client render agree). */
export function useCanShare(): boolean {
  return useSyncExternalStore(() => () => {}, canShare, () => false);
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
