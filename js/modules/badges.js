import { el } from '../core/dom.js';

/** Data-origin badge. Illustrative data is ALWAYS labelled. */
export function sourceBadge(source, t) {
  return source === 'official'
    ? el('span', { class: 'badge-official' }, t('data.official'))
    : el('span', { class: 'badge-illustrative' },
        el('span', { 'aria-hidden': 'true' }, '⚠ '), t('data.illustrative'));
}
