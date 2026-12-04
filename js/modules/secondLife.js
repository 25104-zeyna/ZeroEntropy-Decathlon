/**
 * Second life & repairability — practical, sourced information.
 * Every line says where it comes from (official sheet, general advice, 2046 concept).
 */
import { el, uniqueId } from '../core/dom.js';
import { basisBadge } from './basis.js';

export const CARE_GROUPS = ['repair', 'maintenance', 'lifespan', 'secondLife'];

/** Pure: how many lines of each basis (shown as a small summary). */
export function careSummary(care) {
  const out = { official: 0, general: 0, fictional: 0 };
  CARE_GROUPS.forEach((g) => (care[g] || []).forEach((it) => { if (it.basis in out) out[it.basis] += 1; }));
  return out;
}

export default {
  id: 'secondLife',
  slot: 'main',
  titleKey: 'care.title',
  relevance: (dna) => (dna.serviceable || dna.secondLife
    ? { score: 50, reason: 'Produit réparable / à seconde vie : on montre comment le faire durer.' }
    : { score: 35, reason: 'Produit simple : l’entretien suffit à le faire durer.' }),
  canRender: (p) => Boolean(p.care) && CARE_GROUPS.some((g) => (p.care[g] || []).length),

  render(p, { t, loc }) {
    const groups = CARE_GROUPS.filter((g) => (p.care[g] || []).length);
    const base = uniqueId('care');
    const sum = careSummary(p.care);

    const blocks = groups.map((g, i) => {
      const id = `${base}-${g}`;
      return el('div', { class: `care-group care-${g}` },
        el('h3', {},
          el('button', {
            type: 'button', class: 'care-toggle', 'aria-expanded': String(i === 0), 'aria-controls': id,
            onclick: (e) => {
              const b = e.currentTarget; const open = b.getAttribute('aria-expanded') !== 'true';
              b.setAttribute('aria-expanded', String(open));
              document.getElementById(id).hidden = !open;
            },
          },
          el('span', { class: 'care-icon', 'aria-hidden': 'true' }, t(`care.icon.${g}`)),
          el('span', {}, t(`care.${g}`)),
          el('span', { class: 'care-n' }, String(p.care[g].length)))),
        el('ul', { id, class: 'care-list', hidden: i !== 0 },
          ...p.care[g].map((it) => el('li', {}, basisBadge(it.basis, t), el('span', {}, loc(it.text))))));
    });

    return el('div', { class: 'care' },
      p.care.note ? el('p', { class: 'care-note', role: 'note' }, loc(p.care.note)) : null,
      el('ul', { class: 'care-summary', 'aria-label': t('care.sources') },
        ...Object.entries(sum).filter(([, n]) => n > 0)
          .map(([k, n]) => el('li', {}, basisBadge(k, t), ` × ${n}`))),
      ...blocks);
  },
};
