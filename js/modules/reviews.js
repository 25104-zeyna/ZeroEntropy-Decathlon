/**
 * Customer reviews — real data only.
 * Shows the official aggregate (rating, count). Review texts are analysed
 * (rule-based, js/core/reviews.js) only if the product file contains them;
 * otherwise an honest empty state says what is missing. Never invents.
 */
import { el, uniqueId } from '../core/dom.js';
import { THEMES, getReviewItems, annotate, filterReviews, sortReviews, summarize } from '../core/reviews.js';

function select(id, label, options, onchange) {
  return el('div', { class: 'field' },
    el('label', { for: id }, label),
    el('select', { id, onchange }, ...options.map(([v, l]) => el('option', { value: v }, l))));
}

export default {
  id: 'reviews',
  slot: 'main',
  titleKey: 'reviews.title',
  relevance: () => ({ score: 10, reason: 'Avis clients : on montre la note réelle, et les avis détaillés s’ils sont fournis.' }),
  canRender: (p) => Boolean(p.reviews && (Number.isFinite(p.reviews.rating) || getReviewItems(p).length)),

  render(p, { t }) {
    const r = p.reviews;
    const out = [];
    if (Number.isFinite(r.rating)) {
      out.push(el('p', { class: 'reviews-aggregate' },
        el('strong', {}, t('reviews.rating', { rating: r.rating.toLocaleString('fr-FR') })),
        Number.isFinite(r.count) ? ` · ${t('reviews.count', { count: r.count.toLocaleString('fr-FR') })}` : '',
        el('span', { class: 'reviews-src' }, ` — ${t(p.source === 'official' ? 'reviews.srcOfficial' : 'reviews.srcOther')}`)));
    }

    const items = annotate(getReviewItems(p));
    if (!items.length) {
      out.push(el('div', { class: 'reviews-empty', role: 'note' },
        el('p', {}, t('reviews.empty')),
        el('p', { class: 'smart-note' }, t('reviews.emptyWhy'))));
      return el('div', { class: 'reviews' }, ...out);
    }

    // Real review texts available: filter and sort them (rule-based).
    const base = uniqueId('rev');
    const state = { theme: 'all', polarity: 'all', sort: 'relevant' };
    const list = el('ul', { class: 'reviews-list' });
    const count = el('p', { class: 'reviews-count', role: 'status' });
    const draw = () => {
      const shown = sortReviews(filterReviews(items, state), state.sort);
      count.textContent = t('reviews.shown', { n: shown.length, total: items.length });
      list.replaceChildren(...shown.map((a) => el('li', { class: 'review' },
        el('p', { class: 'review-meta' }, t('reviews.stars', { n: a.review.rating }), a.review.date ? ` · ${a.review.date}` : ''),
        el('blockquote', {}, a.review.text), // original text, unchanged
        a.themes.length ? el('p', { class: 'review-themes' }, a.themes.map((k) => t(`reviews.theme.${k}`)).join(' · ')) : null)));
    };
    const s = summarize(items);
    out.push(
      el('p', { class: 'smart-note' }, t('reviews.summaryNote')),
      el('ul', { class: 'reviews-summary' }, ...Object.keys(THEMES).map((k) => el('li', {},
        t('reviews.summaryLine', { theme: t(`reviews.theme.${k}`), pos: s.themes[k].positive, neg: s.themes[k].negative })))),
      el('div', { class: 'reviews-controls' },
        select(`${base}-theme`, t('reviews.filterTheme'), [['all', t('reviews.all')], ...Object.keys(THEMES).map((k) => [k, t(`reviews.theme.${k}`)])],
          (e) => { state.theme = e.target.value; draw(); }),
        select(`${base}-pol`, t('reviews.filterPolarity'), [['all', t('reviews.all')], ['positive', t('reviews.positive')], ['negative', t('reviews.negative')]],
          (e) => { state.polarity = e.target.value; draw(); }),
        select(`${base}-sort`, t('reviews.sort'), ['relevant', 'recent', 'best', 'worst'].map((k) => [k, t(`reviews.sort.${k}`)]),
          (e) => { state.sort = e.target.value; draw(); })),
      count, list);
    draw();
    return el('div', { class: 'reviews' }, ...out);
  },
};
