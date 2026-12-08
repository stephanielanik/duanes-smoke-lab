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
    p('Smoke intensity describes flavor.'), el('ul', { class: 'print-pellets' }, pellets.map(({ wood, intensity, preferred }) => {
      const star = !preferred ? null : style === 'text' ? ' · Recommended' :
        el('span', { class: 'pellet-star', role: 'img', 'aria-label': 'Preferred pellet' }, ' ★');
      const flames = !intensity || style === 'text' ? null :
        el('span', { class: 'print-flames', 'aria-hidden': 'true' },
          Array.from({ length: 5 }, (_, index) => el('span', { class: index < intensity ? 'filled' : '' })));
      return el('li', {}, wood, star, intensity ? ' · ' + intensity + '/5' : null, flames);
    })));
}

export function recordForm(record, fields, save, cancel) {
  const isRecipe = fields === recipeFields;
  const { pelletRecommendations, ...extraFields } = extraRecipeFields;
  const formFields = isRecipe ? { ...fields, notes: 'Recipe notes (always printed)', ...extraFields } : fields;
  const pellets = isRecipe ? pelletEditor(pelletOptions(record)) : null;
  const longFields = ['description', 'ingredients', 'steps', 'parameters', 'storage', 'notes', 'next', 'criticalSafety', 'supplementalSafety',
    'supplementalStorage', 'servingIdeas', 'personalNotes'];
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
  return el('section', {}, heading('Serving ideas', 3), p('Illustrative images · Not tested recipe results'),
    el('div', { class: 'recipe-gallery' }, images.map(image =>
      el('button', { type: 'button', 'aria-label': 'Enlarge image: ' + image.alt, onclick: () => {
        preview.replaceChildren(photoFigure(image, 'recipe-enlarged'));
        dialog.showModal();
      } }, bundledPhoto(image, 'recipe-thumbnail')))), dialog);
}

export function recipeBody(recipe) {
  const { pelletRecommendations, ...extraFields } = extraRecipeFields;
  const serving = recipe.servingImages || [];
  const primaryIndex = primaryPhotoIndex(recipe);
  return [p(recipeStatus(recipe)), recipePrimaryImage(recipe, 'recipe-primary'),
    ...sections(recipe, recipeFields), ...sections(recipe, extraFields),
    pelletList(recipe),
    sources(recipe.sources), serving.length ? servingGallery(serving) : null,
    ...(recipe.photos || []).map((src, index) => index === primaryIndex ? null : el('img', {
      class: 'photo', src, alt: 'Recipe photo ' + (index + 1), loading: 'lazy'
    }))];
}

export function experimentBody(experiment) {
  return [...sections(experiment, experimentFields), ...experiment.photos.map((src, index) =>
    el('img', { class: 'photo', src, alt: 'Batch photo ' + (index + 1), loading: 'lazy' }))];
}
