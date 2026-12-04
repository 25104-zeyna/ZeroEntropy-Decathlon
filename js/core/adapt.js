/**
 * Caméléon — Contextual adaptation engine (pure, no DOM, no network).
 *
 *   product data + knowledge level (+ selected terrain) ──► adapted view
 *
 * This is LOCAL, RULE-BASED adaptation of existing data — not an AI model.
 * It never writes product facts: every product statement it returns is
 * copied from the product file. The only added text is the general
 * glossary (data/glossary.json), tagged basis:"general".
 *
 * Future LLM integration: an adapter with the same signature as
 * adaptProduct() could call a secure server endpoint (never a key in the
 * browser) and must return the same shape. Nothing calls a network here.
 */

const basisOf = (p) => (p.source === 'illustrative' ? 'fictional' : 'official');

/** All product text the glossary may match against (labels and values). */
function productCorpus(p, loc) {
  const parts = [loc(p.name), loc(p.description), loc(p.designedFor), ...(p.dna?.usage || [])];
  for (const b of p.benefits || []) parts.push(loc(b.label), loc(b.value));
  for (const g of p.specs || []) for (const it of g.items || []) parts.push(loc(it.label), loc(it.value));
  for (const m of p.materials || []) parts.push(loc(m.name), loc(m.benefit));
  for (const tr of p.terrains || []) parts.push(loc(tr.text), ...(tr.features || []).map(loc));
  return parts.filter(Boolean).join(' \n ');
}

/** Glossary entries whose patterns appear in `text` (and whose category, if any, matches). */
export function findTerms(text, glossary, category) {
  const out = [];
  for (const g of glossary?.terms || []) {
    if (g.category && g.category !== category) continue;
    let hit = false;
    for (const m of g.match || []) {
      try { if (new RegExp(m, 'iu').test(text)) { hit = true; break; } } catch { /* bad pattern: ignore */ }
    }
    if (hit) out.push({ id: g.id, term: g.term, def: g.def, basis: 'general' });
  }
  return out;
}

/** Expert detail groups, from whatever structured data the product has. */
function expertGroups(p, loc, t) {
  const groups = [];
  for (const g of p.specs || []) {
    const items = (g.items || []).map((it) => ({ label: loc(it.label), value: loc(it.value) })).filter((it) => it.label && it.value);
    if (items.length) groups.push({ title: loc(g.group), items });
  }
  if (Array.isArray(p.materials) && p.materials.length) {
    groups.push({ title: t('adapt.materials'), items: p.materials.map((m) => ({
      label: loc(m.name),
      value: [typeof m.share === 'number' ? `${m.share} %` : null, loc(m.benefit) || null].filter(Boolean).join(' — ') || '—',
    })) });
  }
  const sizes = p.sizeChart || p.geometry?.sizes;
  if (Array.isArray(sizes) && sizes.length) {
    groups.push({ title: t('adapt.sizes'), items: sizes.map((s) => ({
      label: s.label,
      value: s.riderHeight ? t('adapt.riderHeight', { min: s.riderHeight[0], max: s.riderHeight[1] })
        : (typeof s.min === 'number' ? t('adapt.shoeSize', { min: s.min, max: s.max }) : '—'),
    })) });
  }
  if (Array.isArray(p.packs) && p.packs.length) {
    groups.push({ title: t('adapt.packs'), items: p.packs.map((k) => ({ label: t('adapt.packQty', { qty: k.qty }), value: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: p.currency || 'EUR' }).format(k.price) })) });
  }
  return groups;
}

/**
 * @param {object} p        validated product
 * @param {'beginner'|'expert'} level
 * @param {{loc:Function, t:Function, glossary?:object, terrainId?:string}} opts
 */
export function adaptProduct(p, level, { loc, t, glossary = null, terrainId = null }) {
  if (!p) return null;
  const isExpert = level === 'expert';
  const basis = basisOf(p);
  const benefits = (p.benefits || []).filter((b) => loc(b.label) && loc(b.value));
  const usage = p.dna?.usage || [];
  const terrainLabels = (p.terrains || []).map((tr) => loc(tr.label)).filter(Boolean);
  const terms = isExpert ? [] : findTerms(productCorpus(p, loc), glossary, p.category);

  // Practical hints derived from DNA flags (interface guidance, not product claims).
  const hints = [];
  if (!isExpert) {
    if (p.dna?.fitCritical) hints.push(t('adapt.hint.fit'));
    if (p.dna?.serviceable) hints.push(t('adapt.hint.serviceable'));
    if (p.dna?.secondLife) hints.push(t('adapt.hint.secondLife'));
  }

  const terrainSrc = (p.terrains || []).find((tr) => tr.id === terrainId) || null;
  let terrain = null;
  if (terrainSrc) {
    const features = (terrainSrc.features || []).map(loc).filter(Boolean);
    terrain = {
      id: terrainSrc.id, label: loc(terrainSrc.label), text: loc(terrainSrc.text), features,
      terms: isExpert ? [] : findTerms([loc(terrainSrc.text), ...features].join(' \n '), glossary, p.category),
    };
  }

  const view = {
    level: isExpert ? 'expert' : 'beginner',
    basis,
    lead: isExpert ? loc(p.description) : (loc(p.designedFor) || loc(p.description)),
    // Beginner: benefit in plain words first (the official value text), label as a heading.
    // Expert: label → precise value, plus every structured detail group.
    points: benefits.map((b) => ({ label: loc(b.label), value: loc(b.value), basis })),
    usage,
    terrainLabels,
    hints,
    terms,
    groups: isExpert ? expertGroups(p, loc, t) : [],
    terrain,
    missing: [],
  };
  if (!view.lead) view.missing.push('description');
  if (!benefits.length) view.missing.push('benefits');
  if (isExpert && !view.groups.length) view.missing.push('details');

  view.speech = speechParts(view, t);
  return view;
}

/** Sentences for the audio description, matching what the profile displays. */
function speechParts(v, t) {
  const out = [];
  if (v.lead) out.push(v.lead);
  for (const pt of v.points) out.push(`${pt.label} : ${pt.value}`);
  if (v.level === 'beginner') {
    if (v.usage.length) out.push(t('adapt.speech.usage', { list: v.usage.join(', ') }));
    out.push(...v.hints);
    for (const tm of v.terms.slice(0, 4)) out.push(`${tm.term} : ${tm.def}`);
  } else {
    for (const g of v.groups.slice(0, 3)) out.push(`${g.title} : ${g.items.map((it) => `${it.label}, ${it.value}`).join(' ; ')}`);
  }
  if (v.terrain) out.push(t('adapt.speech.terrain', { label: v.terrain.label }), v.terrain.text);
  return out.filter(Boolean);
}
