/**
 * Caméléon — Audio description (Web Speech API, SpeechSynthesis).
 * One session at a time: play() always cancels what was playing.
 * States: 'idle' | 'playing' | 'paused'. Never starts by itself.
 * The text is split into sentences because some browsers stop long
 * utterances after ~15 s.
 */

/** Pure: split a text into chunks of whole sentences, each ≤ max chars when possible. */
export function chunkText(text, max = 220) {
  const sentences = String(text || '').replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*\s*/g) || [];
  const out = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > max) { out.push(cur.trim()); cur = ''; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Pure: best French voice, or null (the browser then uses lang="fr-FR"). */
export function pickFrenchVoice(voices = []) {
  const fr = voices.filter((v) => /^fr([-_]|$)/i.test(v.lang || ''));
  return fr.find((v) => /fr[-_]FR/i.test(v.lang) && v.localService) || fr.find((v) => /fr[-_]FR/i.test(v.lang)) || fr[0] || null;
}

export function createSpeaker(synth = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  const supported = Boolean(synth && typeof synth.speak === 'function' && typeof Utterance === 'function');
  const listeners = new Set();
  let state = 'idle';
  let session = 0; // increases on every play/stop: callbacks from an old session are ignored

  const setState = (s) => {
    if (s === state) return;
    state = s;
    listeners.forEach((fn) => fn(s));
  };

  function play(text) {
    if (!supported) return false;
    const chunks = chunkText(text);
    if (!chunks.length) return false;
    const id = ++session;
    synth.cancel();
    const voice = pickFrenchVoice(synth.getVoices?.() || []);
    chunks.forEach((c, i) => {
      const u = new Utterance(c);
      u.lang = voice?.lang || 'fr-FR';
      if (voice) u.voice = voice;
      if (i === chunks.length - 1) u.onend = () => { if (id === session) setState('idle'); };
      u.onerror = (e) => { if (id === session && e?.error !== 'interrupted' && e?.error !== 'canceled') setState('idle'); };
      synth.speak(u);
    });
    setState('playing');
    return true;
  }

  function pause() {
    if (state !== 'playing') return;
    synth.pause();
    setState('paused');
  }

  function resume() {
    if (state !== 'paused') return;
    synth.resume();
    setState('playing');
  }

  function stop() {
    session++;
    if (supported) synth.cancel();
    setState('idle');
  }

  return {
    supported,
    get state() { return state; },
    play, pause, resume, stop,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
