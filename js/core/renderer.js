/**
 * Caméléon — Renderer: blueprint → DOM.
 * - applies theme (on <html>) and layout (on <main>)
 * - wraps each main module in a labelled <section>
 * - adds a section menu for layered layouts
 * - one failing module never breaks the page
 */
import { el } from './dom.js';

export function renderPage(root, product, blueprint, registry, ctx) {
  document.documentElement.dataset.theme = blueprint.theme;
  root.dataset.layout = blueprint.layout;

  const hero = el('div', { class: 'slot-hero' });
  const body = el('div', { class: 'slot-main' });
  const toc = [];

  for (const item of blueprint.modules) {
    const mod = registry.get(item.id);
    if (!mod) continue;
    let content;
    try {
      content = mod.render(product, ctx);
    } catch (e) {
      console.error(`[caméléon] module "${item.id}" a échoué`, e);
      continue;
    }
    if (item.slot === 'hero') {
      hero.append(content);
      continue;
    }
    const id = `sec-${mod.id}`;
    const title = ctx.t(mod.titleKey);
    body.append(el('section', { class: `module module-${mod.id}`, id, 'aria-labelledby': `${id}-h` },
      el('h2', { id: `${id}-h` }, title), content));
    toc.push({ id, title });
  }

  const parts = [hero];
  if (blueprint.layout === 'layered' && toc.length > 1) {
    parts.push(el('nav', { class: 'section-nav', 'aria-label': ctx.t('nav.sections') },
      el('ul', {}, ...toc.map((s) => el('li', {},
        el('a', {
          href: `#${s.id}`,
          // in-page link: move focus without touching the router's hash
          onclick: (e) => {
            e.preventDefault();
            const target = document.getElementById(s.id);
            target.setAttribute('tabindex', '-1');
            target.scrollIntoView({ block: 'start' });
            target.focus({ preventScroll: true });
          },
        }, s.title))))));
  }
  parts.push(body);
  root.replaceChildren(...parts);
}
