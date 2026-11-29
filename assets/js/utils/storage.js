import { THEME_KEY } from './constants.js';

export const storage = {
  get(key, fallback = null) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch (_) { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (error) { console.warn('Storage unavailable:', error); return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch (_) { /* storage unavailable */ } },
  getRaw(key, fallback = null) { try { return localStorage.getItem(key) ?? fallback; } catch (_) { return fallback; } },
  setRaw(key, value) { try { localStorage.setItem(key, String(value)); return true; } catch (_) { return false; } }
};

export function initTheme() {
  const saved = storage.get(THEME_KEY, null);
  const theme = saved === 'dark' || saved === 'light' ? saved : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#111827' : '#f8fafc';
  return theme;
}
export function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  storage.set(THEME_KEY, next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = next === 'dark' ? '#111827' : '#f8fafc';
  document.dispatchEvent(new CustomEvent('admin:themechange', { detail: { theme: next } }));
  return next;
}
