import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { THEMES, DEFAULT_SETTINGS, readableOn } from './themes';

const KEY = 'scims.settings.v1';
const Ctx = createContext(null);

const load = () => {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...DEFAULT_SETTINGS }; }
};

export function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(load);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const fn = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const resolvedMode = settings.mode === 'system' ? (systemDark ? 'dark' : 'light') : settings.mode;

  useEffect(() => {
    const t = THEMES[settings.theme] || THEMES.midnight;
    const accent = (settings.theme === 'custom' || settings.accent) && settings.accent ? settings.accent : t.accent;
    const pal = t[resolvedMode];
    const root = document.documentElement;
    const set = (k, v) => root.style.setProperty(k, v);
    set('--bg', pal.bg); set('--surface', pal.surface); set('--elev', pal.elev);
    set('--accent', accent); set('--on-accent', readableOn(accent));
    set('--font-scale', String(settings.fontScale / 100));
    root.dataset.mode = resolvedMode;
    root.dataset.theme = settings.theme;
    root.dataset.layout = settings.layout;
    root.dataset.density = settings.density;
    root.dataset.motion = settings.motion;
    root.dataset.sidebar = settings.sidebar;
    root.lang = settings.lang === 'ta' ? 'ta' : 'en';
    root.setAttribute('data-bs-theme', resolvedMode);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage may be blocked */ }
  }, [settings, resolvedMode]);

  const update = useCallback((patch) => setSettings(s => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setSettings({ ...DEFAULT_SETTINGS }), []);
  const value = useMemo(() => ({ settings, update, reset, resolvedMode }), [settings, update, reset, resolvedMode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTheme must be used within <ThemeProvider>');
  return c;
};
