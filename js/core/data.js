/**
 * Caméléon — Data loader.
 *
 * Loads data/catalog.json then each product file, validates them,
 * caches the results. It never throws to the UI: every call returns
 * a result object the interface can display.
 *
 * To switch to official data later: put the official files in
 * data/products/, list them in catalog.json with "source": "official".
 * If the official format differs, adapt only `normalizeProduct()`.
 */
import { validateCatalog, validateProduct } from './validate.js';

const BASE = './data/';
const cache = new Map();

/** fetch wrapper; injectable so the loader can be tested in Node. */
let fetchImpl = (...args) => globalThis.fetch(...args);
export function setFetch(fn) { fetchImpl = fn; cache.clear(); }

async function fetchJson(path) {
  let res;
  try {
    res = await fetchImpl(BASE + path);
  } catch (e) {
    throw new Error(`réseau : impossible de charger ${path}`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} pour ${path}`);
  try {
    return await res.json();
  } catch {
    throw new Error(`JSON invalide dans ${path}`);
  }
}

/**
 * Adapter between the raw file format and the internal model.
 * Today the files already use the internal model, so this is
 * almost an identity. This is the single place to change if the
 * official Decathlon JSON has a different structure.
 */
export function normalizeProduct(raw) {
  if (raw === null || typeof raw !== 'object') return raw;
  return { ...raw, dna: { usage: [], ...(raw.dna || {}) } };
}

/** @returns {Promise<{entries: object[], errors: string[], warnings: string[]}>} */
export async function loadCatalog() {
  if (cache.has('catalog')) return cache.get('catalog');
  let result;
  try {
    result = validateCatalog(await fetchJson('catalog.json'));
  } catch (e) {
    result = { entries: [], errors: [e.message], warnings: [] };
  }
  cache.set('catalog', result);
  return result;
}

/** @returns {Promise<{product: object|null, ok: boolean, errors: string[], warnings: string[]}>} */
export async function loadProduct(entry) {
  const key = 'p:' + entry.id;
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    const product = normalizeProduct(await fetchJson(entry.file));
    const report = validateProduct(product);
    if (report.ok && product.id !== entry.id) {
      report.warnings.push(`id du fichier "${product.id}" ≠ id du catalogue "${entry.id}"`);
    }
    result = { product: report.ok ? product : null, ...report };
  } catch (e) {
    result = { product: null, ok: false, errors: [e.message], warnings: [] };
  }
  cache.set(key, result);
  return result;
}

/** Load the catalog and all its products in parallel. */
export async function loadAll() {
  const catalog = await loadCatalog();
  const products = await Promise.all(catalog.entries.map(loadProduct));
  return { catalog, products: catalog.entries.map((e, i) => ({ entry: e, ...products[i] })) };
}
