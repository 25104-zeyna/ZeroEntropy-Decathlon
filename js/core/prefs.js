/**
 * Caméléon — User preferences (pure, no DOM).
 * Accessibility settings and the knowledge profile are stored together
 * but are independent: changing one never changes another.
 * Stored values are always re-validated; anything unknown falls back
 * to a safe default. Audio playback state is never stored.
 */
export const PREFS_KEY = 'cameleon.prefs.v1';

/** Text size choice → value of the CSS variable --text-scale. */
export const TEXT_SIZES = { small: 0.9, normal: 1, large: 1.2, xlarge: 1.4 };
export const LEVELS = ['beginner', 'expert'];

export const DEFAULTS = Object.freeze({
  textSize: 'normal',
  contrast: false,
  reading: false,
  level: 'beginner',
});

/** Any input → a complete, valid preferences object. */
export function sanitizePrefs(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    textSize: Object.hasOwn(TEXT_SIZES, r.textSize) ? r.textSize : DEFAULTS.textSize,
    contrast: r.contrast === true,
    reading: r.reading === true,
    level: LEVELS.includes(r.level) ? r.level : DEFAULTS.level,
  };
}

export function loadPrefs(storage = globalThis.localStorage) {
  try {
    return sanitizePrefs(JSON.parse(storage?.getItem(PREFS_KEY) ?? 'null'));
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(prefs, storage = globalThis.localStorage) {
  try { storage?.setItem(PREFS_KEY, JSON.stringify(sanitizePrefs(prefs))); } catch { /* private mode / quota: keep in memory */ }
}

/** Reset = accessibility back to defaults; the knowledge profile is kept (it is not an accessibility setting). */
export function resetA11y(prefs) {
  return { ...DEFAULTS, level: sanitizePrefs(prefs).level };
}

/** Preferences → attributes to set on <html> (null = remove). Pure, so it is testable. */
export function prefsToAttributes(prefs) {
  const p = sanitizePrefs(prefs);
  return {
    textScale: String(TEXT_SIZES[p.textSize]),
    text: p.textSize,
    contrast: p.contrast ? 'high' : null,
    reading: p.reading ? 'on' : null,
    // Simplified reading also calms motion; otherwise the OS setting (CSS media query) decides.
    motion: p.reading ? 'reduced' : null,
  };
}
