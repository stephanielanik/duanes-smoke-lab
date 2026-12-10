import {
  backupCounts, blankRecord, decodeBackup, encodeBackup, experimentFields, extraRecipeFields, fixtureRecipe, isReviewedGuide, pelletOptions,
  recipeFields, remainingSeconds, reviewedRecipes, smokingMethods
} from './data.js';
import { openStorage, readPhotos, readStorage, writeStorage } from './storage.js';
import {
  actions, button, card, check, el, experimentBody, field, heading, icon, keyFor, link, p,
  recipeDetails, recipeThumbnail, recordForm, select
} from './views.js';
import { backToGuides, comparisonTable, findGuide, guideArticle, guideLink, guideTopic } from './guides.js';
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
for (const anchor of document.querySelectorAll('nav [data-icon]')) anchor.prepend(icon(anchor.dataset.icon));

function announce(message) {
  status.textContent = message;
}

let writes = Promise.resolve();
let noteSave;
let noteTimer;
const pendingNotes = new Map();

function persist(update) {
  const write = writes.then(async () => {
    const data = structuredClone(snapshot.data);
    await update(data);
    snapshot = await writeStorage(db, data, snapshot.revision);
  });
  writes = write.catch(() => {});
  return write;
}

function flushNotes() {
  clearTimeout(noteTimer);
  if (!noteSave && pendingNotes.size) {
    noteSave = (async () => {
      while (pendingNotes.size) {
        const batch = [...pendingNotes];
        try {
          await persist(data => {
            for (const [key, { text }] of batch) {
              if (text.trim()) data.recipeNotes[key] = text;
              else delete data.recipeNotes[key];
            }
          });
        } catch (error) {
          for (const entry of pendingNotes.values()) {
            entry.message = 'Not saved. ' + error.message;
            entry.feedback(entry.message);
          }
          throw error;
        }
        for (const [key, entry] of batch) {
          if (pendingNotes.get(key) !== entry) continue;
          pendingNotes.delete(key);
          entry.feedback('Saved');
        }
      }
    })().finally(() => { noteSave = undefined; });
  }
  return noteSave || Promise.resolve();
}

function notesPanel(key) {
  const pending = pendingNotes.get(key);
  const initial = pending?.text ?? snapshot.data.recipeNotes[key] ?? '';
  const indicator = el('p', { class: 'note-save-status', role: 'status' }, pending?.message || '');
  const feedback = message => { indicator.textContent = message; };
  if (pending) pending.feedback = feedback;
  const flush = () => { flushNotes().catch(() => {}); };
  const input = el('textarea', { rows: 4, maxlength: 20000,
    placeholder: 'What would you do again or change next time?',
    oninput: event => {
      const text = event.currentTarget.value;
      const message = 'Saving…';
      pendingNotes.set(key, { text, feedback, message });
      feedback(message);
      clearTimeout(noteTimer);
      noteTimer = setTimeout(flush, 400);
    },
    onblur: flush
  }, initial);
  return el('details', { class: 'recipe-disclosure my-recipe-notes', ontoggle: event => {
    if (!event.currentTarget.open) flush();
  } }, el('summary', {}, 'My Recipe Notes'), field(el('span', { class: 'sr-only' }, 'My recipe notes'), input), indicator);
}

async function change(update, message, route, refresh = render) {
  if (busy) {
    announce('A save is already in progress.');
    return;
  }
  busy = true;
  try {
    await flushNotes();
    await persist(update);
    if (route && location.hash !== '#' + route) {
      history.pushState(null, '', '#' + route);
      render();
      main.focus();
    } else {
      refresh();
    }
    announce(message);
  } catch (error) {
    announce(error.message || 'Could not save. Your earlier data is still on this device.');
  } finally {
    busy = false;
  }
}

async function setupPrint(recipes) {
  try {
    await flushNotes();
    if (document.querySelector('.print-setup[open]')) return;
    const withNotes = recipes.map(recipe => ({ ...recipe, myNote: snapshot.data.recipeNotes[keyFor(recipe)] }));
    openPrintSetup(withNotes, snapshot.data.settings.print, async preferences => {
      if (busy) throw new Error('A save is in progress. Try again in a moment.');
      busy = true;
      try {
        await persist(data => { data.settings.print = preferences; });
      } finally {
        busy = false;
      }
    });
  } catch (error) {
    announce(error.message || 'Could not open print settings.');
  }
}

function allRecipes() {
  return [...library, ...(snapshot.data.settings.showFixtures ? [fixtureRecipe] : []),
    ...snapshot.data.recipes.map(recipe => ({ ...recipe, kind: 'personal' }))];
}

const featuredGuides = {
  first: ['your-first-cold-smoking-session', /first cold smoking session/],
  pantry: ['build-your-smoked-pantry', /smoked pantry/]
};
const normalizedTitle = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function featuredGuide(key) {
  if (!Object.hasOwn(featuredGuides, key)) return undefined;
  const [id, titlePattern] = featuredGuides[key];
  const entries = Object.values(guides).filter(Array.isArray).flat().filter(isReviewedGuide);
  return entries.find(entry => entry.id === id) ||
    entries.find(entry => titlePattern.test(normalizedTitle(entry.title)));
}

function homeShortcut(label, route, glyph) {
  return el('a', { href: '#' + route, class: 'home-shortcut' }, icon(glyph), label);
}

function home() {
  const start = featuredGuide('first');
  return [el('div', { class: 'home-welcome' },
    p('Find a cold-smoking recipe, pick your pellets, and make it your own.'),
    el('a', { href: '#recipes', class: 'button primary home-browse' }, icon('recipes'), 'Browse Recipes', icon('arrow'))),
    el('div', { class: 'home-shortcuts' },
      homeShortcut('New Experiment', 'experiment-edit', 'plus'),
      homeShortcut('Favorites', 'recipes/favorites', 'heart')),
    el('a', { class: 'home-start', href: start ? '#featured-guide/first' : '#guides' },
      el('span', { class: 'home-start-icon' }, icon('guides')),
      el('div', {}, heading('Getting Started'), p(start ? start.title : 'Browse the Smoke Lab guides')),
      icon('arrow'))];
}

function libraryView(initialFilter) {
  const recipes = allRecipes().sort((a, b) => Number(b.method === 'cold') - Number(a.method === 'cold'));
  const available = new Set(recipes.map(keyFor));
  for (const key of selection) if (!available.has(key)) selection.delete(key);
  const search = el('input', { type: 'search', placeholder: 'Search recipes', 'aria-label': 'Search recipes' });
  const choices = key => [['', 'All'], ...[...new Set(recipes.flatMap(item => key === 'wood' ?
    pelletOptions(item).map(pellet => pellet.wood) : [item[key]]).filter(Boolean))].sort().map(value => [value, value])];
  const category = select('category', choices('category'));
  const wood = select('wood', choices('wood'));
  const scope = select('scope', [['', 'All recipes'], ['favorites', 'Favorites'], ['personal', 'Personal recipes']],
    ['favorites', 'personal'].includes(initialFilter) ? initialFilter : '');
  scope.id = 'recipe-scope';
  let method = Object.hasOwn(smokingMethods, initialFilter) ? initialFilter : '';
  let selecting = false;
  const results = el('div', { class: 'recipe-grid' });
  const methodChoices = [['', 'All'], ['cold', 'Cold Smoking'], ['hot', 'Hot Smoking']];
  const chips = methodChoices.map(([value, label]) => {
    const chip = button(label, () => { method = value; filter(); });
    chip.className = 'method-chip';
    return chip;
  });
  const collection = button('Print selected', () =>
    setupPrint(recipes.filter(recipe => selection.has(keyFor(recipe)))), true);
  const begin = button('Select to print', () => { selecting = true; filter(); cancel.focus(); });
  const cancel = button('Cancel selection', () => {
    selecting = false;
    selection.clear();
    filter();
    begin.focus();
  });
  const selectionStatus = el('span', { class: 'selection-count', 'aria-live': 'polite' });
  const filters = el('details', { class: 'library-filter' },
    el('summary', {}, icon('filter'), 'Filter'),
    el('div', { class: 'library-filter-panel' }, field('Category', category), field('Wood', wood)));

  function updateSelection() {
    collection.disabled = !selection.size;
    selectionStatus.textContent = `${selection.size} selected`;
  }

  function favoriteButton(recipe, key) {
    const heart = button('', () => {
      const next = !snapshot.data.favorites.includes(key);
      change(data => {
        data.favorites = next ? [...data.favorites, key] : data.favorites.filter(id => id !== key);
      }, next ? 'Favorite saved.' : 'Favorite removed.', undefined, () => {
        if (scope.value === 'favorites' && !next) {
          filter();
          search.focus();
        } else {
          syncHeart();
        }
      });
    });
    heart.className = 'recipe-heart';
    heart.append(icon('heart'));
    function syncHeart() {
      const active = snapshot.data.favorites.includes(key);
      heart.setAttribute('aria-pressed', String(active));
      heart.setAttribute('aria-label', (active ? 'Remove favorite: ' : 'Add favorite: ') + recipe.title);
    }
    syncHeart();
    return heart;
  }

  function recipeTile(recipe) {
    const key = keyFor(recipe);
    const meta = recipe.kind === 'personal' ? 'Personal · Unreviewed' : recipe.kind === 'fixture' ?
      'Test fixture' : smokingMethods[recipe.method] || recipe.category;
    const content = [el('div', { class: 'recipe-card-media' }, recipeThumbnail(recipe)),
      el('div', { class: 'recipe-card-copy' }, meta ? el('span', { class: 'recipe-card-meta' }, meta) : null,
        heading(recipe.title))];
    if (!selecting) return el('article', { class: 'recipe-card' },
      el('a', { class: 'recipe-card-link', href: '#recipe/' + key }, content), favoriteButton(recipe, key));
    const pick = el('input', { type: 'checkbox', checked: selection.has(key), onchange: event => {
      if (event.target.checked) selection.add(key);
      else selection.delete(key);
      updateSelection();
    } });
    return el('article', { class: 'recipe-card' }, content,
      el('label', { class: 'recipe-pick' }, el('span', { class: 'sr-only' }, 'Select ' + recipe.title), pick));
  }

  function filter() {
    const query = search.value.trim().toLowerCase();
    const visible = recipes.filter(recipe =>
      (!method || recipe.method === method) &&
      (!category.value || recipe.category === category.value) &&
      (!wood.value || pelletOptions(recipe).some(pellet => pellet.wood === wood.value)) &&
      (scope.value !== 'favorites' || snapshot.data.favorites.includes(keyFor(recipe))) &&
      (scope.value !== 'personal' || recipe.kind === 'personal') &&
      [recipe.title, recipe.category, ...pelletOptions(recipe).map(pellet => pellet.wood), recipe.description].some(value =>
        String(value || '').toLowerCase().includes(query)));
    chips.forEach((chip, index) => chip.setAttribute('aria-pressed', String(methodChoices[index][0] === method)));
    filters.querySelector('summary').textContent = '';
    filters.querySelector('summary').append(icon('filter'), category.value || wood.value ? 'Filter · On' : 'Filter');
    begin.hidden = selecting;
    cancel.hidden = collection.hidden = selectionStatus.hidden = !selecting;
    updateSelection();
    results.replaceChildren(...(visible.length ? visible.map(recipeTile) :
      [p(scope.value === 'favorites' && !snapshot.data.favorites.length ? 'Tap a heart on a recipe to save it here.' :
        scope.value === 'personal' && !snapshot.data.recipes.length ? 'Your personal recipes will appear here.' :
        'No recipes match these filters.')]));
  }

  search.addEventListener('input', filter);
  for (const control of [category, wood, scope]) control.addEventListener('change', filter);
  filter();
  return [el('div', { class: 'library-tools' },
    el('div', { class: 'library-search' }, search, filters),
    el('div', { class: 'method-chips', role: 'group', 'aria-label': 'Smoking method' }, chips),
    el('div', { class: 'library-scope' }, el('label', { class: 'sr-only', for: 'recipe-scope' }, 'Recipe collection'),
      scope, link('New personal recipe', 'recipe-edit')),
    el('div', { class: 'collection-tools' }, begin, selectionStatus, collection, cancel)),
    results];
}

function recipeView(recipe) {
  const key = keyFor(recipe);
  const favorite = button('', () => {
    const next = !snapshot.data.favorites.includes(key);
    change(data => {
      data.favorites = next ? [...data.favorites, key] : data.favorites.filter(id => id !== key);
    }, next ? 'Favorite saved.' : 'Favorite removed.', undefined, syncFavorite);
  });
  favorite.className = 'detail-favorite';
  const heart = icon('heart');
  function syncFavorite() {
    const active = snapshot.data.favorites.includes(key);
    favorite.setAttribute('aria-pressed', String(active));
    favorite.replaceChildren(heart, active ? 'Favorited' : 'Favorite');
  }
  syncFavorite();
  const print = button('Print recipe', () => setupPrint([recipe]));
  print.prepend(icon('print'));
  return [recipeDetails(recipe, favorite, print, notesPanel(key)),
  actions(recipe.kind === 'personal' ? link('Edit recipe', 'recipe-edit/' + recipe.id, true) :
    recipe.kind === 'library' ? button('Duplicate as personal recipe', () => {
      const fields = Object.fromEntries(Object.keys(recipeFields).map(key => [key, recipe[key] || '']));
      for (const key of Object.keys(extraRecipeFields)) {
        if (typeof recipe[key] === 'string') fields[key] = recipe[key];
      }
      fields.pelletRecommendations = pelletOptions(recipe);
      if (recipe.requiredSources?.length) fields.requiredSources = recipe.requiredSources;
      draft = blankRecord(recipeFields, fields);
      location.hash = 'recipe-edit';
    }) : null,
  recipe.kind === 'personal' && button('Delete recipe', () => {
    if (confirm('Delete this personal recipe and its photos?')) {
      change(data => {
        data.recipes = data.recipes.filter(item => item.id !== recipe.id);
        data.favorites = data.favorites.filter(id => id !== key);
        delete data.recipeNotes[key];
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
  const records = snapshot.data.experiments;
  const create = el('a', { href: '#experiment-edit', class: 'button primary journal-new' }, icon('plus'), 'New experiment');
  if (!records.length) return el('section', { class: 'card journal-empty' },
    el('span', { class: 'workspace-icon' }, icon('journal')), heading('Your first batch'),
    p('Log the food, pellets, and tasting notes from your next experiment.'), create);
  return [el('div', { class: 'actions journal-toolbar' }, create),
    el('div', { class: 'journal-list' }, records.map(record => {
      const meta = [record.date, smokingMethods[record.method], record.food, record.wood].filter(Boolean);
      return el('a', { class: 'journal-entry', href: '#experiment/' + record.id },
        record.photos[0] ? el('img', { class: 'journal-thumb', src: record.photos[0], alt: '', loading: 'lazy' }) :
          el('span', { class: 'workspace-icon' }, icon('journal')),
        el('span', { class: 'journal-entry-copy' }, el('strong', {}, record.title),
          meta.length ? el('small', {}, meta.join(' · ')) : null),
        icon('arrow'));
    }))];
}

function experimentView(record) {
  return [actions(link('Back to journal', 'journal'), link('Edit experiment', 'experiment-edit/' + record.id)),
    el('div', { class: 'card experiment-record' }, experimentBody(record)),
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
  const first = featuredGuide('first');
  const pantry = featuredGuide('pantry');
  return [el('div', { class: 'guide-featured' },
    first ? guideLink('Getting Started', 'featured-guide/first', 'guides', first.title) : null,
    pantry ? guideLink(pantry.title, 'featured-guide/pantry', 'recipes') : null),
    heading('Browse by topic'),
    el('div', { class: 'guide-list guide-topics' },
      guideLink('Equipment & setup', 'equipment', 'guides', 'Grill, smoke tube, and troubleshooting'),
      guideLink('Food safety', 'safety', 'journal', 'Handling, storage, and sharing'),
      guideLink('Wood pairings', 'wood', 'flame', 'Compare woods by food or flavor'))];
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
    results.replaceChildren(visible.length ?
      comparisonTable('Wood pairings', ['Food', 'Wood', 'Flavor notes'],
        visible.map(item => [item.food, item.wood, typeof item.note === 'string' ? item.note : ''])) :
      p(pairings.length ? 'No pairings match this selection.' : 'Wood pairings are pending.'));
  };
  food.addEventListener('change', filter);
  wood.addEventListener('change', filter);
  filter();
  return [backToGuides(), el('div', { class: 'card wood-filters fields' }, field('Food', food), field('Wood', wood)), results];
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
  const units = [['hours', 'Hours', 24], ['minutes', 'Minutes', 59], ['seconds', 'Seconds', 59]];
  const inputs = units.map(([name, label, max]) => {
    const input = el('input', { type: 'number', inputmode: 'numeric', name, min: 0, max,
      step: 1, value: 0, required: true });
    return { input, label };
  });
  return [el('section', { class: 'card timer-card' },
    el('div', { class: 'timer-face' }, el('span', { class: 'workspace-icon' }, icon('timer')),
      display, finished),
    el('form', { onsubmit: event => {
      event.preventDefault();
      const [hours, minutes, seconds] = inputs.map(({ input }) => input.valueAsNumber);
      const duration = hours * 3600 + minutes * 60 + seconds;
      if (!duration) return announce('Enter a duration greater than zero.');
      if (remainingSeconds(end) && !confirm('Replace the running timer?')) return;
      change(data => { data.settings.timerEnd = Date.now() + duration * 1000; }, 'Timer started.');
    } }, el('div', { class: 'timer-inputs' }, inputs.map(({ input, label }) => field(label, input))),
    actions(el('button', { type: 'submit', class: 'primary' }, end && remainingSeconds(end) ? 'Set a new timer' : 'Start timer'),
      end && button('Clear timer', () => change(data => { data.settings.timerEnd = null; }, 'Timer cleared.')) || null))),
    el('aside', { class: 'timer-note' }, icon('phone'),
      p('Background and locked-screen alarms are not guaranteed on iPhone. For an audible alert, use Clock → Timers → Start.'))];

}

function settings() {
  const preview = el('div', { 'aria-live': 'polite' });
  const importFile = el('input', { type: 'file', accept: '.json,application/json', onchange: async event => {
    const file = event.currentTarget.files[0];
    preview.replaceChildren();
    if (!file) return;
    try {
      const restored = decodeBackup(await file.text());
      if (importFile.files[0] !== file || !preview.isConnected) return;
      const counts = backupCounts(restored);
      preview.replaceChildren(p(`Backup contains ${counts.recipes} recipes, ${counts.experiments} experiments, ${counts.favorites} favorites, ${counts.notes} recipe notes and ${counts.photos} photos. Restoring replaces local data and settings.`),
        button('Replace local data', () => {
          if (confirm('Replace all current local recipes, recipe notes, experiments, favorites, photos and settings with this backup?')) {
            change(data => { Object.assign(data, restored); }, 'Backup restored.');
          }
        }));
    } catch (error) {
      if (importFile.files[0] === file) preview.replaceChildren(p('Backup could not be opened. ' + error.message));
    }
  } });
  async function exportBackup() {
    try {
      await flushNotes();
    } catch (error) {
      announce(error.message || 'Could not save your recipe notes before exporting.');
      return;
    }
    const blob = new Blob([encodeBackup(snapshot.data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const download = el('a', { href: url, download: 'smoke-lab-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    announce('Backup prepared. Save the file somewhere you can find it again.');
  }
  const exportButton = button('Export backup', exportBackup, true);
  exportButton.prepend(icon('download'));
  return [el('div', { class: 'settings-grid' },
    el('section', { class: 'card settings-data' },
      el('span', { class: 'workspace-icon' }, icon('download')), heading('Backup and restore'),
      p('Your recipes, notes, experiments and photos stay in this browser. Keep a backup in Files so you can recover them or move them to another device.'),
      el('div', { class: 'settings-action' }, exportButton),
      el('div', { class: 'settings-restore' }, heading('Restore a backup', 3), field('Choose a backup to preview', importFile), preview)),
    el('section', { class: 'card settings-install' },
      el('span', { class: 'workspace-icon' }, icon('phone')), heading('Install on iPhone'),
      p('In Safari, open Share, choose Add to Home Screen, then tap Add. Open the app online once before using it offline.'))),
    el('section', { class: 'card settings-about' }, heading('About'),
      p('Recipe illustrations are AI-generated and are intended to provide visual inspiration.')),
    el('details', { class: 'recipe-disclosure settings-development' }, el('summary', {}, 'Development'),
      check('Show non-food test fixtures', {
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
  const topicalGuide = page === 'guide' && findGuide(guides, id);
  const routes = {
    home: ['Welcome to the Lab', home],
    recipes: ['Recipes', () => libraryView(id)],
    journal: ['Experiment journal', journal],
    guides: ['Guides', guideIndex],
    'featured-guide': featured && [featured.title, () => guideArticle(featured, library,
      id === 'first' ? ['cold-smoked-sea-salt'] : [])],
    guide: topicalGuide && [topicalGuide.title, () => guideArticle(topicalGuide, library,
      topicalGuide === featuredGuide('first') ? ['cold-smoked-sea-salt'] : [])],
    equipment: ['Equipment & setup', () => guideTopic(guides, 'equipment')],
    safety: ['Food safety', () => guideTopic(guides, 'safety')],
    wood: ['Wood pairings', woodGuide], timer: ['Timer', timer], settings: ['Settings', settings],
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
  title.hidden = Boolean(recipe);
  document.title = label + ' · Duane’s Smoke Lab';
  main.dataset.page = page;
  const tab = ({ recipe: 'recipes', 'recipe-edit': 'recipes', experiment: 'journal',
    'experiment-edit': 'journal', 'featured-guide': 'guides', guide: 'guides', equipment: 'guides', wood: 'guides', safety: 'guides' })[page] || page;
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
    flushNotes().catch(error => announce(error.message));
    render();
    main.focus();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushNotes().catch(() => {});
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() =>
      announce('Offline setup failed. Reload while online to try again.'));
  }
} catch (error) {
  document.querySelector('#startup').textContent = 'Could not open the lab. ' + error.message;
}
