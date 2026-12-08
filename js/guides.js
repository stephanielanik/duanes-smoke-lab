import { isReviewedGuide } from './data.js';
import { el, heading, icon, inlineEmphasis, link, p, prose, sources } from './views.js';

export const guideTopics = { equipment: 'Equipment & setup', safety: 'Food safety' };

function guideSlug(entry) {
  return typeof entry.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id) ? entry.id :
    entry.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function topicGuides(guides, topic) {
  return Array.isArray(guides[topic]) ? guides[topic].filter(isReviewedGuide) : [];
}

export function findGuide(guides, key) {
  const [topic, slug] = (key || '').split(':');
  return Object.hasOwn(guideTopics, topic) ? topicGuides(guides, topic).find(entry => guideSlug(entry) === slug) : null;
}

export function guideLink(title, route, symbol = 'guides', description) {
  return el('a', { class: 'guide-tile', href: '#' + route },
    el('span', { class: 'guide-tile-icon' }, icon(symbol)),
    el('span', { class: 'guide-tile-copy' }, el('strong', {}, title), description ? el('small', {}, description) : null),
    icon('arrow'));
}

export function guideTopic(guides, topic) {
  const entries = topicGuides(guides, topic);
  return [backToGuides(), entries.length ? el('div', { class: 'guide-list' }, entries.map(entry =>
    guideLink(entry.title, 'guide/' + topic + ':' + guideSlug(entry)))) : p('Reviewed guidance is pending.')];
}

export function backToGuides() {
  return el('a', { class: 'back-recipes', href: '#guides' }, icon('arrow'), 'Back to Guides');
}

export function comparisonTable(label, columns, rows) {
  return el('div', { class: 'guide-comparison', tabindex: 0, role: 'region', 'aria-label': label },
    el('table', {}, el('caption', { class: 'sr-only' }, label),
      el('thead', {}, el('tr', {}, columns.map(column => el('th', { scope: 'col' }, column)))),
      el('tbody', {}, rows.map(row => el('tr', {}, row.map((cell, index) => index === 0 ?
        el('th', { scope: 'row' }, inlineEmphasis(cell)) : el('td', {}, inlineEmphasis(cell))))))));
}

export function guideImage(block) {
  return typeof block?.src === 'string' && /^assets\/guides\/[a-z0-9-]+\/[-a-z0-9]+\.webp$/.test(block.src) &&
    typeof block.alt === 'string' && block.alt.trim();
}

function guideBlock(block) {
  if (typeof block?.text === 'string') {
    if (block.type === 'heading') return el('h2', {}, inlineEmphasis(block.text));
    if (block.type === 'paragraph') return el('p', { class: 'detail' }, inlineEmphasis(block.text));
  }
  if (['list', 'steps'].includes(block?.type) && Array.isArray(block.items) && block.items.every(item => typeof item === 'string')) {
    return el(block.type === 'list' ? 'ul' : 'ol', {}, block.items.map(item => el('li', {}, inlineEmphasis(item))));
  }
  if (block?.type === 'table' && Array.isArray(block.columns) && block.columns.length &&
      block.columns.every(column => typeof column === 'string') && Array.isArray(block.rows) &&
      block.rows.every(row => Array.isArray(row) && row.length === block.columns.length &&
        row.every(cell => typeof cell === 'string'))) {
    return comparisonTable(typeof block.caption === 'string' ? block.caption : 'Comparison table', block.columns, block.rows);
  }
  if (block?.type === 'image' && guideImage(block)) {
    return el('figure', {}, el('img', { src: './' + block.src, alt: block.alt, loading: 'lazy' }),
      typeof block.caption === 'string' ? el('figcaption', {}, block.caption) : null);
  }
  return null;
}

export function guideArticle(entry, library, extraRecipeIds = []) {
  const blocks = Array.isArray(entry.blocks) ? entry.blocks.map(guideBlock).filter(Boolean) : [];
  const ids = [...(Array.isArray(entry.relatedRecipes) ? entry.relatedRecipes : []), ...extraRecipeIds];
  const related = [...new Set(ids)].flatMap(id => {
    const recipe = library.find(item => item.id === id);
    return recipe ? [link(recipe.title, 'recipe/library:' + id)] : [];
  });
  const references = sources(entry.sources);
  return [backToGuides(), el('article', { class: 'guide-article' },
    prose(entry.body), blocks,
    related.length ? el('aside', { class: 'guide-related' }, heading('Related recipes'), related) : null,
    references ? el('details', { class: 'recipe-disclosure' }, el('summary', {}, 'References'), references) : null)];
}
