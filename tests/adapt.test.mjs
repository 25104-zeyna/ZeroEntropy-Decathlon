// Level 4 — contextual adaptation engine + rule-based review analysis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { adaptProduct, findTerms } from '../js/core/adapt.js';
import { getReviewItems, annotate, filterReviews, sortReviews, summarize, themesOf, polarity } from '../js/core/reviews.js';

const json = async (f) => JSON.parse(await readFile(new URL(`../${f}`, import.meta.url), 'utf8'));
const socks = await json('data/products/chaussettes-rs100.json');
const bike = await json('data/products/velo-gravel.json');
const shoe = await json('data/products/terraflux-2046.json');
const glossary = await json('data/glossary.json');
const all = [socks, bike, shoe];
const loc = (x) => (typeof x === 'string' ? x : x?.fr ?? '');
const t = (k, v = {}) => `${k}${Object.keys(v).length ? ' ' + JSON.stringify(v) : ''}`;
const opts = { loc, t, glossary };

/** Every product string, to prove the engine only repeats real data. */
const productText = (p) => JSON.stringify(p);

/* ---------- Beginner vs expert ---------- */
test('adapt: beginner and expert get different content for every product', () => {
  for (const p of all) {
    const b = adaptProduct(p, 'beginner', opts);
    const e = adaptProduct(p, 'expert', opts);
    assert.notDeepEqual(b, e, p.id);
    assert.equal(b.level, 'beginner'); assert.equal(e.level, 'expert');
    assert.ok(b.terms.length > 0, `${p.id}: beginner gets term explanations`);
    assert.equal(e.terms.length, 0);
    assert.ok(e.groups.length > 0, `${p.id}: expert gets detailed groups`);
    assert.equal(b.groups.length, 0);
    assert.notDeepEqual(b.speech, e.speech, `${p.id}: audio matches the profile`);
  }
});

test('adapt: bike — beginner explains gravel and its components, expert shows real drivetrain specs', () => {
  const b = adaptProduct(bike, 'beginner', opts);
  const ids = b.terms.map((x) => x.id);
  for (const id of ['gravel', 'mono-plateau', 'tubeless', 'disque-hydraulique', 'cassette']) assert.ok(ids.includes(id), id);
  assert.equal(b.lead, loc(bike.designedFor));
  const e = adaptProduct(bike, 'expert', opts);
  const trans = e.groups.find((g) => g.title === 'Transmission');
  assert.ok(trans.items.some((it) => it.value === 'SRAM Apex 1x12 vitesses'));
  assert.ok(e.groups.some((g) => g.items.some((it) => it.value.includes('10,88'))));
  assert.equal(e.lead, loc(bike.description));
});

test('adapt: socks — beginner explains fabrics, expert gets composition and size chart', () => {
  const ids = adaptProduct(socks, 'beginner', opts).terms.map((x) => x.id);
  for (const id of ['coton', 'elasthanne', 'bouclette']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('tubeless') && !ids.includes('gravel'), 'no bike terms on socks');
  const e = adaptProduct(socks, 'expert', opts);
  assert.ok(e.groups.some((g) => g.items.some((it) => it.label === 'Coton' && it.value.startsWith('79 %'))));
  assert.ok(e.groups.some((g) => g.items.some((it) => it.label === '39/42')));
});

test('adapt: category-specific term (drop) gets the right meaning', () => {
  const bikeDrop = adaptProduct(bike, 'beginner', opts).terms.find((x) => x.id.startsWith('drop'));
  const shoeDrop = adaptProduct(shoe, 'beginner', opts).terms.find((x) => x.id.startsWith('drop'));
  assert.equal(bikeDrop.id, 'drop-cintre');
  assert.equal(shoeDrop.id, 'drop-chaussure');
});

test('adapt: no invented product facts — every point and detail value comes from the product file', () => {
  for (const p of all) for (const level of ['beginner', 'expert']) {
    const v = adaptProduct(p, level, opts);
    const src = productText(p);
    if (v.lead) assert.ok(src.includes(JSON.stringify(v.lead).slice(1, -1)), `${p.id} lead`);
    for (const pt of v.points) assert.ok(src.includes(JSON.stringify(pt.value).slice(1, -1)), `${p.id} ${pt.label}`);
    for (const g of v.groups) for (const it of g.items) {
      if (g.title.startsWith('adapt.')) continue; // derived groups (materials, sizes, packs) checked separately
      assert.ok(src.includes(JSON.stringify(it.value).slice(1, -1)), `${p.id} ${it.label}`);
    }
    assert.ok(v.terms.every((x) => x.basis === 'general'));
    assert.equal(v.basis, p.source === 'illustrative' ? 'fictional' : 'official');
  }
});

test('adapt: terrain context — beginner gets terrain text + explanations, expert gets the features', () => {
  const b = adaptProduct(bike, 'beginner', { ...opts, terrainId: bike.terrains[0].id });
  assert.equal(b.terrain.label, loc(bike.terrains[0].label));
  assert.equal(b.terrain.text, loc(bike.terrains[0].text));
  const e = adaptProduct(bike, 'expert', { ...opts, terrainId: bike.terrains[1].id });
  assert.deepEqual(e.terrain.features, bike.terrains[1].features.map(loc));
  assert.equal(e.terrain.terms.length, 0);
  assert.equal(adaptProduct(bike, 'expert', { ...opts, terrainId: 'nope' }).terrain, null);
  assert.ok(b.speech.includes(b.terrain.text), 'audio follows the selected terrain');
});

test('adapt: missing information degrades gracefully', () => {
  const bare = { id: 'x', source: 'illustrative', category: 'c', name: { fr: 'X' }, dna: { complexity: 1 } };
  for (const level of ['beginner', 'expert']) {
    const v = adaptProduct(bare, level, opts);
    assert.deepEqual(v.points, []); assert.deepEqual(v.groups, []);
    assert.ok(v.missing.includes('description') && v.missing.includes('benefits'));
  }
  assert.ok(adaptProduct(bare, 'expert', opts).missing.includes('details'));
  assert.equal(adaptProduct(null, 'beginner', opts), null);
  assert.doesNotThrow(() => adaptProduct(bike, 'beginner', { loc, t })); // no glossary
  assert.deepEqual(adaptProduct(bike, 'beginner', { loc, t }).terms, []);
});

test('adapt: unknown level falls back to beginner', () => {
  assert.equal(adaptProduct(bike, 'guru', opts).level, 'beginner');
});

test('glossary: well-formed, general, every pattern valid, every term used by at least one product', () => {
  assert.equal(glossary.source, 'general');
  const used = new Set();
  for (const p of all) for (const x of adaptProduct(p, 'beginner', opts).terms) used.add(x.id);
  for (const g of glossary.terms) {
    assert.ok(g.id && g.term && g.def?.length > 20 && g.match?.length, g.id);
    for (const m of g.match) assert.doesNotThrow(() => new RegExp(m, 'iu'), `${g.id}: ${m}`);
    assert.ok(used.has(g.id), `${g.id} never matches any product`);
  }
});

test('findTerms ignores a broken pattern', () => {
  assert.deepEqual(findTerms('abc', { terms: [{ id: 'x', term: 'X', def: 'd', match: ['('] }] }), []);
});

/* ---------- Reviews (rule-based) ---------- */
test('reviews: current product files contain no review texts → empty list, aggregates kept', () => {
  for (const p of all) assert.deepEqual(getReviewItems(p), []);
  assert.deepEqual(socks.reviews, { rating: 4.76, count: 6927 });
  assert.deepEqual(bike.reviews, { rating: 4.46, count: 137 });
  assert.equal(shoe.reviews, undefined);
});

// TEST FIXTURE ONLY — not product data, never shown in the app.
const FIXTURE = [
  { rating: 5, text: 'Très confortable et douce, rien à redire.', date: '2026-01-02' },
  { rating: 1, text: 'Trouée après trois lavages, pas solide.', date: '2026-03-01' },
  { rating: 4, text: 'Bon rapport qualité prix, tient bien au lavage.', date: '2025-12-01' },
  { rating: 3, text: 'Correct.', date: '2026-02-01' },
  { rating: 2, text: 'Freinage moyen et pas très rapide.', date: '2026-02-15' },
  { rating: 9, text: 'invalid rating' }, { rating: 4, text: '' }, null,
];

test('reviews: invalid entries are ignored, original text is preserved', () => {
  const items = getReviewItems({ reviews: { items: FIXTURE } });
  assert.equal(items.length, 5);
  const a = annotate(items);
  a.forEach((x, i) => assert.equal(x.review, items[i])); // same object, untouched
  assert.equal(a[0].review.text, FIXTURE[0].text);
});

test('reviews: themes and polarity follow transparent rules', () => {
  assert.deepEqual(themesOf('Très confortable'), ['comfort']);
  assert.ok(themesOf('Trouée, pas solide').includes('durability'));
  assert.ok(themesOf('Bon rapport qualité prix').includes('value'));
  assert.ok(themesOf('Freinage moyen').includes('performance'));
  assert.equal(polarity({ rating: 5 }), 'positive');
  assert.equal(polarity({ rating: 3 }), 'neutral');
  assert.equal(polarity({ rating: 2 }), 'negative');
});

test('reviews: filter by theme and polarity, sort by need', () => {
  const a = annotate(getReviewItems({ reviews: { items: FIXTURE } }));
  assert.deepEqual(filterReviews(a, { theme: 'durability', polarity: 'negative' }).map((x) => x.review.rating), [1]);
  assert.equal(filterReviews(a, { polarity: 'positive' }).length, 2);
  assert.equal(filterReviews(a).length, 5);
  assert.deepEqual(sortReviews(a, 'best').map((x) => x.review.rating), [5, 4, 3, 2, 1]);
  assert.deepEqual(sortReviews(a, 'worst').map((x) => x.review.rating), [1, 2, 3, 4, 5]);
  assert.equal(sortReviews(a, 'recent')[0].review.date, '2026-03-01');
  assert.equal(sortReviews(a, 'relevant').at(-1).review.text, 'Correct.');
  const s = summarize(a);
  assert.equal(s.total, 5); assert.equal(s.positive, 2); assert.equal(s.negative, 2);
  assert.equal(s.themes.durability.negative, 1);
});

/* ---------- The two new engine modules ---------- */
test('modules: adapted section on all 3 products, reviews only where real review data exists', async () => {
  const { default: smart } = await import('../js/modules/smartDescription.js');
  const { default: rev } = await import('../js/modules/reviews.js');
  for (const p of all) assert.equal(smart.canRender(p), true, p.id);
  assert.equal(rev.canRender(socks), true);
  assert.equal(rev.canRender(bike), true);
  assert.equal(rev.canRender(shoe), false, 'fictional product: no reviews, none invented');
  assert.equal(smart.canRender({ name: 'x' }), false);
});

test('modules: adapted section first and reviews last among main sections; existing order unchanged', async () => {
  const { buildBlueprint } = await import('../js/core/engine.js');
  const { MODULES } = await import('../js/modules/registry.js');
  for (const p of all) {
    const main = buildBlueprint(p, MODULES).modules.filter((m) => m.slot === 'main').map((m) => m.id);
    assert.equal(main[0], 'smartDescription', p.id);
    if (p !== shoe) assert.equal(main.at(-1), 'reviews', p.id);
    const without = buildBlueprint(p, MODULES.filter((m) => !['smartDescription', 'reviews'].includes(m.id))).modules.map((m) => m.id);
    assert.deepEqual(main.filter((id) => !['smartDescription', 'reviews'].includes(id)), without.filter((id) => id !== 'hero' && id !== 'dnaBar'), p.id);
  }
});

test('i18n: every Level 4 label exists in French', async () => {
  const fr = await json('i18n/fr.json');
  const files = ['js/modules/smartDescription.js', 'js/modules/reviews.js', 'js/core/adapt.js'];
  const keys = new Set();
  for (const f of files) {
    const src = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/'((?:adapt|profile|reviews)\.[\w.]+)'/g)) keys.add(m[1]);
  }
  for (const lv of ['beginner', 'expert']) keys.add(`profile.${lv}`);
  for (const k of ['comfort', 'performance', 'durability', 'value']) keys.add(`reviews.theme.${k}`);
  for (const k of ['relevant', 'recent', 'best', 'worst']) keys.add(`reviews.sort.${k}`);
  for (const k of ['description', 'benefits', 'details']) keys.add(`adapt.missing.${k}`);
  for (const k of keys) assert.ok(typeof fr[k] === 'string' && fr[k].length, k);
});
