/**
 * Terrain experience — the product in its environments.
 * Tabs (keyboard: arrows, Home, End) switch the scene, the text and the
 * product features that matter there. Features come from the product data.
 */
import { el, uniqueId } from '../core/dom.js';
import { terrainScene, SCENE_PHOTOS, SCENE_PHOTO_POSITION } from './terrainScenes.js';

/** Pure: next tab index for a key, or null if the key is not handled. */
export function nextTab(i, n, key) {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % n;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (i - 1 + n) % n;
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return null;
}

export default {
  id: 'terrain',
  slot: 'main',
  titleKey: 'terrain.title',
  relevance: (dna) => ({
    score: 55,
    reason: `Usages du produit (${(dna.usage || []).join(', ') || 'variés'}) : on le montre dans ses terrains.`,
  }),
  canRender: (p) => Array.isArray(p.terrains) && p.terrains.length > 0,

  render(p, { t, loc }) {
    const base = uniqueId('terrain');
    const stage = el('div', { class: 'terrain-stage' });
    const panel = el('div', { class: 'terrain-panel', role: 'tabpanel', id: `${base}-panel`, tabindex: '0' });
    const tabs = p.terrains.map((tr, i) => el('button', {
      type: 'button', role: 'tab', id: `${base}-tab-${i}`, class: 'terrain-tab',
      'aria-controls': `${base}-panel`, 'data-scene': tr.scene,
      onclick: () => select(i, false),
      onkeydown: (e) => {
        const j = nextTab(i, tabs.length, e.key);
        if (j !== null) { e.preventDefault(); select(j, true); }
      },
    }, loc(tr.label)));

    function select(i, focus) {
      const tr = p.terrains[i];
      tabs.forEach((b, j) => {
        b.setAttribute('aria-selected', String(j === i));
        b.tabIndex = j === i ? 0 : -1;
      });
      if (focus) tabs[i].focus();
      panel.setAttribute('aria-labelledby', tabs[i].id);
      globalThis.document?.dispatchEvent(new CustomEvent('cameleon:terrain', { detail: { productId: p.id, terrainId: tr.id } }));
      const photo = SCENE_PHOTOS[tr.scene];
      stage.replaceChildren(photo
        ? el('img', {
            class: 'terrain-photo', src: photo, decoding: 'async',
            style: SCENE_PHOTO_POSITION[tr.scene] ? `object-position:${SCENE_PHOTO_POSITION[tr.scene]}` : null,
            alt: t('terrain.photoAlt', { name: loc(p.name), terrain: loc(tr.label) }),
          })
        : terrainScene(tr.scene),
        el('p', { class: 'terrain-caption' }, loc(tr.label)));
      panel.replaceChildren(
        el('p', { class: 'terrain-text' }, loc(tr.text)),
        el('h3', { class: 'terrain-feat-title' }, t('terrain.features')),
        el('ul', { class: 'terrain-features' }, ...(tr.features || []).map((f) => el('li', {}, loc(f)))));
    }

    select(0, false);
    return el('div', { class: 'terrain' },
      el('div', { class: 'terrain-tabs', role: 'tablist', 'aria-label': t('terrain.tabs') }, ...tabs),
      el('div', { class: 'terrain-view' }, stage, panel));
  },
};
