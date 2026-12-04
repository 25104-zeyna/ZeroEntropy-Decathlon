// Level 3 — preferences, speech, speech text. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  PREFS_KEY, DEFAULTS, TEXT_SIZES, sanitizePrefs, loadPrefs, savePrefs, resetA11y, prefsToAttributes,
} from '../js/core/prefs.js';
import { createSpeaker, chunkText, pickFrenchVoice } from '../js/core/speech.js';
import { productSpeechText } from '../js/core/speechText.js';

const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
};
const json = async (f) => JSON.parse(await readFile(new URL(`../${f}`, import.meta.url), 'utf8'));

/* ---------- Preferences ---------- */
test('prefs: invalid or missing stored values fall back to safe defaults', () => {
  for (const raw of [null, 42, 'x', [], { textSize: 'huge', contrast: 'yes', reading: 1, level: 'guru' }]) {
    assert.deepEqual(sanitizePrefs(raw), { ...DEFAULTS });
  }
  assert.deepEqual(loadPrefs(memStorage({ [PREFS_KEY]: '{not json' })), { ...DEFAULTS });
  assert.deepEqual(loadPrefs(memStorage()), { ...DEFAULTS });
  assert.deepEqual(loadPrefs(undefined), { ...DEFAULTS });
});

test('prefs: valid values persist and are restored (reload)', () => {
  const s = memStorage();
  const p = { textSize: 'xlarge', contrast: true, reading: true, level: 'expert' };
  savePrefs(p, s);
  assert.deepEqual(loadPrefs(s), p);
});

test('prefs: storage that throws does not crash', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  assert.doesNotThrow(() => savePrefs(DEFAULTS, bad));
  assert.deepEqual(loadPrefs(bad), { ...DEFAULTS });
});

test('prefs: audio state is never stored', () => {
  const s = memStorage();
  savePrefs({ ...DEFAULTS, audio: 'playing' }, s);
  assert.equal('audio' in JSON.parse(s.getItem(PREFS_KEY)), false);
});

test('prefs: reset restores accessibility defaults and keeps the knowledge profile', () => {
  const r = resetA11y({ textSize: 'large', contrast: true, reading: true, level: 'expert' });
  assert.deepEqual(r, { ...DEFAULTS, level: 'expert' });
});

test('prefs: settings are independent (one does not change another)', () => {
  const base = { ...DEFAULTS, level: 'expert' };
  const a = prefsToAttributes({ ...base, contrast: true });
  assert.equal(a.contrast, 'high'); assert.equal(a.reading, null); assert.equal(a.text, 'normal');
  const b = prefsToAttributes({ ...base, textSize: 'xlarge' });
  assert.equal(b.contrast, null); assert.equal(b.textScale, '1.4');
});

test('prefs: 4 text sizes, increasing, and simplified reading reduces motion', () => {
  assert.deepEqual(Object.keys(TEXT_SIZES), ['small', 'normal', 'large', 'xlarge']);
  const v = Object.values(TEXT_SIZES);
  assert.ok(v.every((x, i) => i === 0 || x > v[i - 1]));
  assert.equal(prefsToAttributes({ reading: true }).motion, 'reduced');
  assert.equal(prefsToAttributes({ reading: false }).motion, null);
});

/* ---------- Speech ---------- */
function fakeSynth(voices = []) {
  const log = [];
  return {
    log, queue: [],
    getVoices: () => voices,
    speak(u) { this.queue.push(u); log.push(['speak', u.text]); },
    cancel() { const q = this.queue; this.queue = []; log.push(['cancel']); q.forEach((u) => u.onerror?.({ error: 'canceled' })); },
    pause() { log.push(['pause']); },
    resume() { log.push(['resume']); },
    finish() { const q = this.queue; this.queue = []; q.forEach((u) => u.onend?.()); },
  };
}
class FakeUtterance { constructor(text) { this.text = text; } }

test('speech: unsupported browser → no crash, play returns false, state stays idle', () => {
  const s = createSpeaker(undefined, undefined);
  assert.equal(s.supported, false);
  assert.equal(s.play('Bonjour.'), false);
  assert.doesNotThrow(() => { s.pause(); s.resume(); s.stop(); });
  assert.equal(s.state, 'idle');
});

test('speech: play → pause → resume → stop state machine', () => {
  const synth = fakeSynth();
  const s = createSpeaker(synth, FakeUtterance);
  const states = [];
  s.onChange((x) => states.push(x));
  assert.equal(s.play('Une phrase. Une autre.'), true);
  s.pause(); s.resume(); s.stop();
  assert.deepEqual(states, ['playing', 'paused', 'playing', 'idle']);
  s.resume(); // ignored when idle
  assert.equal(s.state, 'idle');
});

test('speech: never more than one session — play cancels the previous one', () => {
  const synth = fakeSynth();
  const s = createSpeaker(synth, FakeUtterance);
  s.play('Premier texte.');
  s.play('Second texte.');
  assert.deepEqual(synth.queue.map((u) => u.text), ['Second texte.']);
  assert.equal(s.state, 'playing'); // the cancelled session did not reset the state
  synth.finish();
  assert.equal(s.state, 'idle');
});

test('speech: empty text does not start', () => {
  const s = createSpeaker(fakeSynth(), FakeUtterance);
  assert.equal(s.play('   '), false);
  assert.equal(s.state, 'idle');
});

test('speech: French voice chosen when available, lang fr-FR otherwise', () => {
  const fr = { lang: 'fr-FR', name: 'Julie', localService: true };
  assert.equal(pickFrenchVoice([{ lang: 'en-US' }, { lang: 'fr-CA' }, fr]), fr);
  assert.equal(pickFrenchVoice([{ lang: 'en-US' }]), null);
  const synth = fakeSynth([{ lang: 'en-GB' }]);
  createSpeaker(synth, FakeUtterance).play('Bonjour.');
  assert.equal(synth.queue[0].lang, 'fr-FR');
});

test('speech: long text is split into whole sentences', () => {
  const text = Array.from({ length: 12 }, (_, i) => `Phrase numéro ${i} assez longue pour remplir.`).join(' ');
  const chunks = chunkText(text, 120);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(' '), text);
  assert.ok(chunks.every((c) => /[.]$/.test(c)));
});

/* ---------- Speech text: real product data only ---------- */
const t = (k, v = {}) => `${k}${Object.values(v).length ? ':' + Object.values(v).join(',') : ''}`;
const loc = (x) => (typeof x === 'string' ? x : x?.fr ?? '');

test('speech text: reads the actual name, description and benefits of each product', async () => {
  for (const f of ['chaussettes-rs100', 'velo-gravel', 'terraflux-2046']) {
    const p = await json(`data/products/${f}.json`);
    const txt = productSpeechText(p, { t, loc });
    assert.ok(txt.startsWith(loc(p.name)));
    assert.ok(txt.includes(loc(p.description)));
    for (const b of p.benefits) assert.ok(txt.includes(loc(b.value).replace(/\.$/, '')), loc(b.label));
    assert.equal(txt.includes('speech.illustrative'), p.source === 'illustrative');
  }
});

test('speech text: no product → empty string; missing fields → no crash', () => {
  assert.equal(productSpeechText(null, { t, loc }), '');
  assert.equal(productSpeechText({ name: { fr: 'X' } }, { t, loc }), 'X.');
});

/* ---------- Translations ---------- */
test('i18n: every Level 3 label exists in French', async () => {
  const fr = await json('i18n/fr.json');
  const src = await readFile(new URL('../js/core/prefsView.js', import.meta.url), 'utf8');
  const keys = new Set([...src.matchAll(/'(prefs\.[\w.]+)'/g)].map((m) => m[1]));
  for (const k of Object.keys(TEXT_SIZES)) keys.add(`prefs.text.${k}`);
  for (const s of ['idle', 'playing', 'paused']) keys.add(`prefs.audio.state.${s}`);
  for (const k of ['prefs.toggle', 'speech.illustrative', 'speech.price']) keys.add(k);
  for (const k of keys) assert.ok(typeof fr[k] === 'string' && fr[k].length, k);
});
