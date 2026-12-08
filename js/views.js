import { experimentFields, recipeFields, smokingMethods, webUrl } from './data.js';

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

export function recordForm(record, fields, save, cancel) {
  const longFields = ['description', 'ingredients', 'steps', 'parameters', 'storage', 'notes', 'next'];
  const photos = el('input', { type: 'file', name: 'photos', multiple: true,
    accept: 'image/jpeg,image/png,image/webp,image/gif' });
  const parts = Object.entries(fields).map(([key, label]) => {
    if (key === 'method') return field(label, select(key, [['', 'Not specified'],
      ...Object.entries(smokingMethods)], record[key]));
    if (key === 'rating') return field(label, select(key, [['', 'Unrated'],
      ...[1, 2, 3, 4, 5].map(rating => [String(rating), String(rating)])], record[key]));
    if (longFields.includes(key)) return field(label, el('textarea', { name: key, maxlength: 20000 }, record[key]));
    return field(label, el('input', { name: key, value: record[key], required: key === 'title',
      maxlength: key === 'title' ? 200 : 20000, type: key === 'date' ? 'date' : 'text' }));
  });
  const submit = el('button', { type: 'submit', class: 'primary' }, 'Save');
  return el('form', { onsubmit: async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit.disabled = true;
    try {
      await save({
        ...record, ...Object.fromEntries(Object.keys(fields).map(key => [key, form.get(key).trim()])),
        photos: record.photos.filter((_, index) => !form.has('remove-' + index))
      }, photos.files);
    } finally {
      submit.disabled = false;
    }
  } }, parts, record.photos.map((photo, index) => card(
    el('img', { class: 'photo', alt: 'Attached photo ' + (index + 1), src: photo }),
    check('Remove photo', { name: 'remove-' + index })
  )), field('Add photos (up to 8 total)', photos), actions(submit, link('Cancel', cancel)));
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

function photoFigure(image, className, printing = false) {
  return el('figure', { class: 'recipe-figure' }, bundledPhoto(image, className, printing),
    el('figcaption', {}, illustration));
}

export function recipeThumbnail(recipe) {
  return recipe.primaryImage && photoFigure(recipe.primaryImage, 'recipe-thumbnail');
}

export function hasRecipePhotos(recipe) {
  return Boolean(recipe.primaryImage || recipe.servingImages?.length || recipe.photos?.length);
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

export function recipeBody(recipe, printing = false, includePhotos = false) {
  const primary = recipe.primaryImage && (!printing || includePhotos) ?
    photoFigure(recipe.primaryImage, 'recipe-primary', printing) : null;
  const serving = recipe.servingImages || [];
  const gallery = serving.length && (!printing || includePhotos) ?
    (printing ? el('section', {}, heading('Serving ideas', 3),
      serving.map(image => photoFigure(image, 'recipe-primary', true))) : servingGallery(serving)) : null;
  const personal = (!printing || includePhotos) ? (recipe.photos || []).map((src, index) =>
    el('img', { class: 'photo', src, alt: 'Recipe photo ' + (index + 1),
      loading: printing ? 'eager' : 'lazy' })) : [];
  return [p(recipeStatus(recipe)), primary, ...sections(recipe, recipeFields),
    sources(recipe.sources, printing), gallery, ...personal];
}

export function experimentBody(experiment) {
  return [...sections(experiment, experimentFields), ...experiment.photos.map((src, index) =>
    el('img', { class: 'photo', src, alt: 'Batch photo ' + (index + 1), loading: 'lazy' }))];
}

export async function printRecipes(recipes, layout, includePhotos = false) {
  const printing = document.querySelector('#print');
  printing.classList.toggle('card-print', layout === 'card');
  printing.replaceChildren(...recipes.map(recipe => el('article', {},
    pWithLogo(), heading(recipe.title), recipeBody(recipe, true, includePhotos))));
  const page = el('style', {}, layout === 'card' ? '@page { size: 4in 6in; margin: .3in; }' :
    '@page { size: Letter; margin: .55in; }');
  document.head.append(page);
  window.addEventListener('afterprint', () => {
    page.remove();
    printing.replaceChildren();
  }, { once: true });
  await Promise.allSettled([...printing.querySelectorAll('img')].map(image => image.decode()));
  window.print();
}

function pWithLogo() {
  return el('p', { class: 'print-brand' }, el('img', { src: './assets/print-logo.png', alt: '', width: 72, height: 72 }),
    'Duane’s Smoke Lab');
}
