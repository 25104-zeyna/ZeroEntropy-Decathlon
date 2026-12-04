/**
 * Caméléon — Customer review analysis (pure, RULE-BASED, not AI).
 *
 * Works only on genuine review texts found in product.reviews.items:
 *   [{ rating: 1..5, text: "…", date?: "YYYY-MM-DD", author?: "…" }]
 * The current product files contain only aggregates (rating, count),
 * so the interface shows an empty state. Nothing here creates reviews.
 *
 * Themes = keyword rules (transparent, listed below).
 * Polarity = the customer's own star rating (≥ 4 positive, ≤ 2 negative).
 * Original text is never modified.
 */
export const THEMES = {
  comfort: ['confort', 'confortable', 'doux', 'douce', 'agréable', 'ampoule', 'irrit', 'serr', 'moelleux', 'selle'],
  performance: ['performan', 'rapide', 'léger', 'légère', 'accroche', 'grip', 'freinage', 'frein', 'rendement', 'vitesse', 'efficace'],
  durability: ['solide', 'résist', 'durable', 'dure ', 'usé', 'usure', 'trou', 'cassé', 'abîm', 'lavage', 'tient'],
  value: ['prix', 'rapport qualité', 'qualité/prix', 'qualité-prix', 'cher', 'pas cher', 'économ', 'vaut'],
};

export const getReviewItems = (p) => (Array.isArray(p?.reviews?.items)
  ? p.reviews.items.filter((r) => r && typeof r.text === 'string' && r.text.trim() && Number.isFinite(r.rating) && r.rating >= 1 && r.rating <= 5)
  : []);

export function polarity(r) {
  if (r.rating >= 4) return 'positive';
  if (r.rating <= 2) return 'negative';
  return 'neutral';
}

export function themesOf(text) {
  const s = String(text).toLowerCase();
  return Object.keys(THEMES).filter((k) => THEMES[k].some((w) => s.includes(w)));
}

/** Annotate without changing the original review. */
export const annotate = (items) => items.map((r) => ({ review: r, themes: themesOf(r.text), polarity: polarity(r) }));

/** filter: { theme?: key|'all', polarity?: 'positive'|'negative'|'all' } */
export function filterReviews(annotated, { theme = 'all', polarity: pol = 'all' } = {}) {
  return annotated.filter((a) => (theme === 'all' || a.themes.includes(theme)) && (pol === 'all' || a.polarity === pol));
}

/** sort: 'relevant' (matches more themes, longer text), 'recent', 'best', 'worst'. Stable. */
export function sortReviews(annotated, by = 'relevant') {
  const key = {
    relevant: (a) => [a.themes.length, a.review.text.length],
    recent: (a) => [Date.parse(a.review.date) || 0],
    best: (a) => [a.review.rating],
    worst: (a) => [-a.review.rating],
  }[by] || ((a) => [0]);
  return annotated.map((a, i) => ({ a, i })).sort((x, y) => {
    const kx = key(x.a); const ky = key(y.a);
    for (let j = 0; j < kx.length; j++) if (kx[j] !== ky[j]) return ky[j] - kx[j];
    return x.i - y.i;
  }).map((x) => x.a);
}

/** Counts per theme and polarity — a generated summary, labelled as such in the UI. */
export function summarize(annotated) {
  const s = { total: annotated.length, positive: 0, negative: 0, neutral: 0, themes: {} };
  for (const k of Object.keys(THEMES)) s.themes[k] = { positive: 0, negative: 0, neutral: 0 };
  for (const a of annotated) {
    s[a.polarity]++;
    for (const k of a.themes) s.themes[k][a.polarity]++;
  }
  return s;
}
