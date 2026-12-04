/**
 * Original, simple SVG illustrations (no photos: no image-rights issue).
 * Chosen by product.visual; unknown → a neutral shape. Decorative only.
 */
import { svg } from '../core/dom.js';

const draw = {
  sock: () => [
    svg('path', {
      d: 'M95 20 h70 v120 q0 18 -14 28 l-50 36 q-28 20 -48 -4 q-18 -24 8 -44 l34 -26 z',
      fill: 'var(--c-brand)', opacity: '0.9',
    }),
    svg('rect', { x: 95, y: 20, width: 70, height: 22, rx: 4, fill: 'var(--c-surface-2)' }),
    svg('path', { d: 'M60 182 q-12 -18 6 -32', stroke: 'var(--c-surface-2)', 'stroke-width': 8, fill: 'none' }),
  ],
  bike: () => {
    const line = { stroke: 'var(--c-brand)', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' };
    return [
      svg('circle', { cx: 60, cy: 150, r: 46, stroke: 'var(--c-text-muted)', 'stroke-width': 6, fill: 'none' }),
      svg('circle', { cx: 230, cy: 150, r: 46, stroke: 'var(--c-text-muted)', 'stroke-width': 6, fill: 'none' }),
      svg('path', { d: 'M60 150 L115 80 L200 80 L140 150 Z M115 80 L105 58 M200 80 L230 150 M195 62 L205 80 M140 150 L60 150', ...line }),
      svg('path', { d: 'M92 56 h30 M188 60 q14 -4 16 8', ...line, 'stroke-width': 5 }),
    ];
  },
  generic: () => [svg('circle', { cx: 140, cy: 110, r: 70, fill: 'var(--c-brand)', opacity: '0.5' })],
};

export function productVisual(kind) {
  const fn = draw[kind] || draw.generic;
  return svg('svg', {
    viewBox: kind === 'bike' ? '0 0 290 210' : '0 0 260 210',
    class: 'product-visual', 'aria-hidden': 'true', focusable: 'false',
  }, ...fn());
}
