/**
 * Caméléon — "Personnalisez votre expérience" panel.
 * A disclosure panel under the header (not a modal): toggle button with
 * aria-expanded, Escape closes it and returns focus to the button.
 * Owns: text size, simplified reading, enhanced contrast, audio, reset.
 * The product page is never re-rendered by an accessibility change:
 * everything is applied with attributes on <html> and CSS.
 */
import { el, uniqueId } from './dom.js';
import { TEXT_SIZES, loadPrefs, savePrefs, sanitizePrefs, resetA11y, prefsToAttributes } from './prefs.js';
import { createSpeaker } from './speech.js';

let prefs = loadPrefs();
let t = (k) => k;
let announce = () => {};
let getSpeechText = () => '';
let speaker;
let toggle; let panel; let audioStatus; let audioButtons = {};
const changeListeners = new Set();

/** Apply preferences to <html>. Exported for main.js (applied before the first render). */
export function applyPrefs(p = prefs, root = document.documentElement) {
  const a = prefsToAttributes(p);
  root.style.setProperty('--text-scale', a.textScale);
  for (const [attr, v] of [['text', a.text], ['contrast', a.contrast], ['reading', a.reading], ['motion', a.motion]]) {
    if (v) root.dataset[attr] = v; else delete root.dataset[attr];
  }
}

export const getPrefs = () => ({ ...prefs });

/** Change some preferences, save, apply, notify. */
export function updatePrefs(patch) {
  prefs = sanitizePrefs({ ...prefs, ...patch });
  savePrefs(prefs);
  applyPrefs(prefs);
  syncControls();
  changeListeners.forEach((fn) => fn(prefs, patch));
}

export function onPrefsChange(fn) { changeListeners.add(fn); return () => changeListeners.delete(fn); }

/** Stop the audio (called on product or profile change: the text no longer matches). */
export function stopAudio() { speaker?.stop(); }

/* ---------- Panel ---------- */
function openPanel() {
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  panel.querySelector('input, button')?.focus();
}
function closePanel({ focus = true } = {}) {
  if (panel.hidden) return;
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  if (focus) toggle.focus();
}

function syncControls() {
  if (!panel) return;
  panel.querySelectorAll('input[name="pref-text"]').forEach((r) => { r.checked = r.value === prefs.textSize; });
  panel.querySelectorAll('input[name="pref-level"]').forEach((r) => { r.checked = r.value === prefs.level; });
  panel.querySelector('#pref-reading').checked = prefs.reading;
  panel.querySelector('#pref-contrast').checked = prefs.contrast;
}

function renderAudioState(state) {
  const { play, pause, resume, stop } = audioButtons;
  play.hidden = state !== 'idle';
  pause.hidden = state !== 'playing';
  resume.hidden = state !== 'paused';
  stop.disabled = state === 'idle';
  audioStatus.textContent = t(`prefs.audio.state.${state}`);
}

function switchRow(id, labelKey, hintKey, onChange) {
  const hintId = `${id}-hint`;
  return el('div', { class: 'prefs-row prefs-switch' },
    el('input', { type: 'checkbox', id, role: 'switch', 'aria-describedby': hintId,
      onchange: (e) => onChange(e.target.checked) }),
    el('label', { for: id }, t(labelKey)),
    el('p', { class: 'prefs-hint', id: hintId }, t(hintKey)));
}

function buildPanel() {
  const titleId = uniqueId('prefs-title');
  const sizeName = 'pref-text';
  const sizes = el('fieldset', { class: 'prefs-row prefs-sizes' },
    el('legend', {}, t('prefs.text')),
    el('div', { class: 'prefs-seg' }, ...Object.keys(TEXT_SIZES).map((k) => {
      const id = `pref-text-${k}`;
      return el('span', { class: `prefs-seg-item prefs-size-${k}` },
        el('input', { type: 'radio', name: sizeName, id, value: k,
          onchange: () => { updatePrefs({ textSize: k }); announce(t('prefs.text.changed', { size: t(`prefs.text.${k}`) })); } }),
        el('label', { for: id }, el('span', { 'aria-hidden': 'true', class: 'prefs-size-a' }, 'A'), ' ', t(`prefs.text.${k}`)));
    })));

  audioStatus = el('p', { class: 'prefs-audio-status', role: 'status' });
  const btn = (key, cls, onclick) => el('button', { type: 'button', class: `btn prefs-audio-btn ${cls}`, onclick }, t(key));
  audioButtons = {
    play: btn('prefs.audio.play', 'btn-primary', () => {
      const text = getSpeechText();
      if (!speaker.play(text)) audioStatus.textContent = t('prefs.audio.empty');
    }),
    pause: btn('prefs.audio.pause', '', () => speaker.pause()),
    resume: btn('prefs.audio.resume', 'btn-primary', () => speaker.resume()),
    stop: btn('prefs.audio.stop', '', () => speaker.stop()),
  };
  const audio = el('div', { class: 'prefs-row prefs-audio', role: 'group', 'aria-labelledby': `${titleId}-audio` },
    el('p', { class: 'prefs-label', id: `${titleId}-audio` }, t('prefs.audio')),
    speaker.supported
      ? [el('div', { class: 'prefs-audio-btns' }, ...Object.values(audioButtons)), audioStatus]
      : el('p', { class: 'prefs-hint prefs-audio-unsupported' }, t('prefs.audio.unsupported')));

  panel.replaceChildren(
    el('div', { class: 'prefs-head' },
      el('h2', { id: titleId }, t('prefs.title')),
      el('button', { type: 'button', class: 'prefs-close', 'aria-label': t('prefs.close'), onclick: () => closePanel() }, '×')),
    el('p', { class: 'prefs-intro' }, t('prefs.intro')),
    el('fieldset', { class: 'prefs-row prefs-sizes prefs-profile' },
      el('legend', {}, t('profile.legend')),
      el('div', { class: 'prefs-seg' }, ...['beginner', 'expert'].map((lv) => el('span', { class: 'prefs-seg-item' },
        el('input', { type: 'radio', name: 'pref-level', id: `pref-level-${lv}`, value: lv,
          onchange: () => { updatePrefs({ level: lv }); announce(t('profile.changed', { level: t(`profile.${lv}`) })); } }),
        el('label', { for: `pref-level-${lv}` }, t(`profile.${lv}`))))),
      el('p', { class: 'prefs-hint' }, t('profile.hint'))),
    sizes,
    switchRow('pref-reading', 'prefs.reading', 'prefs.reading.hint', (v) => {
      updatePrefs({ reading: v }); announce(t(v ? 'prefs.reading.on' : 'prefs.reading.off'));
    }),
    switchRow('pref-contrast', 'prefs.contrast', 'prefs.contrast.hint', (v) => {
      updatePrefs({ contrast: v }); announce(t(v ? 'prefs.contrast.on' : 'prefs.contrast.off'));
    }),
    audio,
    el('div', { class: 'prefs-foot' },
      el('button', { type: 'button', class: 'btn prefs-reset', 'aria-describedby': `${titleId}-reset-hint`, onclick: () => {
        updatePrefs(resetA11y(prefs));
        announce(t('prefs.reset.done'));
      } }, t('prefs.reset')),
      el('p', { class: 'prefs-hint', id: `${titleId}-reset-hint` }, t('prefs.reset.hint'))),
  );
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-labelledby', titleId);
  if (speaker.supported) renderAudioState(speaker.state);
  syncControls();
}

/**
 * @param {{t:Function, announce:Function, getSpeechText:Function}} ctx
 */
export function initPrefs(ctx, synth, Utterance) {
  ({ t, announce, getSpeechText } = ctx);
  speaker = createSpeaker(synth, Utterance);
  speaker.onChange((s) => {
    const had = document.activeElement;
    const btns = Object.values(audioButtons);
    renderAudioState(s);
    // The focused button may just have been hidden/disabled: keep focus on the visible control.
    if (panel && !panel.hidden && (btns.includes(had) || had === document.body) && (had.hidden || had.disabled || had === document.body)) {
      btns.find((b) => !b.hidden && !b.disabled)?.focus();
    }
  });

  toggle = document.getElementById('prefs-toggle');
  panel = document.getElementById('prefs-panel');
  if (!toggle || !panel) return;
  buildPanel();
  toggle.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && (panel.contains(document.activeElement) || document.activeElement === toggle)) closePanel();
  });
  // Stop speech when the page is left (avoids speech continuing in the background).
  window.addEventListener('pagehide', () => speaker.stop());
  applyPrefs(prefs);
}
