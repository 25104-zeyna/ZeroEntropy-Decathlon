/**
 * Caméléon — Hash router.  Routes:  #/p/<product-id>
 * Hashes that do not start with "#/" (e.g. the skip link "#main")
 * are in-page anchors, not routes: they are ignored.
 */

/** @returns {{type:'product', id:string} | {type:'home'|'status'|'anchor'|'unknown'}} */
export function parseHash(hash) {
  if (!hash || hash === '#' || hash === '#/') return { type: 'home' };
  if (!hash.startsWith('#/')) return { type: 'anchor' };
  if (hash === '#/status') return { type: 'status' };
  const m = /^#\/p\/([a-z0-9-]+)\/?$/.exec(hash);
  return m ? { type: 'product', id: m[1] } : { type: 'unknown' };
}

export const productHref = (id) => `#/p/${id}`;

export function startRouter(onRoute) {
  const handle = () => {
    const route = parseHash(location.hash);
    if (route.type !== 'anchor') onRoute(route);
  };
  window.addEventListener('hashchange', handle);
  // First load: an in-page anchor (e.g. "#main" after the skip link, then a refresh)
  // has no page to stay on yet → show the home route instead of rendering nothing.
  const first = parseHash(location.hash);
  if (first.type === 'anchor') onRoute({ type: 'home' }); else handle();
}
