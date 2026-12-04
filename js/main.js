/**
 * Caméléon — Startup and wiring.
 * data → store → router → engine → renderer
 */
import { initI18n, t, loc } from './core/i18n.js';
import { loadAll } from './core/data.js';
import { getState, setState } from './core/store.js';
import { startRouter, productHref } from './core/router.js';
import { buildBlueprint } from './core/engine.js';
import { renderPage } from './core/renderer.js';
import { el } from './core/dom.js';
import { MODULES, registry } from './modules/registry.js';
import { sourceBadge } from './modules/badges.js';
import { initCart, addToCart } from './core/cartView.js';
import { initCheckout } from './core/checkoutView.js';
import { initPrefs, stopAudio, getPrefs, updatePrefs, onPrefsChange } from './core/prefsView.js';
import { adaptProduct } from './core/adapt.js';
import { productSpeechText } from './core/speechText.js';

const $main = document.getElementById('main');
const $announcer = document.getElementById('announcer');
const $switcher = document.getElementById('product-switcher');

function announce(msg) {
  $announcer.textContent = '';
  // Clear then set, so a repeated message is announced again.
  // (setTimeout, not requestAnimationFrame: rAF is paused in background tabs.)
  setTimeout(() => { $announcer.textContent = msg; }, 60);
}

const ctx = { t, loc, announce, addToCart, glossary: null, prefs: { get: getPrefs, update: updatePrefs, onChange: onPrefsChange } };

/* Selected terrain tab (sent by the terrain module), so the audio follows it. */
let lastTerrain = null;
document.addEventListener('cameleon:terrain', (e) => { lastTerrain = e.detail; });

function speechTextNow() {
  const p = currentProduct();
  if (!p) return '';
  const terrainId = lastTerrain?.productId === p.id ? lastTerrain.terrainId : null;
  const view = adaptProduct(p, getPrefs().level, { t, loc, glossary: ctx.glossary, terrainId });
  return productSpeechText(p, { t, loc }, view?.speech || []);
}

function applyStaticTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
}

const validProducts = () => getState().products.filter((p) => p.ok).map((p) => p.product);
const currentProduct = () => validProducts().find((p) => p.id === getState().currentId) || null;

/* ---------- Header: product switcher ---------- */
function renderSwitcher(currentId) {
  $switcher.replaceChildren(el('ul', {},
    ...validProducts().map((p) => el('li', {},
      el('a', { href: productHref(p.id), 'aria-current': p.id === currentId ? 'page' : null }, loc(p.name))))));
}

/* ---------- Views ---------- */
function showProduct(id, { focus }) {
  const product = validProducts().find((p) => p.id === id);
  if (!product) return showNotFound(id);

  stopAudio(); // the text being read belongs to the previous page
  const blueprint = buildBlueprint(product, MODULES, getState().user);
  setState({ currentId: id, blueprint });
  renderPage($main, product, blueprint, registry, ctx);
  renderSwitcher(id);
  document.title = `${loc(product.name)} — Caméléon`;

  if (focus) {
    document.getElementById('product-title')?.focus();
    window.scrollTo(0, 0);
  }
  announce(t('page.loaded', { name: loc(product.name), n: blueprint.modules.length }));
}

function showNotFound(id) {
  document.documentElement.dataset.theme = 'simple';
  $main.dataset.layout = 'compact';
  // In the catalog but invalid / failed to load → say so, with the reasons.
  const failed = getState().products.find((p) => p.entry.id === id && !p.ok);
  $main.replaceChildren(el('div', { class: 'error-box', role: 'alert' },
    el('h1', {}, t(failed ? 'error.loadFailed' : 'error.notFound')),
    failed
      ? el('ul', {}, ...failed.errors.map((e) => el('li', {}, e)))
      : el('p', {}, t('error.notFoundText', { id })),
    el('p', {}, el('a', { href: '#/' }, t('error.backHome')))));
  renderSwitcher(null);
}

/** Data diagnostic view (kept from step 1), at #/status. */
function showStatus() {
  const { products, catalogReport } = getState();
  document.documentElement.dataset.theme = 'simple';
  $main.dataset.layout = 'compact';
  const okCount = products.filter((p) => p.ok).length;
  const list = el('ul', { class: 'status-list' }, ...products.map((p) => el('li', { class: 'card' },
    el('h2', {}, p.product ? loc(p.product.name) : p.entry.id),
    p.ok
      ? el('p', {}, el('span', { class: 'ok' }, '✓ ', t('status.ok')), ' · ',
          t('status.complexity', { n: p.product.dna.complexity }), ' · ', sourceBadge(p.product.source, t))
      : [el('p', { class: 'err' }, '✗ ', t('status.error')), el('ul', {}, ...p.errors.map((e) => el('li', {}, e)))],
    p.warnings.length
      ? [el('p', { class: 'warn' }, t('status.warnings')), el('ul', {}, ...p.warnings.map((w) => el('li', {}, w)))]
      : null)));
  $main.replaceChildren(el('section', { 'aria-labelledby': 'status-title' },
    el('h1', { id: 'status-title' }, t('status.title')),
    el('p', {}, t('status.loaded', { count: okCount })),
    ...catalogReport.errors.map((e) => el('p', { class: 'error-box', role: 'alert' }, e)),
    ...catalogReport.warnings.map((w) => el('p', { class: 'warn' }, w)),
    list));
  renderSwitcher(null);
  announce(t('status.loaded', { count: okCount }));
}

/* ---------- Start ---------- */
async function start() {
  await initI18n('fr');
  applyStaticTranslations();
  initCart(ctx);
  initCheckout(ctx);
  initPrefs({ t, announce, getSpeechText: speechTextNow });
  onPrefsChange((_, patch) => { if ('level' in patch) stopAudio(); }); // the text being read no longer matches
  ctx.glossary = await fetch('./data/glossary.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const { catalog, products } = await loadAll();
  setState({ products, catalogReport: catalog });
  $main.setAttribute('aria-busy', 'false');

  let first = true;
  startRouter((route) => {
    const focus = !first;
    first = false;
    if (route.type === 'product') return showProduct(route.id, { focus });
    if (route.type === 'status') return showStatus();
    const firstProduct = validProducts()[0];
    if (route.type === 'home' && firstProduct) return showProduct(firstProduct.id, { focus });
    if (!firstProduct) return showStatus();
    return showNotFound(location.hash);
  });

  window.__cameleon = { getState }; // debugging in the console only
}

start().catch((e) => {
  $main.replaceChildren(el('p', { class: 'error-box', role: 'alert' }, t('error.catalog'), ' ', e.message));
  $main.setAttribute('aria-busy', 'false');
});
