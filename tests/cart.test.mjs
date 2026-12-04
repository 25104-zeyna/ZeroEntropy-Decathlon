import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLine, setQty, removeLine, countItems, cartTotal, loadCart, saveCart, STORAGE_KEY } from '../js/core/cart.js';

const sock = { productId: 'chaussettes-rs100', name: 'RS 100', price: 3.99, currency: 'EUR', color: 'noir fumé', size: '39/42', image: null };
const bike = { productId: 'velo-gravel', name: 'GRVL AF', price: 1149.99, currency: 'EUR', color: 'beige crème', size: 'M', image: null };

test('adding the same product/colour/size merges, a new size makes a new line', () => {
  let c = addLine([], sock);
  c = addLine(c, sock);
  assert.equal(c.length, 1);
  assert.equal(c[0].qty, 2);
  c = addLine(c, { ...sock, size: '43/46' });
  assert.equal(c.length, 2);
});

test('increase, decrease to zero removes, remove', () => {
  let c = addLine(addLine([], sock), bike);
  const k = c[0].key;
  c = setQty(c, k, 3);
  assert.equal(c[0].qty, 3);
  c = setQty(c, k, 0);
  assert.equal(c.length, 1);
  c = removeLine(c, c[0].key);
  assert.deepEqual(c, []);
});

test('count and total', () => {
  const c = setQty(addLine(addLine([], sock), bike), addLine([], sock)[0].key, 2);
  assert.equal(countItems(c), 3);
  assert.equal(cartTotal(c), 1157.97);
});

test('localStorage round trip, broken data ignored', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const c = addLine([], sock);
  saveCart(c, storage);
  assert.deepEqual(loadCart(storage), c);
  mem.set(STORAGE_KEY, '{oops');
  assert.deepEqual(loadCart(storage), []);
  mem.set(STORAGE_KEY, JSON.stringify([{ key: 'x', qty: -1 }]));
  assert.deepEqual(loadCart(storage), []);
});
