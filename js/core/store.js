/**
 * Caméléon — Application state.
 * One plain object + subscribers. Small on purpose: no framework needed.
 */
const state = {
  products: [],      // [{entry, product, ok, errors, warnings}]
  currentId: null,   // id of the displayed product
  blueprint: null,   // last blueprint produced by the engine
  user: {},          // mission profile (Phase 3)
};

const listeners = new Set();

export const getState = () => state;

export function setState(patch) {
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
