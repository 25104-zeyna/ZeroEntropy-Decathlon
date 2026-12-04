/**
 * Caméléon — Checkout & order confirmation (front-end demonstration).
 * Extends the existing cart: adds one button under the cart total, then a
 * modal dialog with two steps (form → confirmation). Uses the cart's own
 * data (getCart) and clears it only after a valid confirmation (clearCart).
 */
import { el, fmtPrice } from './dom.js';
import { getCart, closeCart, clearCart, onCartChange } from './cartView.js';
import { cartTotal } from './cart.js';
import { DELIVERY_METHODS, validateCheckout, orderRef, buildOrder } from './checkout.js';

let t = (k) => k;
let announce = () => {};
let dialog; let panel; let button; let lastFocus = null;

/* ---------- Order summary (shared by both steps) ---------- */
function summary(items, total, currency) {
  return el('div', { class: 'co-summary' },
    el('ul', { class: 'co-items' }, ...items.map((l) => el('li', { class: 'co-item' },
      l.image ? el('img', { class: 'co-img', src: l.image, alt: '', loading: 'lazy' }) : el('span', { class: 'co-img' }),
      el('div', { class: 'co-info' },
        el('p', { class: 'co-name' }, l.name),
        el('p', { class: 'co-meta' }, [
          l.size ? t('cart.size', { size: l.size }) : null,
          l.color ? t('cart.color', { color: l.color }) : null,
          t('checkout.qty', { qty: l.qty }),
        ].filter(Boolean).join(' · '))),
      el('p', { class: 'co-price' }, fmtPrice(l.price * l.qty, l.currency))))),
    el('p', { class: 'co-delivery-fee' }, t('checkout.deliveryFee')),
    el('p', { class: 'co-total' }, t('checkout.total', { total: fmtPrice(total, currency) })));
}

/* ---------- Step 1: form ---------- */
function field(name, type, autocomplete, extra = {}) {
  const id = `co-${name}`;
  return el('div', { class: 'field co-field' },
    el('label', { for: id }, t(`checkout.f.${name}`), el('span', { class: 'co-req', 'aria-hidden': 'true' }, ' *')),
    el('input', { id, name, type, autocomplete, required: true, 'aria-describedby': `${id}-err`, ...extra }),
    el('p', { class: 'field-error', id: `${id}-err` }));
}

function showForm() {
  const lines = getCart();
  const currency = lines[0]?.currency || 'EUR';
  const errorSummary = el('div', { class: 'co-errors', role: 'alert', tabindex: '-1', hidden: true });
  const form = el('form', { class: 'co-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); submit(form, errorSummary); } },
    el('fieldset', { class: 'co-group' },
      el('legend', {}, t('checkout.customer')),
      field('fullName', 'text', 'name'),
      field('email', 'email', 'email', { inputmode: 'email' }),
      field('phone', 'tel', 'tel', { inputmode: 'tel' })),
    el('fieldset', { class: 'co-group' },
      el('legend', {}, t('checkout.address')),
      field('address', 'text', 'street-address'),
      el('div', { class: 'co-row' },
        field('postalCode', 'text', 'postal-code', { inputmode: 'numeric', maxlength: '5' }),
        field('city', 'text', 'address-level2'))),
    el('fieldset', { class: 'co-group co-methods', 'aria-describedby': 'co-delivery-err' },
      el('legend', {}, t('checkout.delivery'), el('span', { class: 'co-req', 'aria-hidden': 'true' }, ' *')),
      ...DELIVERY_METHODS.map((m) => el('div', { class: 'co-method' },
        el('input', { type: 'radio', name: 'delivery', id: `co-delivery-${m}`, value: m }),
        el('label', { for: `co-delivery-${m}` },
          el('strong', {}, t(`checkout.m.${m}`)), el('span', {}, t(`checkout.m.${m}.hint`))))),
      el('p', { class: 'field-error', id: 'co-delivery-err' })),
    el('section', { class: 'co-group', 'aria-labelledby': 'co-sum-title' },
      el('h3', { id: 'co-sum-title' }, t('checkout.summary')),
      summary(lines, cartTotal(lines), currency)),
    el('p', { class: 'co-demo' }, t('checkout.demo')),
    errorSummary,
    el('div', { class: 'co-actions' },
      el('button', { type: 'button', class: 'btn co-back', onclick: () => close({ reopenCart: true }) }, t('checkout.back')),
      el('button', { type: 'submit', class: 'btn btn-primary co-confirm' }, t('checkout.confirm'))));

  panel.replaceChildren(head(t('checkout.title')), form);
  form.querySelector('input').focus();
}

function submit(form, errorSummary) {
  const lines = getCart();
  if (!lines.length) { close(); return; }
  const data = Object.fromEntries(new FormData(form));
  const { ok, errors, values } = validateCheckout(data);

  // Reset then show per-field errors (text + aria-invalid, not colour alone).
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  form.querySelectorAll('.field-error').forEach((n) => { n.textContent = ''; });
  for (const [k, code] of Object.entries(errors)) {
    const err = form.querySelector(`#co-${k}-err`);
    if (err) err.textContent = t(`checkout.err.${k}.${code}`);
    if (k === 'delivery') form.querySelector('.co-methods').setAttribute('aria-invalid', 'true');
    else form.querySelector(`#co-${k}`)?.setAttribute('aria-invalid', 'true');
  }
  if (!ok) {
    const n = Object.keys(errors).length;
    errorSummary.hidden = false;
    errorSummary.textContent = t('checkout.err.summary', { n });
    const first = Object.keys(errors)[0];
    (first === 'delivery' ? form.querySelector('input[name="delivery"]') : form.querySelector(`#co-${first}`))?.focus();
    return;
  }
  const order = buildOrder(lines, values, orderRef());
  clearCart(); // only after a valid confirmation
  showSuccess(order);
}

/* ---------- Step 2: confirmation ---------- */
function showSuccess(order) {
  const title = el('h2', { id: 'co-title', tabindex: '-1', class: 'co-success-title' }, t('checkout.success'));
  panel.replaceChildren(
    el('div', { class: 'co-success' },
      el('div', { class: 'co-check', 'aria-hidden': 'true' }, '✓'),
      title,
      el('p', { class: 'co-ref' }, t('checkout.ref'), ' ', el('strong', {}, order.ref)),
      el('p', { class: 'co-demo' }, t('checkout.refDemo')),
      el('dl', { class: 'co-recap' },
        el('dt', {}, t('checkout.recap.to')), el('dd', {}, order.customer.fullName),
        el('dt', {}, t('checkout.recap.delivery')), el('dd', {}, t(`checkout.m.${order.delivery.method}`)),
        el('dt', {}, t('checkout.recap.address')), el('dd', {}, `${order.delivery.address}, ${order.delivery.postalCode} ${order.delivery.city}`),
        el('dt', {}, t('checkout.recap.contact')), el('dd', {}, `${order.customer.email} · ${order.customer.phone}`)),
      el('h3', {}, t('checkout.summary')),
      summary(order.items, order.total, order.currency),
      el('button', { type: 'button', class: 'btn btn-primary co-continue', onclick: () => close() }, t('checkout.continue'))));
  title.focus();
  announce(t('checkout.successAnnounce', { ref: order.ref }));
}

/* ---------- Dialog ---------- */
function head(title) {
  return el('div', { class: 'co-head' },
    el('h2', { id: 'co-title' }, title),
    el('button', { type: 'button', class: 'cart-close', 'aria-label': t('checkout.close'), onclick: () => close() }, '×'));
}

function open() {
  if (!getCart().length) return;
  lastFocus = document.getElementById('cart-toggle');
  closeCart();
  dialog.hidden = false;
  document.body.classList.add('checkout-is-open');
  showForm();
}

function close({ reopenCart = false } = {}) {
  if (dialog.hidden) return;
  dialog.hidden = true;
  document.body.classList.remove('checkout-is-open');
  if (reopenCart) document.getElementById('cart-toggle')?.click();
  else (lastFocus && document.contains(lastFocus) ? lastFocus : document.getElementById('cart-toggle'))?.focus();
}

/** Keep Tab inside the dialog; Escape closes it. */
function onKey(e) {
  if (dialog.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); close(); return; }
  if (e.key !== 'Tab') return;
  const f = [...panel.querySelectorAll('button, input, [tabindex="0"]')].filter((n) => !n.disabled && n.offsetParent !== null);
  if (!f.length) return;
  const first = f[0]; const last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

export function initCheckout(ctx) {
  ({ t, announce } = ctx);
  const foot = document.querySelector('#cart-drawer .cart-foot');
  if (!foot) return;
  button = el('button', { type: 'button', class: 'btn btn-primary co-start', onclick: open }, t('checkout.start'));
  foot.append(button);
  const sync = (lines) => { button.hidden = !lines.length; };
  sync(getCart());
  onCartChange(sync);

  panel = el('div', { class: 'co-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'co-title' });
  dialog = el('div', { class: 'co-dialog', hidden: true }, el('div', { class: 'co-backdrop', onclick: () => close() }), panel);
  document.body.append(dialog);
  document.addEventListener('keydown', onKey);
}
