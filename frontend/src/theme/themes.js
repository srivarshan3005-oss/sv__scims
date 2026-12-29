// Single source of truth for selectable palettes. Values become CSS variables
// (see theme/theme.css) so no component hardcodes colors.
export const THEMES = {
  midnight:  { name: 'Midnight Obsidian', accent: '#7c8cff', dark: { bg: '#07080d', surface: '#10121a', elev: '#171a25' }, light: { bg: '#eef0f6', surface: '#ffffff', elev: '#f6f7fb' } },
  sapphire:  { name: 'Royal Sapphire',    accent: '#3b82f6', dark: { bg: '#040b1c', surface: '#0b1530', elev: '#112042' }, light: { bg: '#eaf1ff', surface: '#ffffff', elev: '#f3f7ff' } },
  aurora:    { name: 'Aurora Purple',     accent: '#a855f7', dark: { bg: '#0b0716', surface: '#150e26', elev: '#1e1535' }, light: { bg: '#f4edff', surface: '#ffffff', elev: '#faf5ff' } },
  emerald:   { name: 'Emerald Luxe',      accent: '#10b981', dark: { bg: '#04100c', surface: '#0a1c15', elev: '#10281e' }, light: { bg: '#e8f8f1', surface: '#ffffff', elev: '#f2fcf8' } },
  gold:      { name: 'Champagne Gold',    accent: '#d4a64a', dark: { bg: '#0d0a05', surface: '#1a140a', elev: '#241c0f' }, light: { bg: '#fbf5e6', surface: '#ffffff', elev: '#fffaf0' } },
  arctic:    { name: 'Arctic Silver',     accent: '#64748b', dark: { bg: '#0c0f14', surface: '#151a22', elev: '#1d242e' }, light: { bg: '#edf1f6', surface: '#ffffff', elev: '#f6f8fb' } },
  teal:      { name: 'Oceanic Teal',      accent: '#14b8a6', dark: { bg: '#030f12', surface: '#09191e', elev: '#0f242b' }, light: { bg: '#e6f7f8', surface: '#ffffff', elev: '#f1fbfb' } },
  rose:      { name: 'Rose Quartz',       accent: '#f472b6', dark: { bg: '#12070d', surface: '#200d17', elev: '#2c1320' }, light: { bg: '#fff0f6', surface: '#ffffff', elev: '#fff7fa' } },
  graphite:  { name: 'Graphite Monochrome', accent: '#e5e7eb', dark: { bg: '#0a0a0a', surface: '#141414', elev: '#1d1d1d' }, light: { bg: '#f0f0f0', surface: '#ffffff', elev: '#f7f7f7' } },
  custom:    { name: 'Custom Accent',     accent: '#6366f1', dark: { bg: '#08090f', surface: '#11131c', elev: '#191c28' }, light: { bg: '#eef0fa', surface: '#ffffff', elev: '#f6f7fd' } },
};

export const LAYOUTS = {
  luxury:    { name: 'Luxury Dashboard' },
  minimal:   { name: 'Minimal Executive' },
  floating:  { name: 'Floating Glass' },
  sidebar:   { name: 'Modern Sidebar' },
  compact:   { name: 'Compact Workspace' },
  spacious:  { name: 'Spacious Workspace' },
  analytics: { name: 'Analytics Focus' },
  citizen:   { name: 'Citizen Friendly' },
};

export const DEFAULT_SETTINGS = {
  theme: 'midnight', mode: 'system', accent: '', layout: 'floating',
  density: 'comfortable', fontScale: 100, motion: 'auto', lang: 'en',
  sidebar: 'expanded', widgets: { stats: true, charts: true, recent: true },
};

// Parse "#rrggbb" and return a readable text color for it.
export const readableOn = (hex) => {
  const h = (hex || '#000').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  // WCAG relative luminance; pick the text colour with the higher contrast (always >= 4.5:1 against one of the two).
  const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const dark = 0.0037;   // luminance of #0b0d12
  const onDark = (L + 0.05) / (dark + 0.05), onWhite = 1.05 / (L + 0.05);
  if (onDark >= 4.5 && onDark >= onWhite) return '#0b0d12';
  if (onWhite >= 4.5) return '#ffffff';
  return '#000000';   // mid-tone accents: pure black always reaches 4.5:1
};
