import { useCallback } from 'react';
import { useTheme } from '../theme/ThemeContext';
import { en, ta } from './translations';
import { setDateLocale } from '../utils/helpers';

const DICTS = { en, ta };

/** Replaces {name} placeholders. Unknown placeholders are left visible so a missing value is noticed in testing. */
export const interpolate = (text, vars) =>
  vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? vars[k] : m)) : text;

export const useI18n = () => {
  const { settings, update } = useTheme();
  const lang = settings.lang;
  setDateLocale(lang);
  const t = useCallback((key, vars) => interpolate(DICTS[lang]?.[key] ?? en[key] ?? key, vars), [lang]);
  const setLang = useCallback((l) => update({ lang: l }), [update]);
  return { t, lang, setLang };
};
