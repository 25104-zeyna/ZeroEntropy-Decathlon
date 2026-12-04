/**
 * Caméléon — Text read aloud for a product (pure).
 * Only real product data: name, source, description, key benefits, price.
 * Level 4 passes the knowledge profile's adapted content as `extra`.
 */
export function productSpeechText(p, { t, loc }, extra = []) {
  if (!p) return '';
  const end = (s) => (/[.!?…]$/.test(s) ? s : `${s}.`);
  const parts = [end(loc(p.name))];
  if (p.source === 'illustrative') parts.push(end(t('speech.illustrative')));
  if (p.description) parts.push(end(loc(p.description)));
  for (const s of extra) if (s) parts.push(end(s));
  if (!extra.length && Array.isArray(p.benefits)) {
    for (const b of p.benefits) parts.push(end(`${loc(b.label)} : ${loc(b.value)}`));
  }
  if (typeof p.price === 'number') {
    parts.push(end(t('speech.price', { price: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: p.currency || 'EUR' }).format(p.price) })));
  }
  return parts.join(' ');
}
