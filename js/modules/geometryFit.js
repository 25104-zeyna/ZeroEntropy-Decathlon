/**
 * Geometry fit check — for fit-critical products (e.g. bikes).
 * Rider height → frame size, with the in-between case handled honestly.
 */
import { el, uniqueId } from '../core/dom.js';

/**
 * Pure. sizes: [{label, riderHeight:[min,max], ...}]
 * @returns {{status:'fit'|'between'|'too-small'|'too-tall'|'invalid', sizes:string[]}}
 */
export function recommendFrame(sizes, height) {
  const h = Number(height);
  if (!Number.isFinite(h) || h <= 0) return { status: 'invalid', sizes: [] };
  const fits = sizes.filter((s) => h >= s.riderHeight[0] && h <= s.riderHeight[1]).map((s) => s.label);
  if (fits.length === 1) return { status: 'fit', sizes: fits };
  if (fits.length > 1) return { status: 'between', sizes: fits };
  const lowest = Math.min(...sizes.map((s) => s.riderHeight[0]));
  return { status: h < lowest ? 'too-small' : 'too-tall', sizes: [] };
}

const COLS = ['stack', 'reach', 'seatTube', 'topTube'];

export default {
  id: 'geometryFit',
  slot: 'main',
  titleKey: 'geo.title',
  relevance: (dna) => (dna.fitCritical
    ? { score: 85, reason: 'Taille critique : une mauvaise taille de cadre rend le produit inconfortable, on vérifie d’abord.' }
    : null),
  canRender: (p) => Array.isArray(p.geometry?.sizes) && p.geometry.sizes.length > 0,

  render(p, { t, loc }) {
    const sizes = p.geometry.sizes;
    const inputId = uniqueId('height');
    const hintId = uniqueId('height-hint');
    const out = el('p', { class: 'result', 'aria-live': 'polite' });
    const rows = new Map();

    const onInput = (e) => {
      const v = e.target.value;
      rows.forEach((tr) => tr.classList.remove('is-match'));
      if (v === '') { out.textContent = ''; return; }
      const r = recommendFrame(sizes, v);
      out.classList.toggle('result-bad', r.status !== 'fit' && r.status !== 'between');
      if (r.status === 'fit') out.textContent = t('geo.fit', { size: r.sizes[0] });
      else if (r.status === 'between') out.textContent = t('geo.between', { a: r.sizes[0], b: r.sizes[1] });
      else out.textContent = t(`geo.${r.status}`);
      r.sizes.forEach((s) => rows.get(s)?.classList.add('is-match'));
    };

    const cols = COLS.filter((c) => sizes.some((s) => typeof s[c] === 'number'));
    const table = el('table', { class: 'data-table data-table-mono' },
      el('caption', {}, t('geo.table')),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, t('geo.colSize')),
        el('th', { scope: 'col' }, t('geo.colHeight')),
        ...cols.map((c) => el('th', { scope: 'col' }, t(`geo.col.${c}`))))),
      el('tbody', {}, ...sizes.map((s) => {
        const tr = el('tr', {},
          el('th', { scope: 'row' }, s.label),
          el('td', {}, `${s.riderHeight[0]}–${s.riderHeight[1]} cm`),
          ...cols.map((c) => el('td', {}, typeof s[c] === 'number' ? `${s[c]} mm` : '—')));
        rows.set(s.label, tr);
        return tr;
      })),
    );

    return el('div', { class: 'geo' },
      el('div', { class: 'field' },
        el('label', { for: inputId }, t('geo.label')),
        el('input', {
          id: inputId, type: 'number', inputmode: 'numeric', min: 120, max: 220, step: 1,
          'aria-describedby': hintId, oninput: onInput,
        }),
        el('p', { id: hintId, class: 'hint' }, t('geo.hint')),
      ),
      out,
      p.geometry.note ? el('p', { class: 'hint' }, loc(p.geometry.note)) : null,
      el('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': t('geo.table') }, table),
    );
  },
};
