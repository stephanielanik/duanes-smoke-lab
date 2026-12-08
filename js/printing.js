import { defaultPrint, orderedRecipePhotos, pelletOptions, printPreferences, printSections, printSizes, printStyles, smokingMethods } from './data.js';
import { actions, button, check, el, field, heading, p, photoFigure, recipeStatus, select, sources } from './views.js';

function section(title, text, className) {
  return text ? el('section', { class: className }, heading(title, 3), el('p', { class: 'detail' }, text)) : null;
}

function pelletList(recipe, style) {
  const pellets = pelletOptions(recipe);
  if (!pellets.length) return null;
  return el('section', {}, heading('Pellet recommendations', 3),
    p('Smoke intensity describes flavor.'), el('ul', { class: 'print-pellets' }, pellets.map(({ wood, intensity }) => {
      const flames = style === 'text' ? null : el('span', { class: 'print-flames', 'aria-hidden': 'true' },
        Array.from({ length: 5 }, (_, index) => el('span', { class: index < intensity ? 'filled' : '' })));
      return el('li', {}, wood, intensity ? el('span', {}, ' · ' + intensity + '/5', flames) : null);
    })));
}

function personalPhoto(src, position, className) {
  return el('img', { src, alt: 'Personal recipe photo ' + position, class: className });
}

function printRecipe(recipe, options) {
  const { style } = options;
  const photos = style === 'color' && options.photos;
  const personal = photos ? orderedRecipePhotos(recipe) : [];
  const primary = photos && recipe.primaryImage ? photoFigure(recipe.primaryImage, 'print-hero', true) :
    personal[0] ? personalPhoto(personal[0], 1, 'print-hero') : null;
  const servingPhotos = photos && options.serving ? (recipe.servingImages || []).map(image =>
    photoFigure(image, 'print-photo', true)) : [];
  const summary = [
    ['Servings', recipe.servings], ['Prep', options.times && recipe.prepTime],
    ['Smoking', options.times && recipe.smokeTime]
  ].filter(([, value]) => value);
  const brand = style === 'text' ? null : el('div', { class: 'print-brand' },
    el('img', { class: 'print-seal', src: './assets/print-logo.png', alt: '', width: 60, height: 60 }),
    'Duane’s Smoke Lab');
  const pellets = options.pellets ? pelletList(recipe, style) : null;
  const ingredients = section('Ingredients', recipe.ingredients || 'No ingredients recorded.', 'print-ingredients');
  const coreLength = [recipe.steps, recipe.criticalSafety, recipe.parameters, recipe.storage]
    .reduce((length, part) => length + (part?.length || 0), 0);
  const compactCard = options.size !== 'card' || coreLength <= 450;
  const twoColumns = style !== 'text' && compactCard && (recipe.ingredients?.length || 0) <= 480 &&
    (recipe.ingredients?.split('\n').length || 0) <= 9 && pelletOptions(recipe).length <= 4;
  return el('article', { class: 'print-recipe' },
    primary ? el('div', { class: 'print-top' }, primary,
      el('img', { class: 'print-seal', src: './assets/print-logo.png', alt: 'Duane’s Smoke Lab' })) : brand || null,
    heading(recipe.title),
    p([smokingMethods[recipe.method] || 'Smoking method not specified', recipeStatus(recipe)].join(' · ')),
    summary.length ? el('dl', { class: 'print-summary' }, summary.map(([label, value]) =>
      el('div', {}, el('dt', {}, label), el('dd', {}, value)))) : null,
    section('Essential safety limits and handling', recipe.criticalSafety, 'print-critical'),
    section('Smoking parameters', recipe.parameters, 'print-critical'),
    section('Storage and handling', recipe.storage, 'print-critical'),
    el('div', { class: twoColumns ? 'print-method print-columns' : 'print-method' },
      el('div', { class: 'print-sidebar' }, ingredients, twoColumns ? pellets : null), section('Instructions', recipe.steps || 'No instructions recorded.', 'print-instructions')),
    options.equipment ? section('Equipment', recipe.equipment) : null,
    twoColumns ? null : pellets,
    options.supplemental ? section('Supplemental safety', recipe.supplementalSafety) : null,
    options.supplemental ? section('Supplemental storage', recipe.supplementalStorage) : null,
    options.serving ? section('Serving ideas', recipe.servingIdeas) : null,
    servingPhotos.length ? el('section', {}, heading('Serving idea images', 3), servingPhotos) : null,
    personal.slice(1).map((src, index) => personalPhoto(src, index + 2, 'print-photo')),
    section('Recipe notes', recipe.notes),
    options.notes ? section('Personal notes', recipe.personalNotes) : null,
    options.handwriting ? el('section', { class: 'print-handwriting' }, heading('Handwritten notes', 3),
      el('div', { 'aria-hidden': 'true' }), el('div', { 'aria-hidden': 'true' }), el('div', { 'aria-hidden': 'true' })) : null,
    options.sources ? sources(recipe.sources, true) : null);
}

function renderPrint(destination, recipes, options) {
  destination.className = `print-content print-${options.style} print-${options.size}`;
  destination.replaceChildren(...recipes.map(recipe => printRecipe(recipe, options)));
}

async function openSystemPrint(recipes, options) {
  const printing = document.querySelector('#print');
  renderPrint(printing, recipes, options);
  const page = el('style', {}, options.size === 'card' ?
    '@page { size: 4in 6in; margin: .26in; }' : '@page { size: Letter; margin: .52in; }');
  document.head.append(page);
  window.addEventListener('afterprint', () => {
    page.remove();
    printing.replaceChildren();
  }, { once: true });
  await Promise.allSettled([...printing.querySelectorAll('img')].map(image => image.decode()));
  window.print();
}

export function openPrintSetup(recipes, saved, save) {
  if (!recipes.length) return;
  let options = printPreferences(saved);
  const size = select('print-size', Object.entries(printSizes), options.size);
  const style = select('print-style', Object.entries(printStyles), options.style);
  const preview = el('div', { class: 'print-content' });
  const status = el('p', { role: 'status' });
  const checks = Object.entries(printSections).map(([key, label]) => {
    const control = check(key === 'photos' ? 'Food photographs (Full Color only)' : label,
      { name: key, checked: options[key] });
    return [key, control];
  });
  function update() {
    size.value = options.size;
    style.value = options.style;
    for (const [key, label] of checks) {
      label.firstElementChild.disabled = key === 'photos' && options.style !== 'color';
      label.firstElementChild.checked = options[key] && !label.firstElementChild.disabled;
    }
    renderPrint(preview, recipes, options);
  }

  const print = button('Print or save PDF', async () => {
    print.disabled = true;
    reset.disabled = true;
    try {
      await save(options);
      await openSystemPrint(recipes, options);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      print.disabled = false;
      reset.disabled = false;
    }
  }, true);
  const reset = button('Reset defaults', async () => {
    options = { ...defaultPrint };
    update();
    try {
      await save(options);
      status.textContent = 'Print defaults restored.';
    } catch (error) {
      status.textContent = error.message;
    }
  });
  const form = el('form', { onsubmit: event => event.preventDefault(), onchange: event => {
    const { name, value, checked } = event.target;
    if (name === size.name) options.size = value;
    else if (name === style.name) options.style = value;
    else if (Object.hasOwn(printSections, name)) options[name] = checked;
    update();
  } },
  el('div', { class: 'fields' }, field('Paper size', size), field('Print style', style)),
  el('fieldset', { class: 'print-sections' }, el('legend', {}, 'Include in print'),
    checks.map(([, label]) => label)),
  actions(print, reset), status);
  const dialog = el('dialog', { class: 'print-setup', 'aria-labelledby': 'print-setup-title' },
    el('div', { class: 'print-setup-head' }, el('h2', { id: 'print-setup-title' }, 'Recipe printing'),
      button('Close', () => dialog.close())),
    form, heading('Preview'), p('Page breaks appear in your browser’s print preview.'), preview);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  update();
  document.body.append(dialog);
  dialog.showModal();
}
