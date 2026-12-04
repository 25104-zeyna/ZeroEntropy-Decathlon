/**
 * Caméléon — Product data validation (pure functions, no DOM).
 *
 * Two levels of problems:
 *  - errors   : the product cannot be displayed (missing id, name, DNA…)
 *  - warnings : something is wrong or missing, the page still renders
 *               and the affected modules simply hide themselves.
 *
 * Validation never throws: it always returns a report.
 */

export const SOURCES = ['official', 'illustrative'];
export const DECISIONS = ['impulse', 'considered', 'investment'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyStr = (v) => typeof v === 'string' && v.trim() !== '';

/** A localized text is either a string or {fr: "...", en: "..."} with a fr value. */
export function isLocalized(v) {
  return isNonEmptyStr(v) || (isObj(v) && isNonEmptyStr(v.fr));
}

/** Validate product DNA — the input of the adaptive engine. */
export function validateDna(dna, errors, warnings) {
  if (!isObj(dna)) {
    errors.push('dna manquant ou invalide');
    return;
  }
  if (!Number.isInteger(dna.complexity) || dna.complexity < 1 || dna.complexity > 5) {
    errors.push('dna.complexity doit être un entier de 1 à 5');
  }
  if (dna.decision !== undefined && !DECISIONS.includes(dna.decision)) {
    warnings.push(`dna.decision inconnu "${dna.decision}" (attendu : ${DECISIONS.join(', ')})`);
  }
  for (const flag of ['fitCritical', 'serviceable', 'secondLife']) {
    if (dna[flag] !== undefined && typeof dna[flag] !== 'boolean') {
      warnings.push(`dna.${flag} doit être un booléen`);
    }
  }
  if (dna.usage !== undefined && !Array.isArray(dna.usage)) {
    warnings.push('dna.usage doit être une liste');
  }
}

/**
 * Validate a full product record.
 * @returns {{ok: boolean, errors: string[], warnings: string[]}}
 */
export function validateProduct(p) {
  const errors = [];
  const warnings = [];

  if (!isObj(p)) {
    return { ok: false, errors: ['le produit n’est pas un objet JSON'], warnings };
  }
  if (!isNonEmptyStr(p.id)) errors.push('id manquant');
  else if (!/^[a-z0-9-]+$/.test(p.id)) errors.push(`id "${p.id}" invalide (a-z, 0-9, tirets)`);

  if (!isLocalized(p.name)) errors.push('name manquant (texte ou {fr})');
  if (!isNonEmptyStr(p.category)) errors.push('category manquante');

  // Honesty rule: the origin of the data must always be explicit.
  if (!SOURCES.includes(p.source)) {
    errors.push(`source doit être ${SOURCES.map((s) => `"${s}"`).join(' ou ')}`);
  }

  validateDna(p.dna, errors, warnings);

  if (p.price !== undefined && (typeof p.price !== 'number' || p.price < 0)) {
    warnings.push('price doit être un nombre positif');
  }
  if (p.description !== undefined && !isLocalized(p.description)) {
    warnings.push('description invalide');
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Validate the catalog (list of product entries).
 * Invalid entries are dropped, valid ones are kept.
 * @returns {{entries: object[], errors: string[], warnings: string[]}}
 */
export function validateCatalog(catalog) {
  const errors = [];
  const warnings = [];
  if (!isObj(catalog) || !Array.isArray(catalog.products)) {
    return { entries: [], errors: ['catalog.products doit être une liste'], warnings };
  }
  const seen = new Set();
  const entries = [];
  catalog.products.forEach((entry, i) => {
    if (!isObj(entry) || !isNonEmptyStr(entry.id) || !isNonEmptyStr(entry.file)) {
      warnings.push(`entrée #${i} ignorée : id et file requis`);
      return;
    }
    if (seen.has(entry.id)) {
      warnings.push(`entrée "${entry.id}" en double ignorée`);
      return;
    }
    seen.add(entry.id);
    entries.push(entry);
  });
  if (entries.length === 0) errors.push('aucun produit valide dans le catalogue');
  return { entries, errors, warnings };
}
