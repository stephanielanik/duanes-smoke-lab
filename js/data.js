export const schemaVersion = 1;
export const themes = ['system', 'light', 'dark'];
export const smokingMethods = Object.freeze({ cold: 'Cold Smoking', hot: 'Hot Smoking' });

export const recipeFields = {
  title: 'Recipe name', method: 'Smoking method', category: 'Category', wood: 'Wood', description: 'Description',
  equipment: 'Equipment', ingredients: 'Ingredients and quantities', steps: 'Steps',
  parameters: 'Smoking parameters', storage: 'Storage', notes: 'Notes'
};
export const experimentFields = {
  title: 'Batch name', method: 'Smoking method', food: 'Food', wood: 'Wood', date: 'Batch date',
  duration: 'Recorded duration', temperature: 'Recorded temperature',
  seasoning: 'Seasoning', rating: 'Rating', notes: 'Notes', next: 'Next changes'
};
const photoPattern = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

export function emptyData() {
  return {
    schemaVersion, recipes: [], experiments: [], favorites: [],
    settings: { theme: 'system', showFixtures: false, timerEnd: null }
  };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function isSmokingMethod(value) {
  return value === '' || (typeof value === 'string' && Object.hasOwn(smokingMethods, value));
}

function validateRecords(records, fields, label) {
  assert(Array.isArray(records), `Missing ${label} list.`);
  const ids = new Set();
  return records.map(record => {
    assert(record && typeof record.id === 'string' && /^[\w-]{1,120}$/.test(record.id) &&
      !ids.has(record.id), `Invalid or duplicate ${label} ID.`);
    ids.add(record.id);
    const result = { id: record.id };
    for (const key of Object.keys(fields)) {
      const value = key === 'method' && !Object.hasOwn(record, key) ? '' : record[key];
      assert(typeof value === 'string' && value.length <= 20000, `Invalid ${fields[key]}.`);
      result[key] = value;
    }
    assert(isSmokingMethod(result.method), 'Invalid smoking method.');
    assert(result.title.trim(), `A ${label} name is required.`);
    assert(Array.isArray(record.photos) && record.photos.length <= 8 &&
      record.photos.every(photo => typeof photo === 'string' &&
        photo.length <= 4_000_000 && photoPattern.test(photo)), `Invalid ${label} photo.`);
    result.photos = [...record.photos];
    if (label === 'experiment') {
      assert(!result.date || /^\d{4}-\d{2}-\d{2}$/.test(result.date), 'Invalid batch date.');
      assert(!result.rating || /^[1-5]$/.test(result.rating), 'Invalid rating.');
    }
    return result;
  });
}

export function validateData(data) {
  assert(data?.schemaVersion === schemaVersion, 'Unsupported data version.');
  const recipes = validateRecords(data.recipes, recipeFields, 'recipe');
  const experiments = validateRecords(data.experiments, experimentFields, 'experiment');
  assert(Array.isArray(data.favorites) && data.favorites.every(id => typeof id === 'string' &&
    /^(personal|library|fixture):[\w-]{1,120}$/.test(id)), 'Invalid favorites.');
  const settings = data.settings;
  assert(settings && themes.includes(settings.theme) && typeof settings.showFixtures === 'boolean' &&
    (settings.timerEnd === null || Number.isSafeInteger(settings.timerEnd) &&
      settings.timerEnd > 0 && settings.timerEnd <= 8.64e15), 'Invalid settings.');
  return {
    schemaVersion, recipes, experiments, favorites: [...new Set(data.favorites)],
    settings: { theme: settings.theme, showFixtures: settings.showFixtures, timerEnd: settings.timerEnd }
  };
}

export function encodeBackup(data, date = new Date()) {
  return JSON.stringify({ format: 'duanes-smoke-lab', exportedAt: date.toISOString(), data: validateData(data) });
}

export function decodeBackup(input) {
  const backup = JSON.parse(input);
  assert(backup?.format === 'duanes-smoke-lab', 'Choose a Smoke Lab backup.');
  return validateData(backup.data);
}

export function backupCounts(data) {
  return {
    recipes: data.recipes.length, experiments: data.experiments.length, favorites: data.favorites.length,
    photos: [...data.recipes, ...data.experiments].reduce((sum, record) => sum + record.photos.length, 0)
  };
}

export function blankRecord(fields, values = {}) {
  return Object.assign(Object.fromEntries(Object.keys(fields).map(key => [key, ''])), {
    id: crypto.randomUUID(), photos: []
  }, values);
}

export function remainingSeconds(end, now = Date.now()) {
  return end === null ? 0 : Math.max(0, Math.ceil((end - now) / 1000));
}

export function webUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function bundledImage(image) {
  if (typeof image?.src !== 'string' ||
      !/^assets\/recipes\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(image.src) ||
      typeof image.alt !== 'string' || !image.alt.trim()) return null;
  return { src: image.src, alt: image.alt.trim() };
}

export function reviewedRecipes(content) {
  if (content?.schemaVersion !== 1 || !Array.isArray(content.recipes)) return [];
  const seen = new Set();
  return content.recipes.filter(recipe => {
    if (!recipe || recipe.reviewStatus !== 'reviewed' || typeof recipe.title !== 'string' ||
        !recipe.title.trim() || typeof recipe.id !== 'string' || !/^[\w-]{1,120}$/.test(recipe.id) ||
        seen.has(recipe.id) || (Object.hasOwn(recipe, 'method') && !isSmokingMethod(recipe.method)) ||
        !Array.isArray(recipe.sources) || !recipe.sources.length ||
        !recipe.sources.every(source => source && webUrl(source.url))) return false;
    seen.add(recipe.id);
    return true;
  }).map(recipe => ({
    ...recipe, method: recipe.method ?? '', kind: 'library', photos: [],
    primaryImage: bundledImage(recipe.primaryImage),
    servingImages: Array.isArray(recipe.servingImages) ? recipe.servingImages.map(bundledImage).filter(Boolean) : []
  }));
}

export const fixtureRecipe = {
  id: 'layout-sample', kind: 'fixture', title: 'Test fixture · Paper swatches',
  category: 'Layout sample', wood: 'Sample A', description: 'Non-food test fixture for search, favorites and printing.',
  ingredients: '2 paper swatches\n1 sample folder', steps: 'Arrange the swatches by color.\nRecord which layout you prefer.',
  equipment: 'Sample folder', notes: 'Printing and layout test only.'
};
