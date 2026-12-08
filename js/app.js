import {
  backupCounts, blankRecord, decodeBackup, encodeBackup, experimentFields, extraRecipeFields, fixtureRecipe, isReviewedGuide, pelletOptions,
  recipeFields, remainingSeconds, reviewedRecipes, smokingMethods, themes
} from './data.js';
import { openStorage, readPhotos, readStorage, writeStorage } from './storage.js';
import {
  actions, button, card, check, el, experimentBody, field, heading, keyFor, link, p,
  recipeBody, recipeStatus, recipeThumbnail, recordForm, select, sources
} from './views.js';
import { openPrintSetup } from './printing.js';

const view = document.querySelector('#view');
const status = document.querySelector('#status');
const main = document.querySelector('main');
const title = document.querySelector('h1');
let db, snapshot, library, guides;
let busy = false;
let draft;
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
let stopClock;
const selection = new Set();

function announce(message) {
  status.textContent = message;
}

async function change(update, message, route) {
  if (busy) {
    announce('A save is already in progress.');
    return;
  }
  busy = true;
  try {
    const data = structuredClone(snapshot.data);
    await update(data);
    snapshot = await writeStorage(db, data, snapshot.revision);
    if (route && location.hash !== '#' + route) {
      history.pushState(null, '', '#' + route);
      render();
      main.focus();
    } else {
      render();
    }
    announce(message);
  } catch (error) {
    announce(error.message || 'Could not save. Your earlier data is still on this device.');
  } finally {
    busy = false;
  }
}

function setupPrint(recipes) {
  openPrintSetup(recipes, snapshot.data.settings.print, async preferences => {
    if (busy) throw new Error('A save is in progress. Try again in a moment.');
    busy = true;
    try {
      const data = { ...snapshot.data, settings: { ...snapshot.data.settings, print: preferences } };
      snapshot = await writeStorage(db, data, snapshot.revision);
    } finally {
      busy = false;
    }
  });
}

function allRecipes() {
  return [...library, ...(snapshot.data.settings.showFixtures ? [fixtureRecipe] : []),
    ...snapshot.data.recipes.map(recipe => ({ ...recipe, kind: 'personal' }))];
}

const featuredGuides = {
  first: ['Your First Cold-Smoking Session', /first cold smoking session/],
  pantry: ['Smoked Pantry Guide', /smoked pantry/]
};
const normalizedTitle = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function featuredGuide(key) {
  if (!Object.hasOwn(featuredGuides, key)) return undefined;
  return Object.values(guides).filter(Array.isArray).flat().find(entry =>
    isReviewedGuide(entry) && featuredGuides[key][1].test(normalizedTitle(entry.title)));
}

function featuredGuideCard(key, fallback) {
  const guide = featuredGuide(key);
  const [title] = featuredGuides[key];
  return el('article', { class: 'card home-feature' }, heading(guide?.title || title),
    guide ? link('Open guide', 'featured-guide/' + key, key === 'first') : actions(
      p('This guide is unavailable in the bundled library.'), link(fallback[0], fallback[1])));
}

function home() {
  const salt = library.find(recipe => normalizedTitle(recipe.title) === 'cold smoked sea salt');
  const family = library.find(recipe => recipe.id === 'grandpa-neils-ice-cream');
  return [p('Explore cold-smoking recipes and guides, then keep notes on your own batches.'), el('div', { class: 'grid' },
    featuredGuideCard('first', ['Browse guides', 'guides']),
    card(heading('Cold-Smoked Sea Salt'), salt ? actions(p('Suggested beginner recipe.'),
      link('Open recipe', 'recipe/' + keyFor(salt))) : actions(
      p('This beginner recipe is unavailable in the bundled library.'), link('Cold-smoking recipes', 'recipes/cold'))),
    featuredGuideCard('pantry', ['Open wood guide', 'wood']),
    card(heading('More recipes'), p('Find hot-smoking and family recipes in the library.'),
      actions(link('Browse all recipes', 'recipes'), link('Hot-smoking recipes', 'recipes/hot'),
        family ? link('Grandpa Neil’s ice cream', 'recipe/' + keyFor(family)) : null)),
    card(heading('Experiment journal'), link('Open journal', 'journal')),
    card(heading('Set up Smoke Lab'), actions(link('Equipment', 'equipment'), link('Install', 'settings'))))];
}

function libraryView(initialMethod) {
  const recipes = allRecipes();
  const search = el('input', { type: 'search', placeholder: 'Search recipes' });
  const choices = key => [['', 'All'], ...[...new Set(recipes.flatMap(item => key === 'wood' ? pelletOptions(item).map(pellet => pellet.wood) : [item[key]]).filter(Boolean))]
    .sort().map(value => [value, value])];
  const method = select('method', [['', 'All methods'], ...Object.entries(smokingMethods)], Object.hasOwn(smokingMethods, initialMethod) ? initialMethod : '');
  const category = select('category', choices('category'));
  const wood = select('wood', choices('wood'));
  const favorites = check('Favorites only');
  const results = el('div');
  const collection = button('Print selected', () => setupPrint(recipes.filter(recipe => selection.has(keyFor(recipe)))));
  collection.disabled = !recipes.some(recipe => selection.has(keyFor(recipe)));

  function filter() {
    const query = search.value.trim().toLowerCase();
    const visible = recipes.filter(recipe =>
      (!method.value || recipe.method === method.value) &&
      (!category.value || recipe.category === category.value) &&
      (!wood.value || pelletOptions(recipe).some(pellet => pellet.wood === wood.value)) &&
      (!favorites.firstElementChild.checked || snapshot.data.favorites.includes(keyFor(recipe))) &&
      [recipe.title, recipe.category, ...pelletOptions(recipe).map(pellet => pellet.wood), recipe.description].some(value =>
        String(value || '').toLowerCase().includes(query)));
    results.replaceChildren(...(visible.length ? [el('div', { class: 'grid' }, visible.map(recipe => {
      const key = keyFor(recipe);
      return card(heading(recipe.title), recipeThumbnail(recipe), p(recipeStatus(recipe)),
        recipe.description && p(recipe.description),
        actions(link('Open recipe', 'recipe/' + key)),
        check('Include in print collection', { checked: selection.has(key), onchange: event => {
          if (event.target.checked) selection.add(key);
          else selection.delete(key);
          collection.disabled = !recipes.some(item => selection.has(keyFor(item)));
        } }));
    }))] : [p(recipes.length ? 'No recipes match these filters.' : 'The reviewed library is pending. Add a personal recipe to get started.')]));
  }
  search.addEventListener('input', filter);
  for (const control of [method, category, wood, favorites]) control.addEventListener('change', filter);
  filter();
  return [actions(link('New personal recipe', 'recipe-edit', true), collection),
    el('div', { class: 'fields' }, field('Search', search), field('Smoking method', method),
      field('Category', category), field('Wood', wood)),
    favorites, results];
}

function recipeView(recipe) {
  const key = keyFor(recipe);
  const favorite = snapshot.data.favorites.includes(key);
  return [actions(link('Recipes', 'recipes'), button(favorite ? 'Remove favorite' : 'Add favorite', () =>
    change(data => {
      data.favorites = favorite ? data.favorites.filter(id => id !== key) : [...data.favorites, key];
    }, favorite ? 'Favorite removed.' : 'Favorite saved.'))),
  actions(button('Print recipe', () => setupPrint([recipe]))),
  ...recipeBody(recipe),
  actions(recipe.kind === 'personal' ? link('Edit recipe', 'recipe-edit/' + recipe.id, true) :
    recipe.kind === 'library' ? button('Duplicate as personal recipe', () => {
      const fields = Object.fromEntries(Object.keys(recipeFields).map(key => [key, recipe[key] || '']));
      for (const key of Object.keys(extraRecipeFields)) {
        if (typeof recipe[key] === 'string') fields[key] = recipe[key];
      }
      fields.pelletRecommendations = pelletOptions(recipe);
      draft = blankRecord(recipeFields, fields);
      location.hash = 'recipe-edit';
    }) : null,
  recipe.kind === 'personal' && button('Delete recipe', () => {
    if (confirm('Delete this personal recipe and its photos?')) {
      change(data => {
        data.recipes = data.recipes.filter(item => item.id !== recipe.id);
        data.favorites = data.favorites.filter(id => id !== key);
      }, 'Recipe deleted.', 'recipes');
    }
  }) || null)];
}

function editor(record, isRecipe) {
  const fields = isRecipe ? recipeFields : experimentFields;
  const list = isRecipe ? 'recipes' : 'experiments';
  const route = isRecipe ? 'recipe/personal:' + record.id : 'experiment/' + record.id;
  return [isRecipe ? p('Personal recipe · Unreviewed') : null,
    recordForm(record, fields, (next, files) => change(async data => {
      if (next.photos.length + files.length > 8) throw new Error('Keep up to eight photos per record.');
      next.photos.push(...await readPhotos(files));
      const index = data[list].findIndex(item => item.id === next.id);
      if (index < 0) data[list].unshift(next);
      else data[list][index] = next;
      if (isRecipe) draft = null;
    }, 'Saved on this device.', route), isRecipe ? 'recipes' : 'journal')];
}

function journal() {
  return [actions(link('New experiment', 'experiment-edit', true)),
    ...(snapshot.data.experiments.length ? snapshot.data.experiments.map(experiment =>
      card(heading(experiment.title), p([experiment.date, experiment.food, experiment.wood].filter(Boolean).join(' · ')),
        link('Open experiment', 'experiment/' + experiment.id))) : [p('Your recorded batches will appear here.')])];
}

function experimentView(record) {
  return [actions(link('Journal', 'journal'), link('Edit experiment', 'experiment-edit/' + record.id)),
    ...experimentBody(record),
    actions(button('Create personal recipe', () => {
      draft = blankRecord(recipeFields, {
        title: record.title, method: record.method, wood: record.wood,
        ingredients: [record.food, record.seasoning].filter(Boolean).join('\n'),
        parameters: [record.duration && 'Recorded duration: ' + record.duration,
          record.temperature && 'Recorded temperature: ' + record.temperature].filter(Boolean).join('\n'),
        notes: [record.notes, record.next && 'Next changes: ' + record.next].filter(Boolean).join('\n\n'),
        photos: [...record.photos]
      });
      location.hash = 'recipe-edit';
    }, true), button('Delete experiment', () => {
      if (confirm('Delete this experiment and its photos?')) {
        change(data => {
          data.experiments = data.experiments.filter(item => item.id !== record.id);
        }, 'Experiment deleted.', 'journal');
      }
    }))];
}

function guideIndex() {
  return el('div', { class: 'grid' }, card(heading('Equipment'), link('Open equipment guide', 'equipment')),
    card(heading('Wood'), link('Open wood guide', 'wood')), card(heading('Safety'), link('Open safety guide', 'safety')));
}

function guideBody(entry) {
  return [el('p', { class: 'detail' }, entry.body), sources(entry.sources)];
}

function sourcedGuide(key) {
  const entries = Array.isArray(guides[key]) ? guides[key].filter(isReviewedGuide) : [];
  return entries.length ? entries.map(entry => card(heading(entry.title), guideBody(entry))) :
    p('Reviewed guidance is pending.');
}

function woodGuide() {
  const pairings = Array.isArray(guides.woodPairings) ? guides.woodPairings.filter(pairing =>
    typeof pairing?.food === 'string' && typeof pairing.wood === 'string') : [];
  if (snapshot.data.settings.showFixtures) pairings.push({
    food: 'Paper swatches', wood: 'Sample A', note: 'Non-food test fixture for the wood filter.'
  });
  const choices = key => [['', 'All'], ...[...new Set(pairings.map(item => item[key]))].sort().map(value => [value, value])];
  const food = select('food', choices('food'));
  const wood = select('wood', choices('wood'));
  const results = el('div');
  const filter = () => {
    const visible = pairings.filter(item => (!food.value || item.food === food.value) &&
      (!wood.value || item.wood === wood.value));
    results.replaceChildren(...(visible.length ? visible.map(item => card(heading(item.food + ' · ' + item.wood),
      item.note ? p(item.note) : null)) : [p(pairings.length ? 'No pairings match this selection.' : 'Wood pairings are pending.')]));
  };
  food.addEventListener('change', filter);
  wood.addEventListener('change', filter);
  filter();
  return [el('div', { class: 'fields' }, field('Food', food), field('Wood', wood)), results];
}

function timer() {
  const end = snapshot.data.settings.timerEnd;
  const display = el('div', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  const finished = el('p', { role: 'status' });
  let previous;
  const tick = () => {
    const remaining = remainingSeconds(end);
    if (remaining === previous) return;
    previous = remaining;
    display.textContent = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
      .map(unit => String(unit).padStart(2, '0')).join(':');
    if (end && !remaining) finished.textContent = 'Time is up.';
  };
  tick();
  if (end && remainingSeconds(end)) {
    const interval = setInterval(tick, 250);
    stopClock = () => clearInterval(interval);
  }
  const minutes = el('input', { type: 'number', name: 'minutes', min: 0, max: 1440, step: 1, value: 0, required: true });
  const seconds = el('input', { type: 'number', name: 'seconds', min: 0, max: 59, step: 1, value: 0, required: true });
  return [p('Background and locked-screen alarms are not guaranteed on iPhone. For an audible alert, use Clock → Timers → Start.'),
    display, finished, el('form', { onsubmit: event => {
      event.preventDefault();
      const duration = Number(minutes.value) * 60 + Number(seconds.value);
      if (!duration) return announce('Enter a duration greater than zero.');
      if (remainingSeconds(end) && !confirm('Replace the running timer?')) return;
      change(data => { data.settings.timerEnd = Date.now() + duration * 1000; }, 'Timer started.');
    } }, el('div', { class: 'fields' }, field('Minutes', minutes), field('Seconds', seconds)),
    actions(el('button', { type: 'submit', class: 'primary' }, 'Start timer'),
      end && button('Clear timer', () => change(data => { data.settings.timerEnd = null; }, 'Timer cleared.')) || null))];
}

function settings() {
  const theme = select('theme', themes.map(name => [name, name[0].toUpperCase() + name.slice(1)]),
    snapshot.data.settings.theme);
  theme.addEventListener('change', () => change(data => { data.settings.theme = theme.value; }, 'Appearance saved.'));
  const preview = el('div', { 'aria-live': 'polite' });
  const importFile = el('input', { type: 'file', accept: '.json,application/json', onchange: async event => {
    const file = event.currentTarget.files[0];
    preview.replaceChildren();
    if (!file) return;
    try {
      const restored = decodeBackup(await file.text());
      if (importFile.files[0] !== file || !preview.isConnected) return;
      const counts = backupCounts(restored);
      preview.replaceChildren(p(`Backup contains ${counts.recipes} recipes, ${counts.experiments} experiments, ${counts.favorites} favorites and ${counts.photos} photos. Restoring replaces local data and settings.`),
        button('Replace local data', () => {
          if (confirm('Replace all current local recipes, experiments, favorites, photos and settings with this backup?')) {
            change(data => { Object.assign(data, restored); }, 'Backup restored.');
          }
        }));
    } catch (error) {
      if (importFile.files[0] === file) preview.replaceChildren(p('Backup could not be opened. ' + error.message));
    }
  } });
  function exportBackup() {
    const blob = new Blob([encodeBackup(snapshot.data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const download = el('a', { href: url, download: 'smoke-lab-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    announce('Backup prepared. Save the file somewhere you can find it again.');
  }
  return [card(heading('Install on iPhone'), p('In Safari, open Share, choose Add to Home Screen, then tap Add. Open the app online once before using it offline.')),
    card(heading('Appearance'), field('Theme', theme)), card(heading('Backup and restore'),
      p('Your recipes, experiments and photos stay in this browser. Keep a backup in Files so you can recover them or move them to another device.'),
      actions(button('Export backup', exportBackup)), field('Choose a backup to preview', importFile), preview),
    card(heading('Development'), check('Show non-food test fixtures', {
      checked: snapshot.data.settings.showFixtures,
      onchange: event => {
        const checked = event.target.checked;
        change(data => { data.settings.showFixtures = checked; }, 'Fixture setting saved.');
      }
    }))];
}

function render() {
  if (!snapshot) return;
  stopClock?.();
  stopClock = null;
  const [page, id] = (location.hash.slice(1) || 'home').split('/');
  if (page !== 'recipe-edit') draft = null;
  const recipe = page === 'recipe' && allRecipes().find(item => keyFor(item) === id);
  const personal = page === 'recipe-edit' && snapshot.data.recipes.find(item => item.id === id);
  const experiment = snapshot.data.experiments.find(item => item.id === id);
  const featured = page === 'featured-guide' && featuredGuide(id);
  const routes = {
    home: ['Start cold smoking', home],
    recipes: ['Recipes', () => libraryView(id)],
    journal: ['Experiment journal', journal],
    guides: ['Guides', guideIndex],
    'featured-guide': featured && [featured.title, () => guideBody(featured)],
    equipment: ['Equipment guide', () => sourcedGuide('equipment')],
    safety: ['Safety', () => sourcedGuide('safety')],
    wood: ['Wood guide', woodGuide], timer: ['Timer', timer], settings: ['Settings', settings],
    recipe: recipe && [recipe.title, () => recipeView(recipe)],
    'recipe-edit': (!id || personal) && [personal ? 'Edit personal recipe' : 'New personal recipe',
      () => editor(personal || draft || blankRecord(recipeFields), true)],
    experiment: experiment && [experiment.title, () => experimentView(experiment)],
    'experiment-edit': (!id || experiment) && [experiment ? 'Edit experiment' : 'New experiment',
      () => editor(experiment || blankRecord(experimentFields), false)]
  };
  const [label, build] = Object.hasOwn(routes, page) && routes[page] ||
    ['Page unavailable', () => link('Return home', 'home')];
  document.querySelector('#home-logo').hidden = page !== 'home';
  title.textContent = label;
  document.title = label + ' · Duane’s Smoke Lab';
  document.documentElement.dataset.theme = snapshot.data.settings.theme;
  const tab = ({ recipe: 'recipes', 'recipe-edit': 'recipes', experiment: 'journal',
    'experiment-edit': 'journal', 'featured-guide': 'guides', equipment: 'guides', wood: 'guides', safety: 'guides' })[page] || page;
  for (const anchor of document.querySelectorAll('nav a')) {
    if (anchor.hash === '#' + tab) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  }
  view.replaceChildren(...[build()].flat().filter(Boolean));
}

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load the bundled library.');
  return response.json();
}

try {
  const [storage, content, guideContent] = await Promise.all([
    openStorage(), json('./content/recipes.json'), json('./content/guides.json')
  ]);
  db = storage;
  library = reviewedRecipes(content);
  guides = guideContent || {};
  snapshot = await readStorage(db);
  document.querySelector('#startup').hidden = true;
  render();
  window.addEventListener('hashchange', () => {
    render();
    main.focus();
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() =>
      announce('Offline setup failed. Reload while online to try again.'));
  }
} catch (error) {
  document.querySelector('#startup').textContent = 'Could not open the lab. ' + error.message;
}
