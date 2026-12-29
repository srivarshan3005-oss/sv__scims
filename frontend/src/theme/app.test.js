import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from './ThemeContext';
import LandingPage from '../pages/LandingPage';
import { en, ta } from '../i18n/translations';

beforeAll(() => { window.matchMedia = window.matchMedia || (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
beforeEach(() => localStorage.clear());

const renderLanding = () => render(<ThemeProvider><MemoryRouter><LandingPage /></MemoryRouter></ThemeProvider>);

test('landing page renders the hero in English with sign-in and register links', () => {
  renderLanding();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(en['hero.title']);
  expect(screen.getAllByRole('link', { name: /get started/i }).length).toBeGreaterThan(0);
});

test('language switch changes the hero to Tamil and persists', () => {
  renderLanding();
  fireEvent.click(screen.getAllByLabelText('Switch language')[0]);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ta['hero.title']);
  expect(JSON.parse(localStorage.getItem('scims.settings.v1')).lang).toBe('ta');
  expect(document.documentElement.lang).toBe('ta');
});

test('dark/light toggle flips the mode attribute', () => {
  renderLanding();
  const before = document.documentElement.dataset.mode;
  fireEvent.click(screen.getByLabelText('Toggle light and dark mode'));
  expect(document.documentElement.dataset.mode).not.toBe(before);
});

test('Tamil dictionary covers every English key (no silent fallbacks)', () => {
  expect(Object.keys(en).filter(k => !(k in ta))).toEqual([]);
  expect(Object.keys(ta).filter(k => !(k in en))).toEqual([]);
});
