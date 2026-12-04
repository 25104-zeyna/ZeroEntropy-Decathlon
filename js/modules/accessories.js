/**
 * Smart accessories — suggestions adapted to the product, each with its reason.
 * Never names a product, price or availability that the data does not contain.
 */
import { el, uniqueId } from '../core/dom.js';
import { basisBadge } from './basis.js';

const ICONS = {
  shoe: '👟', shirt: '👕', bag: '🎒', pack: '🎒', net: '🧺', helmet: '⛑️', light: '💡', tools: '🔧',
  pump: '🎈', bottle: '🧴', tubeless: '🛞', shield: '🛡️', pedal: '🚲', poles: '🥢', sole: '🧩',
};

/** Pure: keep accessories of the selected kind ('all' keeps everything). */
export function filterAccessories(list, kind) {
  return kind === 'all' ? list : list.filter((a) => a.kind === kind);
}

export default {
  id: 'accessories',
  slot: 'main',
  titleKey: 'acc.title',
  relevance: (dna) => ({
    score: 30,
    reason: dna.complexity >= 4
      ? 'Produit technique : les bons accessoires complètent l’équipement.'
      : 'Achat simple : quelques compléments utiles, sans surcharger la page.',
  }),
  canRender: (p) => Array.isArray(p.accessories) && p.accessories.length > 0,

  render(p, { t, loc }) {
    const kinds = [...new Set(p.accessories.map((a) => a.kind))];
    const grid = el('ul', { class: 'acc-grid' });
    const count = el('p', { class: 'acc-count', 'aria-live': 'polite' });

    const show = (kind) => {
      const list = filterAccessories(p.accessories, kind);
      count.textContent = t('acc.count', { n: list.length });
      grid.replaceChildren(...list.map((a) => {
        const whyId = uniqueId('acc-why');
        return el('li', { class: `acc-card acc-${a.kind}` },
          el('span', { class: 'acc-icon', 'aria-hidden': 'true' }, ICONS[a.icon] || '✚'),
          el('div', { class: 'acc-body' },
            basisBadge(a.kind, t),
            el('h3', { class: 'acc-name' }, loc(a.name)),
            a.ref ? el('p', { class: 'acc-ref' }, t('acc.ref', { ref: a.ref })) : null,
            el('details', { class: 'acc-why' },
              el('summary', { 'aria-describedby': whyId }, t('acc.why')),
              el('p', { id: whyId }, loc(a.why)))));
      }));
      filters.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    };

    const filters = el('div', { class: 'acc-filters', role: 'group', 'aria-label': t('acc.filter') },
      ...['all', ...kinds].map((k) => el('button', {
        type: 'button', class: 'acc-filter', 'data-kind': k, onclick: () => show(k),
      }, k === 'all' ? t('acc.all') : t(`basis.${k}`))));

    show('all');
    return el('div', { class: 'acc' },
      el('p', { class: 'hint' }, t('acc.intro')),
      kinds.length > 1 ? filters : null,
      count, grid);
  },
};
