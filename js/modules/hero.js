/** Product hero: gallery, name, source badge, description, price, main action. Always shown. */
import { el, fmtPrice, uniqueId } from '../core/dom.js';
import { productVisual } from './visuals.js';
import { sourceBadge } from './badges.js';

/** Official photos (per colour) when provided, otherwise the SVG illustration. */
function gallery(p, t, loc, onColor = () => {}) {
  const colors = (p.colors || []).filter((c) => Array.isArray(c.images) && c.images.length);
  if (!colors.length) return el('div', { class: 'hero-visual' }, productVisual(p.visual));

  const name = loc(p.name);
  const main = el('img', { class: 'hero-img', alt: '', decoding: 'async' });
  const thumbs = el('div', { class: 'hero-thumbs' });
  const colorLabel = el('p', { class: 'hero-color' });

  const showImage = (color, i) => {
    main.src = color.images[i];
    main.alt = t('hero.imgAlt', { name, color: color.label, n: i + 1, total: color.images.length });
    thumbs.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
  };
  const showColor = (color) => {
    colorLabel.textContent = t('hero.color', { color: color.label });
    thumbs.replaceChildren(...color.images.map((src, i) => el('button', {
      type: 'button', class: 'hero-thumb', 'aria-label': t('hero.thumb', { n: i + 1 }),
      onclick: () => showImage(color, i),
    }, el('img', { src, alt: '', loading: 'lazy', decoding: 'async' }))));
    swatches?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === color.label)));
    showImage(color, 0);
    onColor(color);
  };

  const swatches = colors.length > 1
    ? el('div', { class: 'hero-swatches', role: 'group', 'aria-label': t('hero.colors') },
        ...colors.map((c) => el('button', {
          type: 'button', class: 'swatch', 'data-color': c.label, title: c.label,
          'aria-label': c.label, style: `background:${c.hex || '#ccc'}`,
          onclick: () => showColor(c),
        })))
    : null;

  showColor(colors[0]);
  return el('div', { class: 'hero-visual hero-gallery' }, main, colorLabel, swatches, thumbs);
}

export default {
  id: 'hero',
  slot: 'hero',
  relevance: () => ({ score: 100, reason: 'Identité du produit : toujours affichée.' }),
  canRender: () => true,

  render(p, { t, loc, announce, addToCart }) {
    // Current choice, read by the "Ajouter au panier" button.
    const sel = { color: null, size: null };
    const sizes = (p.sizeChart || p.geometry?.sizes || []).map((s) => s.label);
    const sizeId = uniqueId('hero-size');
    const sizeErrId = uniqueId('hero-size-err');
    const sizeErr = el('p', { id: sizeErrId, class: 'field-error', 'aria-live': 'polite' });
    const sizeSelect = sizes.length ? el('select', {
      id: sizeId, 'aria-describedby': sizeErrId,
      onchange: (e) => { sel.size = e.target.value || null; sizeErr.textContent = ''; sizeSelect.removeAttribute('aria-invalid'); },
    }, el('option', { value: '' }, t('hero.sizeChoose')), ...sizes.map((s) => el('option', { value: s }, s))) : null;
    const sizeField = sizeSelect
      ? el('div', { class: 'field hero-size' }, el('label', { for: sizeId }, t('hero.size')), sizeSelect, sizeErr)
      : null;

    const onAdd = () => {
      if (sizeSelect && !sel.size) {
        sizeErr.textContent = t('hero.sizeRequired');
        sizeSelect.setAttribute('aria-invalid', 'true');
        sizeSelect.focus();
        return;
      }
      if (typeof addToCart !== 'function') {
        console.error('[caméléon] addToCart absent du contexte : le panier n’est pas initialisé.');
        sizeErr.textContent = t('cart.unavailable');
        return;
      }
      addToCart({
        productId: p.id, name: loc(p.name), price: p.price, currency: p.currency || 'EUR',
        image: sel.color?.images?.[0] || null, color: sel.color?.label || null, size: sel.size,
      });
    };

    const hasPrev = typeof p.previousPrice === 'number' && p.previousPrice > p.price;
    const price = typeof p.price === 'number'
      ? el('p', { class: 'hero-price' },
          fmtPrice(p.price, p.currency),
          hasPrev ? el('s', { class: 'hero-prev' }, ' ', el('span', { class: 'sr-only' }, t('hero.prev')), fmtPrice(p.previousPrice, p.currency)) : null)
      : null;
    const rating = p.reviews
      ? el('p', { class: 'hero-rating' }, t('hero.rating', {
          rating: p.reviews.rating.toLocaleString('fr-FR'), count: p.reviews.count.toLocaleString('fr-FR') }))
      : null;
    const benefits = Array.isArray(p.benefits) && p.benefits.length
      ? el('ul', { class: 'hero-benefits' }, ...p.benefits.map((b) =>
          el('li', {}, el('strong', {}, loc(b.label)), ' : ', loc(b.value))))
      : null;

    return el('div', { class: 'hero' },
      gallery(p, t, loc, (c) => { sel.color = c; }),
      el('div', { class: 'hero-text' },
        // Official products: badge + brand. Non-official: no badge here (transparency kept by hero-note below).
        p.source === 'official' ? el('p', { class: 'hero-kicker' }, sourceBadge(p.source, t), p.brand ? ` · ${p.brand}` : '') : null,
        el('h1', { id: 'product-title', tabindex: '-1' }, loc(p.name)),
        rating,
        p.description ? el('p', { class: 'hero-desc' }, loc(p.description)) : null,
        price,
        benefits,
        sizeField,
        el('button', { type: 'button', class: 'btn btn-primary', onclick: onAdd }, t('hero.add')),
        p.sourceNote ? el('p', { class: 'hero-note' }, loc(p.sourceNote)) : null,
      ),
    );
  },
};
