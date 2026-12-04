// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateProduct, validateCatalog } from '../js/core/validate.js';
import { setFetch, loadAll, loadCatalog } from '../js/core/data.js';

const ROOT = new URL('../', import.meta.url);
const good = () => ({
  id: 'x', source: 'illustrative', category: 'c', name: { fr: 'X' },
  dna: { complexity: 2 },
});

// Fake fetch reading real files from disk (or from an override map).
function diskFetch(overrides = {}) {
  return async (url) => {
    const path = url.replace('./', '');
    if (path in overrides) {
      const v = overrides[path];
      if (v === 404) return { ok: false, status: 404 };
      return { ok: true, status: 200, json: async () => JSON.parse(v) };
    }
    try {
      const txt = await readFile(new URL(path, ROOT), 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(txt) };
    } catch { return { ok: false, status: 404 }; }
  };
}

test('valid product passes', () => {
  const r = validateProduct(good());
  assert.equal(r.ok, true);
  assert.deepEqual(r.errors, []);
});

test('missing source is an error (honesty rule)', () => {
  const p = good(); delete p.source;
  assert.equal(validateProduct(p).ok, false);
});

test('unknown source value is rejected', () => {
  assert.equal(validateProduct({ ...good(), source: 'decathlon' }).ok, false);
});

test('complexity out of range is an error', () => {
  assert.equal(validateProduct({ ...good(), dna: { complexity: 9 } }).ok, false);
  assert.equal(validateProduct({ ...good(), dna: { complexity: 2.5 } }).ok, false);
});

test('missing dna is an error', () => {
  const p = good(); delete p.dna;
  assert.equal(validateProduct(p).ok, false);
});

test('bad optional fields are warnings, not errors', () => {
  const r = validateProduct({ ...good(), price: -3, dna: { complexity: 2, decision: 'yolo', fitCritical: 'yes' } });
  assert.equal(r.ok, true);
  assert.equal(r.warnings.length, 3);
});

test('non-object input does not throw', () => {
  for (const v of [null, 42, 'a', []]) assert.equal(validateProduct(v).ok, false);
});

test('catalog drops duplicates and bad entries', () => {
  const r = validateCatalog({ products: [{ id: 'a', file: 'a.json' }, { id: 'a', file: 'b.json' }, { id: 'b' }] });
  assert.equal(r.entries.length, 1);
  assert.equal(r.warnings.length, 2);
});

test('real data files load and validate', async () => {
  setFetch(diskFetch());
  const { catalog, products } = await loadAll();
  assert.deepEqual(catalog.errors, []);
  assert.equal(products.length, 3);
  const expectedSource = {
    'chaussettes-rs100': 'official',
    'velo-gravel': 'official',
    'terraflux-2046': 'illustrative',
  };
  for (const p of products) {
    assert.equal(p.ok, true, `${p.entry.id}: ${p.errors.join(', ')}`);
    assert.equal(p.product.source, expectedSource[p.entry.id], `${p.entry.id}: source`);
  }
});

test('missing product file and broken JSON degrade gracefully', async () => {
  setFetch(diskFetch({
    'data/catalog.json': JSON.stringify({ products: [
      { id: 'ok', file: 'ok.json' }, { id: 'gone', file: 'gone.json' }, { id: 'bad', file: 'bad.json' },
    ] }),
    'data/ok.json': JSON.stringify({ ...good(), id: 'ok' }),
    'data/gone.json': 404,
    'data/bad.json': '{ not json',
  }));
  const { products } = await loadAll();
  assert.deepEqual(products.map((p) => p.ok), [true, false, false]);
  assert.match(products[1].errors[0], /404/);
  assert.match(products[2].errors[0], /JSON invalide/);
});

test('missing catalog returns an error, no throw', async () => {
  setFetch(diskFetch({ 'data/catalog.json': 404 }));
  const r = await loadCatalog();
  assert.equal(r.entries.length, 0);
  assert.equal(r.errors.length, 1);
});
