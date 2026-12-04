/**
 * Caméléon — Cart logic.
 * Pure functions on a list of lines + a small localStorage wrapper.
 * A line is unique per product × colour × size.
 * line: {key, productId, name, image, price, currency, color, size, qty}
 */
export const STORAGE_KEY = 'cameleon.cart.v1';
export const MAX_QTY = 99;

export const lineKey = (productId, color, size) => `${productId}|${color ?? ''}|${size ?? ''}`;

/** Pure: add a line (or increase the existing one). Returns a new list. */
export function addLine(lines, item, qty = 1) {
  const key = lineKey(item.productId, item.color, item.size);
  const found = lines.find((l) => l.key === key);
  if (found) return setQty(lines, key, found.qty + qty);
  return [...lines, { ...item, key, qty: Math.min(Math.max(1, qty), MAX_QTY) }];
}

/** Pure: set quantity; 0 or less removes the line. */
export function setQty(lines, key, qty) {
  if (qty <= 0) return removeLine(lines, key);
  return lines.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, MAX_QTY) } : l));
}

export const removeLine = (lines, key) => lines.filter((l) => l.key !== key);
export const countItems = (lines) => lines.reduce((n, l) => n + l.qty, 0);
/** Pure: total in cents-safe rounding. */
export const cartTotal = (lines) => Math.round(lines.reduce((s, l) => s + l.price * l.qty * 100, 0)) / 100;

/** Keep only well-formed lines (storage may be old or edited by hand). */
export function sanitize(data) {
  if (!Array.isArray(data)) return [];
  return data.filter((l) => l && typeof l.key === 'string' && typeof l.price === 'number'
    && Number.isInteger(l.qty) && l.qty > 0 && typeof l.name === 'string');
}

export function loadCart(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]')); } catch { return []; }
}

export function saveCart(lines, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(lines)); } catch { /* private mode / full: cart stays in memory */ }
}
