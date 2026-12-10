import { photoEditor } from './photo-editor.js';
import { experimentFields, extraRecipeFields, pelletOptions, primaryPhotoIndex, recipeFields, smokingMethods, webUrl } from './data.js';

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.flat().filter(child => child != null));
  return node;
}

const iconPaths = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3Z',
  recipes: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4Zm16 0h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6Z',
  journal: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v18m3-12h5m-5 4h5',
  guides: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.5 5.5-2 5-5 2 2-5Z',
  timer: 'M12 8v5l2 2m-4-13h4m4 4 1-1m-7 0a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  heart: 'M20.8 8.8c0 4-8.8 9.7-8.8 9.7S3.2 12.8 3.2 8.8a4.5 4.5 0 0 1 8.8-1.4 4.5 4.5 0 0 1 8.8 1.4Z',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  filter: 'M4 6h16M7 12h10m-7 6h4',
  flame: 'M12 2.3c.3 3.3 2.4 5.3 4.5 7.4 1.7 1.7 2.9 3.5 2.9 5.8a7.4 7.4 0 0 1-14.8 0c0-2.8 1.4-5 3.4-6.8-.2 2.3.8 3.5 1.9 3.8-.2-2 1.3-3.5 2-5.2.6-1.5.5-3.1.1-5Z',
  download: 'M12 3v12m-4-4 4 4 4-4M5 17v4h14v-4',
  phone: 'M7 3h10v18H7Zm4 15h2',
  print: 'M6 8V3h12v5m0 9h3V8H3v9h3m0-3h12v7H6Zm11-3h1'
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  for (const [key, value] of Object.entries({
    viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
  })) svg.setAttribute(key, value);
  path.setAttribute('d', iconPaths[name]);
  svg.append(path);
  if (name === 'flame') {
    const core = document.createElementNS(ns, 'path');
    core.setAttribute('class', 'flame-core');
    core.setAttribute('d', 'M12 13.2c.5 1.5 3 2.8 3 4.7a3 3 0 0 1-6 0c0-1.4 1.2-2.4 1.8-3.5 0 .9.4 1.2.7 1.4.4-.8.6-1.6.5-2.6Z');
    svg.append(core);
  }
  return svg;
}

export const p = text => el('p', {}, text);
export const button = (text, action, primary = false) =>
  el('button', { type: 'button', onclick: action, class: primary && 'primary' }, text);
export const link = (text, route, primary = false) =>
  el('a', { href: '#' + route, class: primary ? 'button primary' : 'button' }, text);
export const actions = (...children) => el('div', { class: 'actions' }, children);
export const card = (...children) => el('article', { class: 'card' }, children);
export const field = (label, control) => el('label', {}, label, control);
export const heading = (text, level = 2) => el('h' + level, {}, text);

export function select(name, choices, value = '') {
  return el('select', { name }, choices.map(([id, label]) =>
    el('option', { value: id, selected: value === id }, label)));
}

export function check(label, attributes = {}) {
  return el('label', { class: 'check' }, el('input', { type: 'checkbox', ...attributes }), label);
}

function pelletEditor(items) {
  const rows = el('div');
  const add = button('Add pellet', () => addRow().focus());
  function addRow(item = {}) {
    const wood = el('input', { value: item.wood || '', maxlength: 120, required: true });
    const intensity = select('pellet-intensity', [['', 'Unrated'],
      ...[1, 2, 3, 4, 5].map(value => [String(value), String(value)])], String(item.intensity ?? ''));
    const preferred = check('Preferred', { checked: item.preferred === true });
    const row = el('div', { class: 'pellet-row fields' }, field('Wood', wood), field('Smoke intensity', intensity),
      preferred, button('Remove pellet', () => {
        row.remove();
        add.disabled = false;
        add.focus();
      }));
    rows.append(row);
    add.disabled = rows.childElementCount >= 30;
    return wood;
  }
  items.forEach(addRow);
  return {
    node: el('fieldset', {}, el('legend', {}, 'Pellet recommendations'),
      p('Smoke intensity describes flavor.'), rows, actions(add)),
    values: () => [...rows.children].map(row => {
      const [wood, intensity, preferred] = row.querySelectorAll('input, select');
      return { wood: wood.value.trim(), intensity: intensity.value ? Number(intensity.value) : null,
        preferred: preferred.checked };
    })
  };
}

export function pelletList(recipe, style = 'screen') {
  const pellets = pelletOptions(recipe);
  if (!pellets.length) return null;
  return el('section', {}, heading('Pellet recommendations', 3),
    p('Smoke intensity describes flavor.'), el('ul', { class: 'pellet-list' }, pellets.map(({ wood, intensity, preferred }) => {
      if (style === 'text') return el('li', {}, wood, preferred ? ' · Recommended' : null,
        intensity ? ` · Smoke intensity ${intensity} out of 5` : null);
      const star = preferred ? el('span', { class: 'pellet-star', role: 'img', 'aria-label': 'Preferred pellet' }, '★') : null;
      const rating = intensity ? el('span', { class: 'pellet-flames', role: 'img',
        'aria-label': `Smoke intensity ${intensity} out of 5` }, Array.from({ length: 5 }, (_, index) => {
        const flame = icon('flame');
        if (index < intensity) flame.classList.add('filled');
        return flame;
      })) : null;
      return el('li', { class: 'pellet-option' }, el('span', { class: 'pellet-wood' }, star, wood), rating);
    })));
}

export function recordForm(record, fields, save, cancel) {
  const isRecipe = fields === recipeFields;
  const { pelletRecommendations, ...extraFields } = extraRecipeFields;
  const formFields = isRecipe ? { ...fields, notes: 'Tips', ...extraFields } : fields;
  const pellets = isRecipe ? pelletEditor(pelletOptions(record)) : null;
  const longFields = ['description', 'equipment', 'ingredients', 'steps', 'parameters', 'storage', 'notes', 'next', 'criticalSafety', 'supplementalSafety',
    'supplementalStorage', 'servingIdeas', 'flavorVariations'];
  const photos = el('input', { type: 'file', name: 'photos', multiple: true,
    accept: 'image/jpeg,image/png,image/webp,image/gif' });
  const parts = Object.entries(formFields).map(([key, label]) => {
    if (key === 'method') return field(label, select(key, [['', 'Not specified'],
      ...Object.entries(smokingMethods)], record[key]));
    if (key === 'rating') return field(label, select(key, [['', 'Unrated'],
      ...[1, 2, 3, 4, 5].map(rating => [String(rating), String(rating)])], record[key]));
    if (longFields.includes(key)) return field(label, el('textarea', { name: key, maxlength: 20000 }, record[key] || ''));
    return field(label, el('input', { name: key, value: record[key], required: key === 'title',
      maxlength: key === 'title' ? 200 : 20000, type: key === 'date' ? 'date' : 'text' }));
  });
  const submit = el('button', { type: 'submit', class: 'primary' }, 'Save');
  const editor = isRecipe ? photoEditor(record, { actions, button, el, field, p }, submit) : null;
  return el('form', { onsubmit: async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit.disabled = true;
    try {
      await save({
        ...record, ...Object.fromEntries(Object.keys(formFields).map(key => [key, form.get(key).trim()])),
        ...(pellets ? { pelletRecommendations: pellets.values() } : {}),
        ...(editor ? editor.values() : { photos: record.photos.filter((_, index) => !form.has('remove-' + index)) })
      }, editor ? [] : photos.files);
    } finally {
      submit.disabled = false;
    }
  } }, parts, pellets?.node,
  editor ? editor.node : record.photos.map((photo, index) => card(
    el('img', { class: 'photo', alt: 'Attached photo ' + (index + 1), src: photo }),
    check('Remove photo', { name: 'remove-' + index })
  )), editor ? null : field('Add photos (up to 8 total)', photos), actions(submit, link('Cancel', cancel)));
}

export const keyFor = recipe => recipe.kind + ':' + recipe.id;

export function recipeStatus(recipe) {
  if (recipe.kind === 'personal') return 'Personal recipe · Unreviewed';
  if (recipe.kind === 'fixture') return 'Non-food test fixture';
  return recipe.reviewedAt ? 'Reviewed ' + recipe.reviewedAt : 'Reviewed recipe';
}

function sections(record, fields) {
  return Object.entries(fields).filter(([key]) => key !== 'title' && (key === 'method' || record[key]))
    .map(([key, label]) => el('section', {}, heading(label, 3), el('p', { class: 'detail' },
      key === 'method' ? smokingMethods[record.method] || 'Not specified' : record[key])));
}

export function sources(items = [], printing = false) {
  const links = items.filter(item => item && webUrl(item.url)).map(item =>
    el('li', {}, el('a', { href: webUrl(item.url) }, item.label || item.url),
      printing && item.label ? ' · ' + item.url : ''));
  return links.length ? el('section', {}, heading('Sources', 3), el('ul', {}, links)) : null;
}

export function requiredInstructionLinks(recipe, printing = false) {
  const links = Array.isArray(recipe.requiredSources) ?
    recipe.requiredSources.filter(source => source && webUrl(source.url)) : [];
  return links.length ? el('div', { class: 'required-instruction-links' },
    el('strong', {}, 'Required reference'),
    el('ul', {}, links.map(source => el('li', {},
      el('a', { href: webUrl(source.url) }, source.label || source.url),
      printing && source.label ? el('span', { class: 'required-instruction-url' }, source.url) : null)))) : null;
}

const illustration = 'Illustrative image · Not a tested recipe result';

function bundledPhoto(image, className, printing = false) {
  return el('img', { class: className, src: './' + image.src,
    alt: image.alt, loading: printing ? 'eager' : 'lazy' });
}

export function photoFigure(image, className, printing = false) {
  return el('figure', { class: 'recipe-figure' }, bundledPhoto(image, className, printing),
    el('figcaption', {}, illustration));
}

export function recipePrimaryImage(recipe, className, printing = false) {
  if (recipe.primaryImage) return photoFigure(recipe.primaryImage, className, printing);
  const personal = recipe.photos?.[primaryPhotoIndex(recipe)];
  const loading = printing ? 'eager' : 'lazy';
  if (personal) return el('img', { src: personal, alt: 'Primary photo for ' + recipe.title,
    loading, class: className });
  return el('img', { src: './assets/recipe-placeholder.webp', alt: '', width: 1200, height: 900,
    loading, class: className + ' recipe-placeholder' });
}

export function recipeThumbnail(recipe) {
  return recipePrimaryImage(recipe, 'recipe-thumbnail');
}

function servingGallery(images) {
  const preview = el('div');
  const close = button('Close image', () => dialog.close());
  const dialog = el('dialog', { class: 'recipe-preview', 'aria-label': 'Serving idea preview' },
    actions(close), preview);
  dialog.addEventListener('close', () => preview.replaceChildren());
  return el('div', { class: 'serving-gallery' }, p('Illustrative images · Not tested recipe results'),
    el('div', { class: 'recipe-gallery' }, images.map(image =>
      el('button', { type: 'button', 'aria-label': 'Enlarge image: ' + image.alt, onclick: () => {
        preview.replaceChildren(photoFigure(image, 'recipe-enlarged'));
        dialog.showModal();
      } }, bundledPhoto(image, 'recipe-thumbnail')))), dialog);
}

function recipeDisclosure(label, ...content) {
  const visible = content.flat().filter(Boolean);
  return visible.length ? el('details', { class: 'recipe-disclosure' }, el('summary', {}, label), visible) : null;
}

function recipeItems(value, separator, checklist = false) {
  const lines = (value || '').split(separator).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return null;
  return el('ul', { class: checklist ? 'ingredient-list' : 'recipe-bullets' }, lines.map(line => {
    const item = line.replace(/^[-•*]\s+/, '');
    if (item.endsWith(':')) return el('li', { class: 'ingredient-group' }, el('strong', {}, item));
    return el('li', {}, checklist ? check(item) : inlineEmphasis(item));
  }));
}

export function ingredientItems(value, checklist = false) {
  return recipeItems(value, /\n/, checklist) || p('No ingredients recorded.');
}

export function equipmentItems(value) {
  return recipeItems(value, /\n|(?<=;)\s+/);
}

export function inlineEmphasis(text) {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) =>
    index % 2 ? el('strong', {}, part.slice(2, -2)) : part);
}

function labeledText(text) {
  const prefix = /^(\p{L}[^\n:;.!?]{0,38}:)(?=\s|$)/u.exec(text);
  return prefix ? [el('strong', {}, prefix[1]), ...inlineEmphasis(text.slice(prefix[1].length))] :
    inlineEmphasis(text);
}

export function proseBlocks(text) {
  const blocks = [];
  const lists = [];
  let paragraph;
  for (const line of (text || '').split('\n')) {
    const marker = /^([ \t]*)(?:[-•*]|(\d+)[.)])[ \t]+(.+)$/.exec(line);
    if (marker) {
      paragraph = undefined;
      const [, whitespace, number, value] = marker;
      const indent = whitespace.replace(/\t/g, '  ').length;
      const type = number ? 'ol' : 'ul';
      while (lists.length && lists.at(-1).indent > indent) lists.pop();
      if (lists.at(-1)?.indent === indent && lists.at(-1).type !== type) lists.pop();
      if (lists.at(-1)?.indent !== indent) {
        const list = { type, indent, items: [] };
        const parent = lists.at(-1)?.items.at(-1);
        (parent ? parent.children : blocks).push(list);
        lists.push(list);
      }
      lists.at(-1).items.push({ text: value, number: number ? Number(number) : undefined, children: [] });
      continue;
    }
    lists.length = 0;
    const header = /^\s*#{1,3}\s+(.+)$/.exec(line);
    if (header) {
      blocks.push({ type: 'heading', text: header[1] });
      paragraph = undefined;
    } else if (!line.trim()) {
      paragraph = undefined;
    } else {
      if (!paragraph) {
        paragraph = { type: 'p', lines: [] };
        blocks.push(paragraph);
      }
      paragraph.lines.push(line);
    }
  }
  return blocks;
}

export function prose(text, emphasizeLabels = false, subsection = false, afterLabel = () => null) {
  const inline = emphasizeLabels ? labeledText : inlineEmphasis;
  function render(block) {
    if (block.type === 'heading') {
      const title = el(subsection ? 'h4' : 'h3', {}, inlineEmphasis(block.text));
      const photo = afterLabel(block.text);
      return photo ? el('div', { class: 'serving-illustration' }, title, photo) : title;
    }
    if (block.type === 'p') return el('p', { class: 'detail' }, block.lines.flatMap((line, index) =>
      [index ? '\n' : null, ...inline(line)]));
    return el(block.type, {}, block.items.map(item =>
      el('li', { value: item.number }, [...inline(item.text), afterLabel(item.text), ...item.children.map(render)])));
  }
  return proseBlocks(text).map(render);
}

export function recipeProse(text, emphasizeLabels = false, afterLabel) {
  const content = prose(text, emphasizeLabels, true, afterLabel);
  return content.length ? el('div', { class: 'recipe-prose' }, content) : null;
}

export function servingContent(recipe, printing = false, photos = true) {
  const remaining = photos ? [...(recipe.servingImages || [])] : [];
  const show = images => printing ? el('div', { class: 'serving-print-photos' },
    images.map(image => photoFigure(image, 'print-photo', true))) : servingGallery(images);
  const key = text => text.replace(/\*\*/g, '').trim().toLowerCase();
  const afterLabel = text => {
    const label = key(text).split(':')[0].trim();
    const matches = remaining.filter(image => image.variation && key(image.variation) === label);
    for (const image of matches) remaining.splice(remaining.indexOf(image), 1);
    return matches.length ? show(matches) : null;
  };
  const text = [recipe.servingIdeas, recipe.flavorVariations].map(value => recipeProse(value, true, afterLabel));
  return [...text, remaining.length ? show(remaining) : null].filter(Boolean);
}

function stepContent(text) {
  return el('p', { class: 'detail' }, labeledText(text));
}

export function instructions(value) {
  const lines = (value || '').trim().split('\n');
  if (!lines.some(line => line.trim())) return [p('No instructions recorded.')];
  const number = /^\s*(\d+)[.)]\s+(.*)$/;
  if (!lines.some(line => number.test(line))) {
    return [el('ol', { class: 'recipe-steps' }, lines.filter(line => line.trim()).map(line =>
      el('li', {}, stepContent(line.trim()))))];
  }

  const groups = [];
  let group = { intro: [], steps: [] };
  for (const line of lines) {
    const match = number.exec(line);
    if (match) {
      group.steps.push({ number: Number(match[1]), text: match[2] });
    } else if (group.steps.length && line.trim().endsWith(':') && !group.steps.at(-1).text.endsWith(':')) {
      groups.push(group);
      group = { intro: [line], steps: [] };
    } else if (group.steps.length) {
      group.steps.at(-1).text += '\n' + line;
    } else {
      group.intro.push(line);
    }
  }
  groups.push(group);
  return groups.flatMap(({ intro, steps }) => [
    intro.join('\n').trim() ? el('p', { class: 'step-intro detail' }, intro.join('\n').trim()) : null,
    steps.length ? el('ol', { class: 'recipe-steps' }, steps.map(step =>
      el('li', { value: step.number }, stepContent(step.text.trim())))) : null
  ]);
}

export function recipeDetails(recipe, favorite, print, notes) {
  const primaryIndex = primaryPhotoIndex(recipe);
  const cell = (label, value) => value ? el('div', {}, el('dt', {}, label), el('dd', {}, value)) : null;
  const text = value => value ? el('p', { class: 'detail' }, value) : null;
  const summary = [
    cell('Servings', recipe.servings), cell('Prep', recipe.prepTime), cell('Smoking time', recipe.smokeTime),
    cell('Smoking temperature', recipe.smokeTemperature)
  ].filter(Boolean);
  const safety = [recipe.criticalSafety, recipe.parameters, recipe.storage, recipe.supplementalSafety,
    recipe.supplementalStorage].flatMap(value => prose(value));
  const references = sources(recipe.sources);
  const photos = (recipe.photos || []).flatMap((src, index) => index === primaryIndex ? [] :
    [el('img', { class: 'photo', src, alt: 'Recipe photo ' + (index + 1), loading: 'lazy' })]);
  const ingredients = el('section', { class: 'recipe-ingredients', tabindex: -1 },
    heading('Ingredients'), ingredientItems(recipe.ingredients, true));
  const steps = el('section', { class: 'recipe-instructions', tabindex: -1 },
    heading('Instructions'), instructions(recipe.steps), requiredInstructionLinks(recipe));
  const jump = (label, section) => button(label, () => {
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  });
  return el('article', { class: 'recipe-detail' },
    el('a', { class: 'back-recipes', href: '#recipes' }, icon('arrow'), 'Back to recipes'),
    el('header', { class: 'recipe-detail-header' },
      el('div', { class: 'recipe-detail-photo' }, recipePrimaryImage(recipe, 'recipe-primary'),
        recipeDisclosure('More photos', photos)),
      el('div', { class: 'recipe-detail-intro' },
        el('div', { class: 'recipe-detail-labels' },
          smokingMethods[recipe.method] ? el('span', { class: 'recipe-method' }, smokingMethods[recipe.method]) : null,
          recipe.kind !== 'library' ? el('span', {}, recipeStatus(recipe)) : null),
        heading(recipe.title, 1),
        summary.length ? el('dl', { class: 'recipe-summary' }, summary) : null,
        el('div', { class: 'recipe-detail-actions' }, favorite, print),
        el('div', { class: 'recipe-jumps' }, jump('Ingredients', ingredients), jump('Instructions', steps)),
        recipe.description ? el('p', { class: 'recipe-introduction detail' }, recipe.description) : null)),
    el('div', { class: 'recipe-cooking' },
      el('div', { class: 'recipe-prep' }, ingredients, pelletList(recipe)), steps),
    el('div', { class: 'recipe-disclosures' },
      recipeDisclosure('Safety & Storage', safety),
      recipeDisclosure('Serving Ideas & Variations', servingContent(recipe)),
      recipeDisclosure('Equipment', equipmentItems(recipe.equipment)),
      recipeDisclosure('Tips', recipeProse(recipe.notes)),
      notes,
      recipeDisclosure('References', recipe.kind === 'library' ? p(recipeStatus(recipe)) : null, references)));
}

export function experimentBody(experiment) {
  return [...sections(experiment, experimentFields), ...experiment.photos.map((src, index) =>
    el('img', { class: 'photo', src, alt: 'Batch photo ' + (index + 1), loading: 'lazy' }))];
}
