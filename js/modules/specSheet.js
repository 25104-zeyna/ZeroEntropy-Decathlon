/** Technical spec sheet — grouped, for products where specs drive the decision. */
import { el } from '../core/dom.js';

export default {
  id: 'specSheet',
  slot: 'main',
  titleKey: 'specs.title',
  relevance: (dna) => (dna.complexity >= 3
    ? { score: 40 + dna.complexity * 6, reason: `Complexité ${dna.complexity}/5 : les caractéristiques techniques comptent dans la décision.` }
    : null),
  canRender: (p) => Array.isArray(p.specs) && p.specs.some((g) => Array.isArray(g.items) && g.items.length),

  render(p, { loc }) {
    return el('div', { class: 'spec-groups' },
      ...p.specs.filter((g) => g.items?.length).map((g) => el('div', { class: 'spec-group' },
        el('h3', {}, loc(g.group)),
        el('dl', { class: 'spec-list' },
          ...g.items.flatMap((it) => [el('dt', {}, loc(it.label)), el('dd', {}, loc(it.value))])),
      )),
    );
  },
};
