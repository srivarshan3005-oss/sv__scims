import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from './ThemeContext';
import { THEMES, LAYOUTS, readableOn } from './themes';
import { en, ta } from '../i18n/translations';

beforeAll(() => {
  window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
beforeEach(() => localStorage.clear());

const Probe = () => { const { settings, update } = useTheme(); window.__u = update; return <span data-testid="t">{settings.theme}</span>; };

test('has 10 themes and 8 layouts', () => {
  expect(Object.keys(THEMES)).toHaveLength(10);
  expect(Object.keys(LAYOUTS)).toHaveLength(8);
});

test('theme, layout and language apply to <html> and persist', () => {
  render(<ThemeProvider><Probe /></ThemeProvider>);
  act(() => window.__u({ theme: 'gold', layout: 'compact', lang: 'ta', mode: 'light' }));
  const root = document.documentElement;
  expect(root.dataset.theme).toBe('gold');
  expect(root.dataset.layout).toBe('compact');
  expect(root.dataset.mode).toBe('light');
  expect(root.lang).toBe('ta');
  expect(JSON.parse(localStorage.getItem('scims.settings.v1')).theme).toBe('gold');
  expect(screen.getByTestId('t').textContent).toBe('gold');
});

test('readable text color contrasts with accent', () => {
  expect(readableOn('#ffffff')).toBe('#0b0d12');
  expect(readableOn('#000000')).toBe('#ffffff');
});

test('every English key has a Tamil translation', () => {
  expect(Object.keys(en).filter(k => !(k in ta))).toEqual([]);
});

describe('readableOn picks the text colour with enough contrast', () => {
  const { readableOn, THEMES } = require('./themes');
  const lum = (hex) => { const n = parseInt(hex.replace('#', ''), 16); const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  test('every built-in accent gets at least 4.5:1', () => {
    const accents = Object.values(THEMES).flatMap((t) => [t.accent, t.accentLight, t.accentDark].filter(Boolean));
    expect(accents.length).toBeGreaterThan(0);
    accents.forEach((a) => expect(ratio(a, readableOn(a))).toBeGreaterThanOrEqual(4.5));
  });
  test('the previously failing accent #7c8cff now passes', () => { expect(ratio('#7c8cff', readableOn('#7c8cff'))).toBeGreaterThanOrEqual(4.5); });
});
