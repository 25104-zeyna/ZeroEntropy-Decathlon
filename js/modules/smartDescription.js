/**
 * "L'essentiel pour vous" — the same product explained for a beginner or an expert.
 * Content comes from js/core/adapt.js (local rules over the product data, not AI).
 * Switching profile re-renders ONLY this section: colour, size, cart, scroll
 * and the selected terrain tab are untouched.
 */
import { el, uniqueId } from '../core/dom.js';
import { adaptProduct } from '../core/adapt.js';

export const TERRAIN_EVENT = 'cameleon:terrain';
/** Glossary terms visible at once; the rest stay one click away (no overload). */
export const TERMS_SHOWN = 5;
const termList = (terms) => el('dl', { class: 'smart-terms' }, ...terms.flatMap((x) => [el('dt', {}, x.term), el('dd', {}, x.def)]));

function levelSwitch(name, level, t, onPick) {
  return el('fieldset', { class: 'smart-levels' },
    el('legend', { class: 'smart-levels-legend' }, t('profile.legend')),
    el('div', { class: 'prefs-seg' }, ...['beginner', 'expert'].map((lv) => {
      const id = `${name}-${lv}`;
      return el('span', { class: 'prefs-seg-item' },
        el('input', { type: 'radio', name, id, value: lv, checked: lv === level, onchange: () => onPick(lv) }),
        el('label', { for: id }, t(`profile.${lv}`)));
    })));
}

function body(v, t) {
  const out = [];
  if (v.basis === 'fictional') out.push(el('p', { class: 'smart-fiction' }, t('adapt.fictional')));
  if (v.lead) out.push(el('p', { class: 'smart-lead' }, v.lead));

  if (v.level === 'beginner') {
    if (v.points.length) {
      out.push(el('h3', {}, t('adapt.b.points')),
        el('ul', { class: 'smart-points' }, ...v.points.map((p) => el('li', {}, el('strong', {}, p.label), el('span', {}, p.value)))));
    }
    if (v.usage.length || v.terrainLabels.length) {
      out.push(el('h3', {}, t('adapt.b.where')),
        el('p', {}, [v.usage.length ? t('adapt.b.usage', { list: v.usage.join(', ') }) : null,
          v.terrainLabels.length ? t('adapt.b.terrains', { list: v.terrainLabels.join(', ') }) : null].filter(Boolean).join(' ')));
    }
    if (v.hints.length) out.push(el('ul', { class: 'smart-hints' }, ...v.hints.map((h) => el('li', {}, h))));
  } else {
    if (v.points.length) {
      out.push(el('h3', {}, t('adapt.e.points')),
        el('dl', { class: 'spec-list' }, ...v.points.flatMap((p) => [el('dt', {}, p.label), el('dd', {}, p.value)])));
    }
    if (v.usage.length) out.push(el('p', { class: 'smart-usage' }, t('adapt.e.usage', { list: v.usage.join(' · ') })));
    v.groups.forEach((g, i) => out.push(el('details', { class: 'smart-group', open: i < 2 },
      el('summary', {}, g.title),
      el('dl', { class: 'spec-list' }, ...g.items.flatMap((it) => [el('dt', {}, it.label), el('dd', {}, it.value)])))));
  }

  if (v.terrain) {
    out.push(el('div', { class: 'smart-terrain' },
      el('h3', {}, t('adapt.terrain', { label: v.terrain.label })),
      v.level === 'beginner'
        ? el('p', {}, v.terrain.text)
        : el('ul', {}, ...v.terrain.features.map((f) => el('li', {}, f)))));
  }

  const terms = v.level === 'beginner'
    ? [...v.terms, ...(v.terrain?.terms || []).filter((x) => !v.terms.some((y) => y.id === x.id))]
    : [];
  if (terms.length) {
    out.push(el('h3', {}, t('adapt.b.terms')),
      el('p', { class: 'smart-note' }, t('adapt.b.termsNote')),
      termList(terms.slice(0, TERMS_SHOWN)),
      terms.length > TERMS_SHOWN
        ? el('details', { class: 'smart-more' },
            el('summary', {}, t('adapt.b.moreTerms', { n: terms.length - TERMS_SHOWN })),
            termList(terms.slice(TERMS_SHOWN)))
        : null);
  }
  if (v.missing.length) out.push(el('p', { class: 'smart-note' }, t('adapt.missing', { list: v.missing.map((m) => t(`adapt.missing.${m}`)).join(', ') })));
  return out;
}

export default {
  id: 'smartDescription',
  slot: 'main',
  titleKey: 'adapt.title',
  relevance: () => ({ score: 95, reason: 'Le même produit expliqué selon votre niveau : débutant ou expert.' }),
  canRender: (p) => Boolean(p.description || (Array.isArray(p.benefits) && p.benefits.length)),

  render(p, ctx) {
    const { t, loc, glossary, prefs, announce } = ctx;
    const name = uniqueId('level');
    let level = prefs?.get().level || 'beginner';
    let terrainId = p.terrains?.[0]?.id || null;

    const content = el('div', { class: 'smart-body' });
    const draw = () => {
      content.dataset.level = level;
      content.replaceChildren(...body(adaptProduct(p, level, { t, loc, glossary, terrainId }), t));
    };
    const root = el('div', { class: 'smart' },
      el('div', { class: 'smart-top' },
        el('p', { class: 'smart-intro' }, t('adapt.intro')),
        levelSwitch(name, level, t, (lv) => {
          prefs?.update({ level: lv });
          announce?.(t('profile.changed', { level: t(`profile.${lv}`) }));
        }),
        el('p', { class: 'smart-origin' }, t('adapt.origin'))),
      content);
    draw();

    // Keep in sync with the preferences panel and the terrain tabs; detach when this page is gone.
    // "Gone" = was on the page and has been removed. While the page is still being built
    // (not yet attached, e.g. the terrain module announcing its first tab), keep listening.
    let mounted = false;
    const gone = () => {
      if (root.isConnected) { mounted = true; return false; }
      return mounted;
    };
    setTimeout(() => { if (root.isConnected) mounted = true; }, 0); // the renderer attaches the page in this same task
    const offPrefs = prefs?.onChange((next) => {
      if (gone()) { cleanup(); return; }
      if (next.level === level) return;
      level = next.level;
      root.querySelectorAll(`input[name="${name}"]`).forEach((r) => { r.checked = r.value === level; });
      draw();
    });
    const onTerrain = (e) => {
      if (gone()) { cleanup(); return; }
      if (e.detail?.productId !== p.id || e.detail.terrainId === terrainId) return;
      terrainId = e.detail.terrainId;
      draw();
    };
    function cleanup() { offPrefs?.(); globalThis.document?.removeEventListener(TERRAIN_EVENT, onTerrain); }
    globalThis.document?.addEventListener(TERRAIN_EVENT, onTerrain);
    return root;
  },
};
