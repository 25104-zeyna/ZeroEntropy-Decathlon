import { el } from '../core/dom.js';

/** Where a piece of information comes from: official / general / fictional. */
export const BASES = ['official', 'generic', 'general', 'fictional'];

export function basisBadge(kind, t) {
  return el('span', { class: `basis basis-${kind}` }, t(`basis.${kind}`));
}
