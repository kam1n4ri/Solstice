import { useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'solstice-theme';
const THEME_EVENT = 'solstice-theme-changed';

/**
 * Windows enabled for Solstice's Native Matte Graphite Dark Mode.
 * All suite apps (Hub, PDF, Docs, Whiteboard, Toolbox) follow the user's Light/Dark/System setting.
 */
const DARK_MODE_ENABLED_WINDOWS = new Set<string>([
  'hub',
  'pdf',
  'docs',
  'whiteboard',
  'toolbox',
]);

export function getCurrentWindowKey(): string {
  if (typeof window === 'undefined') return 'hub';
  const params = new URLSearchParams(window.location.search);
  const paramTool = params.get('tool');
  if (paramTool) return paramTool;

  const hash = window.location.hash;
  if (hash.includes('tool=')) {
    const match = hash.match(/tool=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) return match[1];
  }
  return 'hub';
}

export function getThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'system') return getSystemPrefersDark();
  return false;
}

export function applyThemeForCurrentWindow(pref?: ThemePreference): boolean {
  if (typeof document === 'undefined') return false;
  const windowKey = getCurrentWindowKey();
  const effectivePref = pref ?? getThemePreference();
  const shouldBeDark =
    DARK_MODE_ENABLED_WINDOWS.has(windowKey) && resolveIsDark(effectivePref);

  document.documentElement.classList.toggle('dark', shouldBeDark);
  return shouldBeDark;
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore storage access errors
  }
  applyThemeForCurrentWindow(pref);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: pref }));
  }
}

let listenersInitialized = false;

export function initThemeForCurrentWindow(): void {
  applyThemeForCurrentWindow();

  if (listenersInitialized || typeof window === 'undefined') return;
  listenersInitialized = true;

  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystemChange = () => {
    if (getThemePreference() === 'system') {
      applyThemeForCurrentWindow('system');
      window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: 'system' }));
    }
  };
  media?.addEventListener?.('change', onSystemChange);

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      applyThemeForCurrentWindow();
      window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: getThemePreference() }));
    }
  });
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const [pref, setPref] = useState<ThemePreference>(() => getThemePreference());

  useEffect(() => {
    const sync = () => setPref(getThemePreference());
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return [pref, setThemePreference];
}

export function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  return isDark;
}
