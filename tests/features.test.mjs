// Unit tests for the three Level-2 modules: accessories, terrain, second life.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterAccessories } from '../js/modules/accessories.js';
import accessories from '../js/modules/accessories.js';
import terrain, { nextTab } from '../js/modules/terrain.js';
import secondLife, { careSummary, CARE_GROUPS } from '../js/modules/secondLife.js';
import { SCENE_KINDS } from '../js/modules/terrainScenes.js';

const load = async (f) => JSON.parse(await readFile(new URL(`../data/products/${f}`, import.meta.url), 'utf8'));
const socks = await load('chaussettes-rs100.json');
const bike = await load('velo-gravel.json');
const shoe = await load('terraflux-2046.json');
const all = [socks, bike, shoe];

/* ---------- Accessories ---------- */
test('accessories adapt to each product and always explain why', () => {
  const names = all.map((p) => p.accessories.map((a) => a.name.fr).join('|'));
  assert.equal(new Set(names).size, 3, 'each product has its own list');
  for (const p of all) {
    for (const a of p.accessories) {
      assert.ok(['official', 'generic', 'fictional'].includes(a.kind), `${p.id}: kind ${a.kind}`);
      assert.ok(a.why?.fr?.length > 10, `${p.id}: ${a.name.fr} has a reason`);
      assert.equal(a.price, undefined, 'no invented price');
    }
  }
});

test('accessories: official references only where the official sheet cites them', () => {
  const official = bike.accessories.filter((a) => a.kind === 'official');
  assert.deepEqual(official.map((a) => a.ref), ['8551979 · 8363393', '8486947']);
  assert.ok(!socks.accessories.some((a) => a.kind === 'official'));
  assert.ok(shoe.accessories.every((a) => a.kind !== 'official'));
  assert.ok(shoe.accessories.some((a) => a.kind === 'fictional'));
});

test('accessories filter by origin', () => {
  assert.equal(filterAccessories(bike.accessories, 'all').length, bike.accessories.length);
  assert.equal(filterAccessories(bike.accessories, 'official').length, 2);
  assert.equal(filterAccessories(bike.accessories, 'fictional').length, 0);
  assert.equal(accessories.canRender({}), false);
});

/* ---------- Terrain ---------- */
test('terrain: the requested environments per product, each with a drawn scene', () => {
  assert.deepEqual(bike.terrains.map((x) => x.scene), ['asphalt', 'gravel', 'rough', 'adventure']);
  assert.deepEqual(shoe.terrains.map((x) => x.scene), ['rock', 'mud', 'descent', 'mountain']);
  assert.deepEqual(socks.terrains.map((x) => x.scene), ['running', 'fitness', 'daily']);
  for (const p of all) for (const tr of p.terrains) {
    assert.ok(SCENE_KINDS.includes(tr.scene), `${tr.scene} is drawn`);
    assert.ok(tr.features.length >= 1 && tr.text.fr);
  }
});

test('terrain: 2046 features are all marked fictional', () => {
  for (const tr of shoe.terrains) for (const f of tr.features) assert.match(f.fr, /\(fictif\)/);
});

test('terrain: keyboard navigation wraps around', () => {
  assert.equal(nextTab(0, 4, 'ArrowRight'), 1);
  assert.equal(nextTab(3, 4, 'ArrowRight'), 0);
  assert.equal(nextTab(0, 4, 'ArrowLeft'), 3);
  assert.equal(nextTab(2, 4, 'Home'), 0);
  assert.equal(nextTab(1, 4, 'End'), 3);
  assert.equal(nextTab(1, 4, 'a'), null);
  assert.equal(terrain.canRender({ terrains: [] }), false);
});

/* ---------- Second life ---------- */
test('second life: sources follow the product (official / general / fictional)', () => {
  assert.deepEqual(careSummary(shoe.care), { official: 0, general: 0, fictional: 6 });
  assert.ok(shoe.care.note.fr.includes('fictives'));
  const b = careSummary(bike.care);
  assert.equal(b.fictional, 0);
  assert.ok(b.official > 0);
  assert.equal(careSummary(socks.care).fictional, 0);
});

test('second life: socks claim no replaceable part (none in the official data)', () => {
  assert.equal(socks.care.repair.length, 1);
  assert.match(socks.care.repair[0].text.fr, /aucune pièce remplaçable/);
});

test('second life: more prominent for repairable / second-life products', () => {
  assert.ok(secondLife.relevance(bike.dna).score > secondLife.relevance(socks.dna).score);
  assert.equal(secondLife.canRender({ care: { repair: [] } }), false);
  for (const p of all) for (const g of CARE_GROUPS) for (const it of p.care[g] || []) {
    assert.ok(['official', 'general', 'fictional'].includes(it.basis));
  }
});

test('terrain photos: all product terrains map to the supplied files', async () => {
  const { SCENE_PHOTOS } = await import('../js/modules/terrainScenes.js');
  const { access } = await import('node:fs/promises');
  assert.deepEqual(shoe.terrains.map((x) => SCENE_PHOTOS[x.scene]), [
    'data/images/terrain-rocky.png', 'data/images/terrain-muddy.jpg',
    'data/images/terrain-descents.jpg', 'data/images/terrain-mountain.jpg',
  ]);
  assert.deepEqual(socks.terrains.map((x) => SCENE_PHOTOS[x.scene]), [
    'data/images/socks-course.jpg', 'data/images/socks-fitness.jpg', 'data/images/socks-everyday.jpg',
  ]);
  for (const f of Object.values(SCENE_PHOTOS)) await access(new URL(`../${f}`, import.meta.url));
  assert.deepEqual(bike.terrains.map((x) => SCENE_PHOTOS[x.scene]), [
    'data/images/bike-route.jpg', 'data/images/bike-gravel.jpg', 'data/images/bike-rough.jpg', 'data/images/bike-adventure.jpg',
  ]);
});
