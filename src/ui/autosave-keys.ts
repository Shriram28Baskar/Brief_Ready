/** Storage keys for work saved on this device (I3.d); separate so the app shell can listen without loading Zod. */
export const AUTOSAVE_KEY = 'briefready:last-session';
/** 'off' when the user switched saving off; absent means on (DECISIONS.md, 2026-12-12). */
export const AUTOSAVE_SETTING_KEY = 'briefready:autosave';
