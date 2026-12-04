/** Materials & comfort — for simple products, comfort comes from the fabric. */
import { el } from '../core/dom.js';

export default {
  id: 'materials',
  slot: 'main',
  titleKey: 'materials.title',
  relevance: (dna) => (dna.complexity <= 3
    ? { score: 60, reason: 'Produit simple : le confort et la durabilité dépendent surtout de la matière.' }
    : null),
  canRender: (p) => Array.isArray(p.materials) && p.materials.length > 0,

  render(p, { loc }) {
    return el('ul', { class: 'material-list' },
      ...p.materials.map((m) => el('li', { class: 'material' },
        el('p', { class: 'material-name' },
          loc(m.name),
          typeof m.share === 'number' ? el('span', { class: 'material-share' }, ` ${m.share} %`) : null),
        typeof m.share === 'number'
          ? el('span', { class: 'bar', 'aria-hidden': 'true' }, el('span', { style: `width:${m.share}%` }))
          : null,
        m.benefit ? el('p', { class: 'material-benefit' }, loc(m.benefit)) : null,
      )),
    );
  },
};
