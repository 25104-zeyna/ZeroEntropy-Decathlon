/**
 * Pack picker — for low-complexity, quick-decision products.
 * The real question is "how many, for how much per unit?".
 */
import { el, fmtPrice, uniqueId } from '../core/dom.js';

/** Pure: price per unit and saving vs. the 1-unit price. */
export function computePack(packs, qty) {
  const pack = packs.find((p) => p.qty === qty);
  if (!pack) return null;
  const single = packs.find((p) => p.qty === 1);
  const perUnit = pack.price / pack.qty;
  const savingPct = single ? Math.round((1 - perUnit / single.price) * 100) : 0;
  return { qty, total: pack.price, perUnit, savingPct: Math.max(0, savingPct) };
}

export default {
  id: 'packPicker',
  slot: 'main',
  titleKey: 'pack.title',
  relevance: (dna) => (dna.complexity <= 3 && dna.decision !== 'investment'
    ? { score: 85, reason: 'Achat rapide : le choix du lot et du prix unitaire vient en premier.' }
    : null),
  canRender: (p) => Array.isArray(p.packs) && p.packs.length > 0,

  render(p, { t }) {
    const name = uniqueId('pack');
    const outId = uniqueId('pack-out');
    const out = el('p', { class: 'pack-out', id: outId, 'aria-live': 'polite' });

    const update = (qty) => {
      const r = computePack(p.packs, qty);
      out.textContent = t('pack.summary', {
        qty: r.qty, total: fmtPrice(r.total, p.currency), unit: fmtPrice(r.perUnit, p.currency),
      }) + (r.savingPct > 0 ? ' ' + t('pack.saving', { pct: r.savingPct }) : '');
    };

    const options = p.packs.map((pack, i) => {
      const id = `${name}-${pack.qty}`;
      const r = computePack(p.packs, pack.qty);
      return el('div', { class: 'pack-option' },
        el('input', {
          type: 'radio', name, id, value: pack.qty, checked: i === 0,
          'aria-describedby': outId,
          onchange: () => update(pack.qty),
        }),
        el('label', { for: id },
          el('span', { class: 'pack-qty' }, t('pack.qty', { qty: pack.qty })),
          el('span', { class: 'pack-price' }, fmtPrice(pack.price, p.currency)),
          r.savingPct > 0 ? el('span', { class: 'pack-save' }, `−${r.savingPct} %`) : null,
        ),
      );
    });

    update(p.packs[0].qty);
    return el('div', {},
      el('fieldset', { class: 'pack-grid' },
        el('legend', { class: 'sr-only' }, t('pack.legend')), ...options),
      out);
  },
};
