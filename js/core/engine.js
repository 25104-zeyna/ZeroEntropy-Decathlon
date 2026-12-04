/**
 * Caméléon — Product DNA engine (pure, no DOM).
 *
 *   product.dna + module catalog (+ user profile) ──► blueprint
 *
 * The engine never looks at the product category name. It decides from
 * the DNA (complexity, decision type, fit-critical, serviceable…) and from
 * which data the product actually provides. A new product category needs
 * a JSON file, not new code.
 *
 * Every module declares:
 *   id, slot ('hero' | 'main')
 *   relevance(dna, product, user) → {score, reason} | null   (does it make sense?)
 *   canRender(product)            → boolean                  (is the data there?)
 *
 * Every decision is returned with a human-readable reason, so the
 * interface can explain itself ("Pourquoi je vois ça ?").
 */

const SLOT_ORDER = { hero: 0, main: 1 };

/** Global page shape from DNA. */
export function shapeFromDna(dna) {
  const c = dna.complexity;
  if (c <= 2) {
    return {
      theme: 'simple', layout: 'compact',
      reason: `Complexité ${c}/5 : page courte et visuelle, décision rapide.`,
    };
  }
  if (c >= 4) {
    return {
      theme: 'technical', layout: 'layered',
      reason: `Complexité ${c}/5 : page détaillée, organisée en sections avec sommaire.`,
    };
  }
  return {
    theme: 'balanced', layout: 'layered',
    reason: `Complexité ${c}/5 : page intermédiaire, sections essentielles.`,
  };
}

/**
 * @param {object} product  validated product
 * @param {object[]} modules module definitions
 * @param {object} user     user profile (mission, level) — used from Phase 3
 */
export function buildBlueprint(product, modules, user = {}) {
  const dna = product.dna;
  const shape = shapeFromDna(dna);
  const reasons = [{ target: 'page', text: shape.reason }];
  const selected = [];
  const skipped = [];

  for (const m of modules) {
    let rel = null;
    try { rel = m.relevance(dna, product, user); } catch { rel = null; }
    if (!rel) {
      skipped.push({ id: m.id, why: 'not-relevant' });
      continue;
    }
    let ready = false;
    try { ready = Boolean(m.canRender(product)); } catch { ready = false; }
    if (!ready) {
      skipped.push({ id: m.id, why: 'missing-data' });
      continue;
    }
    selected.push({ id: m.id, slot: m.slot, score: rel.score });
    reasons.push({ target: m.id, text: rel.reason });
  }

  selected.sort((a, b) =>
    (SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]) || (b.score - a.score));

  return {
    productId: product.id,
    theme: shape.theme,
    layout: shape.layout,
    modules: selected,
    skipped,
    reasons,
  };
}
