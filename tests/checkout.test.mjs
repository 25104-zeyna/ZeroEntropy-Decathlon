// Checkout (front-end demonstration) — pure rules. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateCheckout, orderRef, buildOrder, DELIVERY_METHODS, FIELDS } from '../js/core/checkout.js';
import { addLine } from '../js/core/cart.js';

const good = { fullName: 'Camille Martin', email: 'camille@example.fr', phone: '06 12 34 56 78',
  address: '12 rue des Sports', city: 'Lille', postalCode: '59000', delivery: 'home' };

test('checkout: complete, valid form passes', () => {
  const r = validateCheckout(good);
  assert.equal(r.ok, true); assert.deepEqual(r.errors, {});
});

test('checkout: every required field is checked (empty form)', () => {
  const r = validateCheckout({});
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), [...FIELDS, 'delivery'].sort());
  assert.ok(Object.values(r.errors).every((c) => c === 'required'));
  assert.equal(validateCheckout(undefined).ok, false);
});

test('checkout: whitespace-only values count as empty', () => {
  assert.equal(validateCheckout({ ...good, fullName: '   ' }).errors.fullName, 'required');
});

test('checkout: invalid email, phone and postal code are rejected', () => {
  for (const email of ['a', 'a@b', 'a b@c.fr', '@x.fr']) assert.equal(validateCheckout({ ...good, email }).errors.email, 'invalid', email);
  for (const phone of ['123', 'abcdefghij', '06-12']) assert.equal(validateCheckout({ ...good, phone }).errors.phone, 'invalid', phone);
  for (const postalCode of ['5900', '590000', 'ABCDE']) assert.equal(validateCheckout({ ...good, postalCode }).errors.postalCode, 'invalid', postalCode);
  assert.equal(validateCheckout({ ...good, phone: '+33 6 12 34 56 78' }).ok, true);
  assert.equal(validateCheckout({ ...good, delivery: 'drone' }).errors.delivery, 'required');
});

test('checkout: delivery methods carry no invented price', async () => {
  assert.deepEqual(DELIVERY_METHODS, ['home', 'relay', 'store']);
  const fr = JSON.parse(await readFile(new URL('../i18n/fr.json', import.meta.url), 'utf8'));
  for (const m of DELIVERY_METHODS) assert.ok(!/€|\d+[,.]\d{2}/.test(fr[`checkout.m.${m}`] + fr[`checkout.m.${m}.hint`]), m);
});

test('checkout: order reference format, readable characters, unique', () => {
  const ref = orderRef(new Date(2026, 11, 3), () => 0.5);
  assert.match(ref, /^ZE-20261203-[A-HJ-NP-Z2-9]{6}$/);
  const many = new Set(Array.from({ length: 500 }, () => orderRef()));
  assert.ok(many.size > 495);
  assert.match(orderRef(new Date(), () => 0.9999999), /^ZE-\d{8}-[A-HJ-NP-Z2-9]{6}$/);
});

test('checkout: order snapshot = cart lines, total and quantities; independent of later cart changes', () => {
  let lines = addLine([], { productId: 'chaussettes-rs100', name: 'Chaussettes', price: 3.99, currency: 'EUR', size: '39/42', color: 'blanc', image: 'x.jpg' }, 2);
  lines = addLine(lines, { productId: 'velo-gravel', name: 'Vélo', price: 1149.99, currency: 'EUR', size: 'M', color: 'beige' }, 1);
  const order = buildOrder(lines, validateCheckout(good).values, 'ZE-TEST');
  assert.equal(order.count, 3);
  assert.equal(order.total, 3.99 * 2 + 1149.99);
  assert.deepEqual(order.items.map((l) => [l.name, l.size, l.color, l.qty]), [['Chaussettes', '39/42', 'blanc', 2], ['Vélo', 'M', 'beige', 1]]);
  lines[0].qty = 99; // the cart changing afterwards must not alter the confirmed order
  assert.equal(order.items[0].qty, 2);
  assert.equal(order.delivery.method, 'home');
  assert.equal('card' in order || 'payment' in order, false, 'no payment data');
});

test('i18n: every checkout label exists in French', async () => {
  const fr = JSON.parse(await readFile(new URL('../i18n/fr.json', import.meta.url), 'utf8'));
  const src = await readFile(new URL('../js/core/checkoutView.js', import.meta.url), 'utf8');
  const keys = new Set([...src.matchAll(/'(checkout\.[\w.]+)'/g)].map((m) => m[1]));
  for (const f of FIELDS) keys.add(`checkout.f.${f}`);
  for (const m of DELIVERY_METHODS) { keys.add(`checkout.m.${m}`); keys.add(`checkout.m.${m}.hint`); }
  const all = validateCheckout({ email: 'x', phone: '1', postalCode: '1' }).errors;
  for (const [k, c] of Object.entries({ ...validateCheckout({}).errors, ...all })) keys.add(`checkout.err.${k}.${c}`);
  for (const k of keys) assert.ok(typeof fr[k] === 'string' && fr[k].length, k);
});
