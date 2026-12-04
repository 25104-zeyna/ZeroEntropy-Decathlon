// Browser smoke test (real Edge/Chrome, headless) — no dependency.
// 1) python -m http.server 8765      2) node tests/browser-smoke.mjs
// Optional: BROWSER="C:\path\to\chrome.exe" APP_URL=http://localhost:8765/
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BROWSER = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.APP_URL || 'http://localhost:8765/';
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Wait until CSS transitions triggered by the last change have finished (bounded: max `ms`).
// Two animation frames first, so a transition that starts late has started before we wait on it.
const settleAnimations = (ms = 3000) => evaluate(`new Promise((done) => {
  const stop = setTimeout(() => done(false), ${ms});
  requestAnimationFrame(() => requestAnimationFrame(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))).then(() => { clearTimeout(stop); done(true); })));
})`);

const proc = spawn(BROWSER, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cam-'))}`,
  '--window-size=1366,900', 'about:blank',
], { stdio: 'ignore' });

let ws; let id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval error');
  return r.result.value;
};
const waitFor = async (expr, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(100); }
  throw new Error('timeout: ' + expr);
};

let passed = 0; let failed = 0;
const check = (name, cond, info = '') => {
  if (cond) { passed++; console.log('✔', name); } else { failed++; console.log('✖', name, info); }
};
// type into an input like a user (fires the input event)
const type = (sel, v) => evaluate(`(() => { const i = document.querySelector(${JSON.stringify(sel)});
  i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

try {
  let targets;
  for (let k = 0; k < 50; k++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(150); }
  }
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m.result || {}); pending.delete(m.id); }
  });
  await send('Runtime.enable');
  const errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  });

  /* ---------- Socks ---------- */
  await send('Page.navigate', { url: URL_ + '#/p/chaussettes-rs100' });
  await waitFor(`document.querySelector('#product-title')?.textContent.includes('Chaussettes')`);
  check('socks: theme simple / layout compact',
    await evaluate(`document.documentElement.dataset.theme === 'simple' && main.dataset.layout === 'compact'`));
  check('socks: modules = pack, size, materials, terrain, second life, accessories',
    await evaluate(`[...document.querySelectorAll('section.module')].map(s => s.id).join()`) === 'sec-smartDescription,sec-packPicker,sec-sizeGuide,sec-materials,sec-terrain,sec-secondLife,sec-accessories,sec-reviews');
  check('socks: no section menu', await evaluate(`!document.querySelector('.section-nav')`));
  check('socks: official badge visible', await evaluate(`!!document.querySelector('.badge-official')`));
  check('socks: official photo shown', await evaluate(`document.querySelector('.hero-img').src.includes('mediadecathlon.com/p3061753')`));
  await evaluate(`document.querySelector('.swatch[data-color="noir fumé"]').click()`);
  check('socks: colour swatch switches photos', await evaluate(`document.querySelector('.hero-img').src.includes('p3061813')`));

  const packOut = await evaluate(`document.querySelector('.pack-out').textContent`);
  check('pack: lot de 3 at official price per pair', packOut.includes('3 paire') && packOut.includes('1,33'), packOut);

  await type('.module-sizeGuide input', '40');
  check('size: 40 → 39/42', (await evaluate(`document.querySelector('.module-sizeGuide .result').textContent`)).includes('39/42'));
  await type('.module-sizeGuide input', '52');
  check('size: 52 → out-of-range message', (await evaluate(`document.querySelector('.module-sizeGuide .result').textContent`)).includes('Aucune'));

  /* ---------- Cart: the existing "Ajouter au panier" button ---------- */
  await evaluate(`localStorage.clear()`);
  const addBtn = `[...document.querySelectorAll('.hero .btn-primary')].find(b => b.textContent.includes('Ajouter au panier'))`;
  await evaluate(`${addBtn}.click()`);
  check('cart: no size chosen → visible error, drawer stays closed',
    await evaluate(`document.querySelector('.hero .field-error').textContent.length > 0 && document.getElementById('cart-drawer').hidden`));
  await evaluate(`const s = document.querySelector('.hero-size select'); s.value = '39/42'; s.dispatchEvent(new Event('change'))`);
  await evaluate(`${addBtn}.click()`);
  check('cart: click opens the drawer', await evaluate(`!document.getElementById('cart-drawer').hidden`));
  const line = await evaluate(`document.querySelector('.cart-line')?.textContent || ''`);
  check('cart: line shows name, size, colour, price', line.includes('RS 100') && line.includes('39/42') && line.includes('noir fumé') && line.includes('3,99'), line);
  check('cart: line shows the official image', await evaluate(`document.querySelector('.cart-line img').src.includes('p3061813')`));
  check('cart: header counter = 1', await evaluate(`document.getElementById('cart-count').textContent === '1'`));
  await evaluate(`document.querySelectorAll('.cart-line .qty-btn')[1].click()`); // order: −, +, Supprimer
  check('cart: + → qty 2, counter 2, total 7,98',
    await evaluate(`document.querySelector('.qty-val').textContent === '2' && document.getElementById('cart-count').textContent === '2' && document.querySelector('.cart-total').textContent.includes('7,98')`));
  await evaluate(`document.querySelector('.cart-line .qty-btn').click()`);
  check('cart: − → qty 1', await evaluate(`document.querySelector('.qty-val').textContent === '1'`));
  check('cart: saved in localStorage', await evaluate(`JSON.parse(localStorage.getItem('cameleon.cart.v1'))[0].qty === 1`));
  await send('Page.reload'); await waitFor(`!!document.querySelector('#product-title')`);
  check('cart: survives a reload', await evaluate(`document.getElementById('cart-count').textContent === '1'`));
  await evaluate(`document.getElementById('cart-toggle').click()`);
  await evaluate(`document.querySelector('.cart-remove').click()`);
  check('cart: remove empties the cart and hides the counter',
    await evaluate(`!!document.querySelector('.cart-empty') && document.getElementById('cart-count').hidden`));
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  check('cart: Escape closes the drawer', await evaluate(`document.getElementById('cart-drawer').hidden`));

  /* ---------- Switch to bike via the header switcher (like a user) ---------- */
  await evaluate(`document.querySelector('.product-switcher a[href="#/p/velo-gravel"]').click()`);
  await waitFor(`document.querySelector('#product-title')?.textContent.includes('Vélo')`);
  check('bike: theme technical / layout layered',
    await evaluate(`document.documentElement.dataset.theme === 'technical' && main.dataset.layout === 'layered'`));
  check('bike: modules = geometry, specs, terrain, second life, accessories',
    await evaluate(`[...document.querySelectorAll('section.module')].map(s => s.id).join()`) === 'sec-smartDescription,sec-geometryFit,sec-specSheet,sec-terrain,sec-secondLife,sec-accessories,sec-reviews');
  check('bike: section menu present', await evaluate(`document.querySelectorAll('.section-nav a').length === 7`));
  check('bike: socks modules are gone', await evaluate(`!document.querySelector('.module-packPicker, .module-sizeGuide')`));
  check('switch: focus moved to product title', await evaluate(`document.activeElement?.id === 'product-title'`));
  check('switch: aria-current on the bike link',
    await evaluate(`document.querySelector('[aria-current="page"]').getAttribute('href') === '#/p/velo-gravel'`));
  await sleep(150);
  check('switch: change announced to screen readers',
    (await evaluate(`document.getElementById('announcer').textContent`)).includes('Vélo'));

  await type('.module-geometryFit input', '177');
  check('geometry: 177 cm → M', (await evaluate(`document.querySelector('.module-geometryFit .result').textContent`)).includes('M'));
  check('geometry: matching row highlighted', await evaluate(`document.querySelectorAll('tr.is-match').length === 1`));
  await type('.module-geometryFit input', '173');
  check('geometry: 173 cm → between S and M',
    (await evaluate(`document.querySelector('.module-geometryFit .result').textContent`)).includes('entre deux tailles'));

  await evaluate(`document.querySelector('.section-nav a[href="#sec-specSheet"]').click()`);
  check('section menu: focus moves to section, route kept',
    await evaluate(`document.activeElement.id === 'sec-specSheet' && location.hash === '#/p/velo-gravel'`));

  /* ---------- Skip link must not break routing ---------- */
  await evaluate(`location.hash = '#main'`); await sleep(200);
  check('skip link #main keeps the bike page', await evaluate(`!!document.querySelector('.module-geometryFit')`));
  await send('Page.reload');
  await waitFor(`!!document.querySelector('#product-title')`);
  check('refresh after the skip link loads the app (not stuck on loading)',
    await evaluate(`location.hash === '#main' && !!document.querySelector('.module-smartDescription') && !document.getElementById('main').textContent.includes('Chargement des produits')`));
  await evaluate(`location.hash = '#/p/velo-gravel'`);
  await waitFor(`!!document.querySelector('.module-geometryFit')`);
  check('navigation after the refresh still works', await evaluate(`document.querySelector('[aria-current="page"]').getAttribute('href') === '#/p/velo-gravel'`));

  /* ---------- Level 3: "Personnalisez votre expérience" panel ---------- */
  const html = (attr) => `document.documentElement.dataset.${attr}`;
  await evaluate(`document.getElementById('prefs-toggle').click()`);
  check('prefs: panel opens, aria-expanded=true, focus inside',
    await evaluate(`!document.getElementById('prefs-panel').hidden && document.getElementById('prefs-toggle').getAttribute('aria-expanded') === 'true' && document.getElementById('prefs-panel').contains(document.activeElement)`));
  check('prefs: French title', (await evaluate(`document.querySelector('#prefs-panel h2').textContent`)) === 'Personnalisez votre expérience');
  await evaluate(`document.getElementById('pref-text-xlarge').click()`);
  check('prefs: Très grand → --text-scale 1.4',
    await evaluate(`getComputedStyle(document.documentElement).getPropertyValue('--text-scale').trim() === '1.4' && ${html('text')} === 'xlarge'`));
  await evaluate(`document.getElementById('pref-contrast').click()`);
  check('prefs: contrast transition settled within 3 s', await settleAnimations(3000));
  check('prefs: contrast → black background, white text',
    await evaluate(`${html('contrast')} === 'high' && getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)' && getComputedStyle(document.body).color === 'rgb(255, 255, 255)'`));
  await evaluate(`document.getElementById('pref-reading').click()`);
  check('prefs: simplified reading → one column, motion reduced',
    await evaluate(`${html('reading')} === 'on' && ${html('motion')} === 'reduced' && getComputedStyle(main).display === 'block'`));
  check('prefs: simplified reading keeps every section',
    await evaluate(`document.querySelectorAll('section.module').length === 7 && !!document.querySelector('.hero .btn-primary')`));
  await send('Page.reload'); await waitFor(`!!document.querySelector('#product-title')`);
  check('prefs: restored after reload',
    await evaluate(`${html('text')} === 'xlarge' && ${html('contrast')} === 'high' && ${html('reading')} === 'on'`));
  await evaluate(`document.getElementById('prefs-toggle').click()`);
  check('prefs: controls reflect stored state',
    await evaluate(`document.getElementById('pref-text-xlarge').checked && document.getElementById('pref-contrast').checked && document.getElementById('pref-reading').checked`));
  const hasSpeech = await evaluate(`'speechSynthesis' in window`);
  check('audio: controls or fallback message shown',
    await evaluate(hasSpeech ? `[...document.querySelectorAll('.prefs-audio-btn')].some(b => !b.hidden && b.textContent === 'Écouter')`
      : `!!document.querySelector('.prefs-audio-unsupported')`));
  check('audio: never starts by itself', await evaluate(`!window.speechSynthesis?.speaking`));
  await evaluate(`document.querySelector('.prefs-reset').click()`);
  check('prefs: reset → defaults',
    await evaluate(`${html('text')} === 'normal' && !${html('contrast')} && !${html('reading')}`));
  await evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  check('prefs: Escape closes and returns focus to the button',
    await evaluate(`document.getElementById('prefs-panel').hidden && document.activeElement.id === 'prefs-toggle'`));

  /* ---------- Level 4: Beginner / Expert ---------- */
  await send('Page.navigate', { url: URL_ + '#/p/chaussettes-rs100' }); await sleep(200);
  await send('Page.reload'); await waitFor(`!!document.querySelector('.smart-body')`);
  check('profile: default is beginner, glossary shown', await evaluate(`document.querySelector('.smart-body').dataset.level === 'beginner' && !!document.querySelector('.smart-terms')`));
  await evaluate(`document.querySelector('.swatch[data-color="noir fumé"]').click()`);
  await evaluate(`const s = document.querySelector('.hero-size select'); s.value = '43/46'; s.dispatchEvent(new Event('change'))`);
  await evaluate(`document.querySelectorAll('.terrain-tab')[2].click()`);
  await evaluate(`window.scrollTo(0, 600)`); await sleep(50);
  const y0 = await evaluate(`scrollY`);
  const before = await evaluate(`document.querySelector('.smart-body').textContent`);
  await evaluate(`document.querySelector('.smart input[value="expert"]').click()`);
  check('profile: expert → different content, composition shown',
    await evaluate(`document.querySelector('.smart-body').dataset.level === 'expert' && document.querySelector('.smart-body').textContent !== ${JSON.stringify(before)} && document.querySelector('.smart-body').textContent.includes('79 %')`));
  check('profile: colour, size, terrain tab and scroll are kept',
    await evaluate(`document.querySelector('.hero-img').src.includes('p3061813') && document.querySelector('.hero-size select').value === '43/46' && document.querySelectorAll('.terrain-tab')[2].getAttribute('aria-selected') === 'true' && Math.abs(scrollY - ${y0}) < 2`));
  check('profile: selected terrain reflected in the adapted content',
    (await evaluate(`document.querySelector('.smart-terrain h3').textContent`)).includes(await evaluate(`document.querySelectorAll('.terrain-tab')[2].textContent`)));
  check('profile: panel selector synced', await evaluate(`document.getElementById('pref-level-expert').checked`));
  await evaluate(`document.getElementById('pref-level-beginner').click()`);
  check('profile: panel → section synced', await evaluate(`document.querySelector('.smart-body').dataset.level === 'beginner' && document.querySelector('.smart input[value="beginner"]').checked`));
  check('profile: saved', await evaluate(`JSON.parse(localStorage.getItem('cameleon.prefs.v1')).level === 'beginner'`));
  check('reviews: real rating + honest empty state, no review text invented',
    await evaluate(`document.querySelector('.reviews-aggregate').textContent.includes('4,76') && !!document.querySelector('.reviews-empty') && !document.querySelector('.review')`));
  await send('Page.navigate', { url: URL_ + '#/p/terraflux-2046' }); await sleep(300);
  check('reviews: fictional product has no reviews section', await evaluate(`!document.querySelector('.module-reviews')`));
  check('adapted section labels the fiction', await evaluate(`!!document.querySelector('.smart-fiction')`));

  /* ---------- Mobile: no horizontal overflow ---------- */
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 800, deviceScaleFactor: 1, mobile: true });
  for (const id of ['chaussettes-rs100', 'velo-gravel']) {
    await send('Page.navigate', { url: URL_ + '#/p/' + id }); await sleep(200);
    await send('Page.reload'); await waitFor(`!!document.querySelector('#product-title')`);
    const sw = await evaluate(`document.documentElement.scrollWidth`);
    check(`mobile 375px: ${id} has no horizontal overflow`, sw <= 375, `scrollWidth=${sw}`);
  }
  // Largest text + contrast + simplified reading on mobile: still no overflow
  await evaluate(`localStorage.setItem('cameleon.prefs.v1', JSON.stringify({ textSize: 'xlarge', contrast: true, reading: true }))`);
  for (const id of ['chaussettes-rs100', 'velo-gravel', 'terraflux-2046']) {
    await send('Page.navigate', { url: URL_ + '#/p/' + id }); await sleep(200);
    await send('Page.reload'); await waitFor(`!!document.querySelector('#product-title')`);
    const sw = await evaluate(`document.documentElement.scrollWidth`);
    check(`mobile 375px, Très grand + contraste + lecture: ${id} no overflow`, sw <= 375, `scrollWidth=${sw}`);
  }
  await evaluate(`localStorage.removeItem('cameleon.prefs.v1')`);

  /* ---------- Unknown product ---------- */
  await send('Page.navigate', { url: URL_ + '#/p/inexistant' }); await sleep(200);
  await send('Page.reload'); await waitFor(`!!document.querySelector('.error-box')`);
  check('unknown product → clear message', (await evaluate(`document.querySelector('.error-box h1').textContent`)).includes('introuvable'));

  check('no JavaScript errors', errors.length === 0, errors.join(' | '));
} catch (e) {
  failed++; console.log('✖ smoke test crashed:', e.message);
} finally {
  console.log(`\n${passed} passed, ${failed} failed`);
  ws?.close(); proc.kill();
  process.exit(failed ? 1 : 0);
}
