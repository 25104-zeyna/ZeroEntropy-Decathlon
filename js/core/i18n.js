/**
 * Caméléon — Minimal i18n.
 * Interface strings: t('key', {var}) from i18n/<lang>.json.
 * Product strings:   loc(value) where value is "text" or {fr, en}.
 * French is the default and the fallback.
 */
const FALLBACK = 'fr';
let lang = FALLBACK;
let dict = {};

export async function initI18n(requested = FALLBACK) {
  lang = requested;
  try {
    const res = await fetch(`./i18n/${lang}.json`);
    if (!res.ok) throw new Error();
    dict = await res.json();
  } catch {
    lang = FALLBACK;
    dict = {};
  }
  document.documentElement.lang = lang;
}

export function setDict(d, l = FALLBACK) { dict = d; lang = l; } // used by tests

export function t(key, vars = {}) {
  const s = dict[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}

export function loc(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value[FALLBACK] ?? '';
}

export const getLang = () => lang;
