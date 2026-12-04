/**
 * Size guide — shoe size → product size. For simple worn products.
 * (Body-fit products like bikes use geometryFit instead.)
 */
import { el, uniqueId } from '../core/dom.js';

/** Pure: find the size whose [min, max] range contains the shoe size. */
export function recommendSize(chart, shoe) {
  const n = Number(shoe);
  if (!Number.isFinite(n)) return null;
  return chart.find((s) => n >= s.min && n <= s.max) || null;
}

export default {
  id: 'sizeGuide',
  slot: 'main',
  titleKey: 'size.title',
  relevance: (dna) => (dna.complexity <= 3
    ? { score: 80, reason: 'Produit porté : la taille se déduit simplement de la pointure.' }
    : null),
  canRender: (p) => Array.isArray(p.sizeChart) && p.sizeChart.length > 0,

  render(p, { t }) {
    const inputId = uniqueId('shoe');
    const hintId = uniqueId('shoe-hint');
    const out = el('p', { class: 'result', 'aria-live': 'polite' });
    const min = Math.min(...p.sizeChart.map((s) => s.min));
    const max = Math.max(...p.sizeChart.map((s) => s.max));

    const onInput = (e) => {
      const v = e.target.value;
      if (v === '') { out.textContent = ''; return; }
      const s = recommendSize(p.sizeChart, v);
      out.textContent = s ? t('size.result', { size: s.label }) : t('size.none', { min, max });
      out.classList.toggle('result-bad', !s);
    };

    const table = el('table', { class: 'data-table' },
      el('caption', { class: 'sr-only' }, t('size.table')),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, t('size.colSize')),
        el('th', { scope: 'col' }, t('size.colShoe')))),
      el('tbody', {}, ...p.sizeChart.map((s) => el('tr', {},
        el('th', { scope: 'row' }, s.label),
        el('td', {}, `${s.min} – ${s.max}`)))),
    );

    return el('div', { class: 'size-guide' },
      el('div', { class: 'field' },
        el('label', { for: inputId }, t('size.label')),
        el('input', {
          id: inputId, type: 'number', inputmode: 'numeric', min, max, step: 1,
          'aria-describedby': hintId, oninput: onInput,
        }),
        el('p', { id: hintId, class: 'hint' }, t('size.hint', { min, max })),
      ),
      out,
      table,
    );
  },
};
