import {
  defaultPrint, orderedRecipePhotos, pelletOptions, printPreferences, printSections, printSizes, printStyles, webUrl
} from './data.js';
import {
  actions, button, check, el, equipmentItems, field, heading, ingredientItems, instructions, p, pelletList, photoFigure, prose,
  recipePrimaryImage, recipeProse, requiredInstructionLinks, sources
} from './views.js';

const styleDescriptions = {
  color: 'Warm color, full-color branding, and optional photos.',
  ink: 'White paper, monochrome branding, and fine rules.',
  text: 'Plain type with no logos or graphics.'
};

function section(title, content, className) {
  return content.length ? el('section', { class: className }, heading(title, 3), content) : null;
}

function cookingSummary(recipe) {
  return [
    ['Servings', recipe.servings], ['Prep', recipe.prepTime], ['Smoking time', recipe.smokeTime],
    ['Smoking temperature', recipe.smokeTemperature]
  ].filter(([, value]) => value?.trim());
}

const safetyText = recipe => [
  recipe.criticalSafety, recipe.parameters, recipe.storage, recipe.supplementalSafety, recipe.supplementalStorage
];
const servingText = recipe => [recipe.servingIdeas, recipe.flavorVariations];
const notesText = recipe => recipe.myNote;

function relevantSections(recipes, style) {
  const hasText = values => values.some(value => value?.trim());
  return {
    photos: style === 'color', // Every recipe has a branded fallback.
    equipment: recipes.some(recipe => hasText([recipe.equipment])),
    pellets: recipes.some(recipe => pelletOptions(recipe).length),
    times: recipes.some(recipe => cookingSummary(recipe).length),
    supplemental: recipes.some(recipe => hasText(safetyText(recipe))),
    serving: recipes.some(recipe => hasText(servingText(recipe)) ||
      (style === 'color' && recipe.servingImages?.length)),
    tips: recipes.some(recipe => hasText([recipe.notes])),
    notes: recipes.some(recipe => hasText([notesText(recipe)])),
    handwriting: true,
    sources: recipes.some(recipe => recipe.sources?.some(item => item && webUrl(item.url)))
  };
}

function brand(style) {
  if (style === 'text') return null;
  return el('div', { class: 'print-brand' }, el('img', {
    src: style === 'color' ? './assets/icon-192.png' : './assets/print-logo.png',
    alt: '', width: 40, height: 40
  }), 'Duane’s Smoke Lab');
}

function printRecipe(recipe, options) {
  const { style } = options;
  const photos = style === 'color' && options.photos;
  const primary = photos ? recipePrimaryImage(recipe, 'print-hero', true) : null;
  const fallback = primary?.classList.contains('recipe-placeholder');
  const photosAfter = photos ? orderedRecipePhotos(recipe).slice(1) : [];
  const summary = options.times ? cookingSummary(recipe) : [];
  const ingredients = section('Ingredients', [ingredientItems(recipe.ingredients)], 'print-ingredients');
  const pellets = options.pellets ? pelletList(recipe, style) : null;
  const equipmentList = options.equipment ? equipmentItems(recipe.equipment) : null;
  const equipment = equipmentList ? section('Equipment', [equipmentList]) : null;
  const serving = options.serving ? [
    ...servingText(recipe).map(value => recipeProse(value, true)).filter(Boolean),
    ...(photos ? (recipe.servingImages || []).map(image => photoFigure(image, 'print-photo', true)) : [])
  ] : [];
  const safety = options.supplemental ? safetyText(recipe).flatMap(value => prose(value)) : [];
  const tips = options.tips ? recipeProse(recipe.notes) : null;
  const notes = options.notes && notesText(recipe)?.trim() ? [el('p', { class: 'detail' }, notesText(recipe))] : [];
  const twoColumns = options.size === 'letter' && style !== 'text';
  return el('article', { class: 'print-recipe' },
    el('header', { class: 'print-header' },
      primary ? el('div', { class: fallback ? 'print-top print-fallback' : 'print-top' }, primary) : null,
      fallback ? null : brand(style), heading(recipe.title),
      summary.length ? el('dl', { class: 'print-summary' }, summary.map(([label, value]) =>
        el('div', {}, el('dt', {}, label), el('dd', {}, value)))) : null),
    el('div', { class: twoColumns ? 'print-method print-columns' : 'print-method' },
      el('div', { class: 'print-sidebar' }, ingredients, twoColumns ? pellets : null, twoColumns ? equipment : null),
      section('Instructions', [...instructions(recipe.steps), requiredInstructionLinks(recipe, true)].filter(Boolean),
        'print-instructions')),
    twoColumns ? null : pellets, twoColumns ? null : equipment,
    el('div', { class: 'print-supplements' },
      serving.length || safety.length ? el('div', {
        class: twoColumns && serving.length && safety.length ? 'print-below-columns' : null
      }, section('Serving ideas & variations', serving), section('Safety & storage', safety, 'print-safety')) : null,
      tips ? section('Tips', [tips]) : null,
      section('My Recipe Notes', notes),
      photosAfter.map((src, index) => el('img', { class: 'print-photo', src, alt: 'Recipe photo ' + (index + 2) })),
      options.handwriting ? el('section', { class: 'print-handwriting' }, heading('Handwritten notes', 3),
        ...Array.from({ length: 3 }, () => el('div', { 'aria-hidden': 'true' }))) : null,
      options.sources ? sources(recipe.sources, true) : null));
}

function renderPrint(destination, recipes, options) {
  destination.className = `print-content print-${options.style} print-${options.size}`;
  destination.replaceChildren(...recipes.map(recipe => printRecipe(recipe, options)));
}

function printPageRules(recipes, options) {
  const paper = options.size === 'card' ? 'size: 4in 6in; margin: .25in;' : 'size: Letter; margin: .4in;';
  const title = recipes.length === 1 ? recipes[0].title.replace(/\s+/g, ' ').trim() : '';
  const limit = options.size === 'card' ? 36 : 75;
  const shortTitle = title.length > limit ? title.slice(0, limit - 1) + '…' : title;
  const escaped = shortTitle.replace(/[\\"]/g, '\\$&');
  // Browsers without margin box support still honor the paper size and margins.
  return `@page { ${paper}
    ${title ? `@top-left { content: "${escaped}"; font: 8pt Georgia, serif; color: #555; }` : ''}
    @top-right { content: "Page " counter(page); font: 8pt system-ui, sans-serif; color: #555; }
  }
  @page :first {
    @top-left { content: none; }
    @top-right { content: none; }
  }`;
}

async function openSystemPrint(recipes, options) {
  const printing = document.querySelector('#print');
  renderPrint(printing, recipes, options);
  const page = el('style', {}, printPageRules(recipes, options));
  document.head.append(page);
  window.addEventListener('afterprint', () => {
    page.remove();
    printing.replaceChildren();
  }, { once: true });
  await Promise.allSettled([...printing.querySelectorAll('img')].map(image => image.decode()));
  window.print();
}

function choiceGroup(name, legend, choices, descriptions = {}) {
  const radios = Object.entries(choices).map(([value, label]) => [
    value, el('input', { type: 'radio', name, value })
  ]);
  return {
    node: el('fieldset', { class: 'print-choices' }, el('legend', {}, legend), el('div', { class: 'print-choice-grid' },
      radios.map(([value, input]) => field(el('span', {}, el('strong', {}, choices[value]),
        descriptions[value] ? el('small', {}, descriptions[value]) : null), input)))),
    sync: value => radios.forEach(([key, input]) => { input.checked = value === key; })
  };
}

export function openPrintSetup(recipes, saved, save) {
  if (!recipes.length) return;
  let options = printPreferences(saved);
  const size = choiceGroup('size', 'Paper size', printSizes);
  const style = choiceGroup('style', 'Print style', printStyles, styleDescriptions);
  const preview = el('div');
  const status = el('p', { role: 'status' });
  const checks = Object.entries(printSections).map(([key, label]) => [key, check(label, { name: key })]);

  function update() {
    size.sync(options.size);
    style.sync(options.style);
    const relevant = relevantSections(recipes, options.style);
    for (const [key, label] of checks) {
      label.hidden = !relevant[key];
      label.firstElementChild.checked = options[key];
    }
    renderPrint(preview, recipes, options);
  }

  const all = button('Select All', () => {
    for (const [key, relevant] of Object.entries(relevantSections(recipes, options.style))) {
      if (relevant) options[key] = true;
    }
    update();
  });
  const only = button('Recipe Only', () => {
    for (const key of Object.keys(printSections)) options[key] = false;
    update();
  });
  const reset = button('Reset Defaults', async () => {
    options = { ...defaultPrint };
    update();
    reset.disabled = print.disabled = true;
    try {
      await save({ ...options });
      status.textContent = 'Print defaults restored.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      reset.disabled = print.disabled = false;
    }
  });
  const print = button('Print or save PDF', async () => {
    const requested = { ...options };
    print.disabled = reset.disabled = true;
    status.textContent = '';
    try {
      await save(requested);
      await openSystemPrint(recipes, requested);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      print.disabled = reset.disabled = false;
    }
  }, true);
  const form = el('form', { class: 'print-controls', onsubmit: event => event.preventDefault(), onchange: event => {
    const { name, value, checked } = event.target;
    if (name === 'size' || name === 'style') options[name] = value;
    else if (Object.hasOwn(printSections, name)) options[name] = checked;
    update();
  } },
  size.node, style.node,
  el('fieldset', { class: 'print-sections' }, el('legend', {}, 'Include in print'),
    el('div', { class: 'print-shortcuts' }, all, only, reset), checks.map(([, label]) => label)),
  actions(print), status);
  const dialog = el('dialog', { class: 'print-setup', 'aria-labelledby': 'print-setup-title' },
    el('div', { class: 'print-setup-head' }, el('h2', { id: 'print-setup-title' }, 'Print recipes'),
      button('Close', () => dialog.close())),
    el('div', { class: 'print-workspace' }, form,
      el('section', { class: 'print-preview-panel' }, heading('Preview'), p('Page breaks appear in the system print preview.'),
        el('div', { class: 'print-preview-scroll', tabindex: 0, role: 'region', 'aria-label': 'Recipe print preview' }, preview))));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  update();
  document.body.append(dialog);
  dialog.showModal();
}
