/**
 * Caméléon — Cart drawer + header counter.
 * Owns the cart state in memory, mirrors it to localStorage,
 * and re-renders the drawer and the counter on every change.
 */
import { el, fmtPrice } from './dom.js';
import { addLine, setQty, removeLine, countItems, cartTotal, loadCart, saveCart } from './cart.js';

let lines = [];
let t = (k) => k;
let announce = () => {};
let drawer; let list; let totalEl; let counter; let toggle; let lastFocus = null;
const cartListeners = new Set(); // added for checkout: notified after every render

function commit(next) {
  lines = next;
  saveCart(lines);
  render();
}

function render() {
  const n = countItems(lines);
  counter.textContent = String(n);
  counter.hidden = n === 0;
  toggle.setAttribute('aria-label', t('cart.open', { n }));

  if (!lines.length) {
    list.replaceChildren(el('p', { class: 'cart-empty' }, t('cart.empty')));
  } else {
    list.replaceChildren(el('ul', { class: 'cart-lines' }, ...lines.map((l) => el('li', { class: 'cart-line' },
      l.image ? el('img', { class: 'cart-img', src: l.image, alt: '', loading: 'lazy' }) : el('span', { class: 'cart-img' }),
      el('div', { class: 'cart-info' },
        el('p', { class: 'cart-name' }, l.name),
        el('p', { class: 'cart-meta' }, [
          l.size ? t('cart.size', { size: l.size }) : null,
          l.color ? t('cart.color', { color: l.color }) : null,
        ].filter(Boolean).join(' · ')),
        el('p', { class: 'cart-price' }, fmtPrice(l.price, l.currency)),
        el('div', { class: 'cart-qty', role: 'group', 'aria-label': t('cart.qtyOf', { name: l.name }) },
          el('button', { type: 'button', class: 'qty-btn', 'aria-label': t('cart.dec'),
            onclick: () => commit(setQty(lines, l.key, l.qty - 1)) }, '−'),
          el('span', { class: 'qty-val', 'aria-live': 'polite' }, String(l.qty)),
          el('button', { type: 'button', class: 'qty-btn', 'aria-label': t('cart.inc'),
            onclick: () => commit(setQty(lines, l.key, l.qty + 1)) }, '+'),
          el('button', { type: 'button', class: 'cart-remove',
            onclick: () => { commit(removeLine(lines, l.key)); announce(t('cart.removed', { name: l.name })); } },
            t('cart.remove')),
        ),
      ),
    ))));
  }
  const cur = lines[0]?.currency || 'EUR';
  totalEl.textContent = t('cart.total', { total: fmtPrice(cartTotal(lines), cur) });
  cartListeners.forEach((fn) => fn(lines));
}

export function openCart() {
  lastFocus = document.activeElement;
  drawer.hidden = false;
  document.body.classList.add('cart-is-open');
  toggle.setAttribute('aria-expanded', 'true');
  drawer.querySelector('.cart-close').focus();
}

export function closeCart() {
  if (drawer.hidden) return;
  drawer.hidden = true;
  document.body.classList.remove('cart-is-open');
  toggle.setAttribute('aria-expanded', 'false');
  (lastFocus && document.contains(lastFocus) ? lastFocus : toggle).focus();
}

/** Add an item and show the drawer. item: {productId,name,image,price,currency,color,size} */
export function addToCart(item, qty = 1) {
  commit(addLine(lines, item, qty));
  announce(t('cart.added', { name: item.name }));
  openCart();
}

export const getCart = () => lines;

/* ---------- Added for checkout (js/core/checkoutView.js) ---------- */
/** Subscribe to cart changes; returns an unsubscribe function. */
export function onCartChange(fn) { cartListeners.add(fn); return () => cartListeners.delete(fn); }
/** Empty the cart (after a confirmed order): memory, localStorage, drawer and counter stay in sync. */
export function clearCart() { commit([]); }

export function initCart(ctx) {
  ({ t, announce } = ctx);
  toggle = document.getElementById('cart-toggle');
  counter = document.getElementById('cart-count');
  drawer = document.getElementById('cart-drawer');

  list = el('div', { class: 'cart-body' });
  totalEl = el('p', { class: 'cart-total', 'aria-live': 'polite' });
  drawer.replaceChildren(
    el('div', { class: 'cart-backdrop', onclick: closeCart }),
    el('div', { class: 'cart-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cart-title' },
      el('div', { class: 'cart-head' },
        el('h2', { id: 'cart-title' }, t('cart.title')),
        el('button', { type: 'button', class: 'cart-close', 'aria-label': t('cart.close'), onclick: closeCart }, '×')),
      list,
      el('div', { class: 'cart-foot' }, totalEl)),
  );
  toggle.addEventListener('click', () => (drawer.hidden ? openCart() : closeCart()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
  // Another tab changed the cart → stay in sync.
  window.addEventListener('storage', (e) => { if (e.key === 'cameleon.cart.v1') { lines = loadCart(); render(); } });

  lines = loadCart();
  render();
}
