// Run: node --test tests/validate.test.mjs tests/engine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildBlueprint, shapeFromDna } from '../js/core/engine.js';
import { parseHash } from '../js/core/router.js';
import { validateProduct } from '../js/core/validate.js';
import { MODULES } from '../js/modules/registry.js';
import { computePack } from '../js/modules/packPicker.js';
import { recommendSize } from '../js/modules/sizeGuide.js';
import { recommendFrame } from '../js/modules/geometryFit.js';

const load = async (f) => JSON.parse(await readFile(new URL(`../data/products/${f}`, import.meta.url), 'utf8'));
const socks = await load('chaussettes-rs100.json');
const bike = await load('velo-gravel.json');
const ids = (bp) => bp.modules.map((m) => m.id);

/* ---------- Engine: the two products get different pages ---------- */

test('socks → simple theme, compact layout, quick-purchase modules', () => {
  const bp = buildBlueprint(socks, MODULES);
  assert.equal(bp.theme, 'simple');
  assert.equal(bp.layout, 'compact');
  assert.deepEqual(ids(bp), ['hero', 'dnaBar', 'smartDescription', 'packPicker', 'sizeGuide', 'materials', 'terrain', 'secondLife', 'accessories', 'reviews']);
});

test('bike → technical theme, layered layout, fit + specs modules', () => {
  const bp = buildBlueprint(bike, MODULES);
  assert.equal(bp.theme, 'technical');
  assert.equal(bp.layout, 'layered');
  assert.deepEqual(ids(bp), ['hero', 'dnaBar', 'smartDescription', 'geometryFit', 'specSheet', 'terrain', 'secondLife', 'accessories', 'reviews']);
});

test('the two pages share only the identity and cross-product modules', () => {
  const a = new Set(ids(buildBlueprint(socks, MODULES)));
  const shared = ids(buildBlueprint(bike, MODULES)).filter((id) => a.has(id));
  assert.deepEqual(shared, ['hero', 'dnaBar', 'smartDescription', 'terrain', 'secondLife', 'accessories', 'reviews']);
});

test('every selected module and the page shape come with a reason', () => {
  for (const p of [socks, bike]) {
    const bp = buildBlueprint(p, MODULES);
    assert.equal(bp.reasons[0].target, 'page');
    for (const m of bp.modules) {
      const r = bp.reasons.find((x) => x.target === m.id);
      assert.ok(r && r.text.length > 10, `${p.id}/${m.id} has no reason`);
    }
  }
});

test('hero slot always comes before main slot', () => {
  const bp = buildBlueprint(bike, MODULES);
  const firstMain = bp.modules.findIndex((m) => m.slot === 'main');
  assert.ok(bp.modules.slice(firstMain).every((m) => m.slot === 'main'));
});

/* ---------- Extensibility: a new product type, no new code ---------- */

test('unseen product (complexity 3, a tent) gets a mixed page with no code change', () => {
  const tent = {
    id: 'tente-exemple', source: 'illustrative', category: 'tente', name: 'Tente (exemple)',
    dna: { complexity: 3, decision: 'considered', fitCritical: false },
    packs: [{ qty: 1, price: 100 }],
    specs: [{ group: 'Abri', items: [{ label: 'Places', value: '2' }] }],
  };
  assert.equal(validateProduct(tent).ok, true);
  const bp = buildBlueprint(tent, MODULES);
  assert.equal(bp.theme, 'balanced');
  assert.equal(bp.layout, 'layered');
  assert.deepEqual(ids(bp), ['hero', 'dnaBar', 'packPicker', 'specSheet']);
});

test('relevant module with missing data is skipped and reported, not rendered', () => {
  const noGeo = { ...bike, geometry: undefined };
  const bp = buildBlueprint(noGeo, MODULES);
  assert.ok(!ids(bp).includes('geometryFit'));
  assert.deepEqual(bp.skipped.find((s) => s.id === 'geometryFit'), { id: 'geometryFit', why: 'missing-data' });
});

test('a module that throws in its rules is skipped, the engine survives', () => {
  const broken = { id: 'broken', slot: 'main', relevance: () => { throw new Error('x'); }, canRender: () => true };
  const bp = buildBlueprint(socks, [...MODULES, broken]);
  assert.ok(!ids(bp).includes('broken'));
});

test('page shape thresholds', () => {
  assert.equal(shapeFromDna({ complexity: 2 }).layout, 'compact');
  assert.equal(shapeFromDna({ complexity: 3 }).theme, 'balanced');
  assert.equal(shapeFromDna({ complexity: 4 }).theme, 'technical');
});

/* ---------- Router ---------- */

test('router parses product, home, status and ignores in-page anchors', () => {
  assert.deepEqual(parseHash('#/p/velo-gravel'), { type: 'product', id: 'velo-gravel' });
  assert.deepEqual(parseHash(''), { type: 'home' });
  assert.deepEqual(parseHash('#/status'), { type: 'status' });
  assert.deepEqual(parseHash('#main'), { type: 'anchor' }); // skip link must not reroute
  assert.deepEqual(parseHash('#/p/<script>'), { type: 'unknown' });
});

/* ---------- Module logic ---------- */

test('pack picker: unit price and saving', () => {
  const r = computePack(socks.packs, 3);
  assert.equal(r.total, 3.99);
  assert.ok(Math.abs(r.perUnit - 1.33) < 1e-9);
  assert.equal(r.savingPct, 0);
  const multi = [{ qty: 1, price: 5 }, { qty: 5, price: 20 }];
  assert.equal(computePack(multi, 5).savingPct, 20);
  assert.equal(computePack(socks.packs, 7), null);
});

test('size guide: shoe size → sock size, edges and out of range', () => {
  assert.equal(recommendSize(socks.sizeChart, 38).label, '35/38');
  assert.equal(recommendSize(socks.sizeChart, '39').label, '39/42');
  assert.equal(recommendSize(socks.sizeChart, 50), null);
  assert.equal(recommendSize(socks.sizeChart, 'abc'), null);
});

test('geometry fit: single fit, between two sizes, out of range', () => {
  const s = bike.geometry.sizes;
  assert.deepEqual(recommendFrame(s, 177), { status: 'fit', sizes: ['M'] });
  assert.deepEqual(recommendFrame(s, 173), { status: 'between', sizes: ['S', 'M'] });
  assert.equal(recommendFrame(s, 140).status, 'too-small');
  assert.equal(recommendFrame(s, 210).status, 'too-tall');
  assert.equal(recommendFrame(s, '').status, 'invalid');
});
