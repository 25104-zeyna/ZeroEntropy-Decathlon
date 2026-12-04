/**
 * Caméléon — Checkout rules (pure, no DOM).
 * FRONT-END DEMONSTRATION ONLY: no payment, no card data, nothing is sent.
 * Delivery methods carry no price: the project has no real Decathlon
 * delivery offer, so none is invented. Order total = cart total.
 */
import { cartTotal } from './cart.js';

export const DELIVERY_METHODS = ['home', 'relay', 'store'];

export const FIELDS = ['fullName', 'email', 'phone', 'address', 'city', 'postalCode'];

const clean = (v) => String(v ?? '').trim();

/** form → { ok, errors: { field: errorCode } }  (codes are translated by the view) */
export function validateCheckout(form = {}) {
  const f = Object.fromEntries([...FIELDS, 'delivery'].map((k) => [k, clean(form[k])]));
  const errors = {};
  if (f.fullName.length < 2) errors.fullName = 'required';
  if (!f.email) errors.email = 'required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) errors.email = 'invalid';
  const digits = f.phone.replace(/[\s.\-()]/g, '');
  if (!f.phone) errors.phone = 'required';
  else if (!/^\+?\d{8,15}$/.test(digits)) errors.phone = 'invalid';
  if (f.address.length < 5) errors.address = 'required';
  if (f.city.length < 2) errors.city = 'required';
  if (!f.postalCode) errors.postalCode = 'required';
  else if (!/^\d{5}$/.test(f.postalCode)) errors.postalCode = 'invalid';
  if (!DELIVERY_METHODS.includes(f.delivery)) errors.delivery = 'required';
  return { ok: Object.keys(errors).length === 0, errors, values: f };
}

/** Demonstration order reference, e.g. "ZE-20261203-K7Q2M9". */
export function orderRef(now = new Date(), rand = Math.random) {
  const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I: easy to read aloud
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(rand() * alphabet.length) % alphabet.length];
  return `ZE-${d}-${code}`;
}

/** Immutable snapshot of the confirmed order (the cart is cleared afterwards). */
export function buildOrder(lines, values, ref, now = new Date()) {
  const items = lines.map((l) => ({ ...l }));
  return {
    ref,
    date: now.toISOString(),
    items,
    count: items.reduce((n, l) => n + l.qty, 0),
    total: cartTotal(items),
    currency: items[0]?.currency || 'EUR',
    customer: { fullName: values.fullName, email: values.email, phone: values.phone },
    delivery: { method: values.delivery, address: values.address, city: values.city, postalCode: values.postalCode },
  };
}
