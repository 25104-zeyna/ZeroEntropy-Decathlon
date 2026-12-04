/**
 * DNA bar: makes the engine's input visible.
 * Shows complexity, decision type and the product traits that drive the page.
 */
import { el } from '../core/dom.js';

const FLAGS = ['fitCritical', 'serviceable', 'secondLife'];

export default {
  id: 'dnaBar',
  slot: 'hero',
  relevance: () => ({ score: 90, reason: 'L’ADN produit explique comment la page s’est construite.' }),
  canRender: (p) => Boolean(p.dna),

  render(p, { t }) {
    const { dna } = p;
    const pips = el('span', { class: 'dna-pips', 'aria-hidden': 'true' },
      ...[1, 2, 3, 4, 5].map((i) => el('span', { class: i <= dna.complexity ? 'on' : '' })));

    const traits = FLAGS.filter((f) => dna[f]).map((f) => el('li', { class: 'chip' }, t(`dna.flag.${f}`)));
    const usage = (dna.usage || []).map((u) => el('li', { class: 'chip chip-ghost' }, u));

    return el('aside', { class: 'dna-bar', 'aria-label': t('dna.title') },
      el('p', { class: 'dna-title' }, t('dna.title')),
      el('div', { class: 'dna-row' },
        el('span', { class: 'dna-label' }, t('dna.complexity')),
        pips,
        el('span', { class: 'dna-value' }, t('dna.complexityValue', { n: dna.complexity })),
      ),
      dna.decision
        ? el('div', { class: 'dna-row' },
            el('span', { class: 'dna-label' }, t('dna.decision')),
            el('span', { class: 'dna-value' }, t(`dna.decision.${dna.decision}`)))
        : null,
      traits.length || usage.length
        ? el('ul', { class: 'chip-list', 'aria-label': t('dna.traits') }, ...traits, ...usage)
        : null,
    );
  },
};
