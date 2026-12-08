import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  backupCounts, blankRecord, decodeBackup, emptyData, encodeBackup,
  experimentFields, recipeFields, remainingSeconds, reviewedRecipes, validateData
} from '../js/data.js';

test('backup preserves photos, favorites, settings and recipe data', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, {
    title: '<b>Paper swatches</b>', method: 'hot',
    photos: ['data:image/png;base64,aGVsbG8=']
  });
  data.recipes.push(recipe);
  data.experiments.push(blankRecord(experimentFields, { title: 'Layout trial', method: 'cold' }));
  data.favorites.push('personal:' + recipe.id);
  data.settings.theme = 'dark';
  assert.deepEqual(decodeBackup(encodeBackup(data)), data);
  assert.deepEqual(backupCounts(data), { recipes: 1, experiments: 1, favorites: 1, notes: 0, photos: 1 });
});

test('reject malformed backups, future versions and unsafe photo URLs', () => {
  assert.throws(() => decodeBackup('{'), SyntaxError);
  assert.throws(() => decodeBackup('{}'), /Choose a Smoke Lab backup/);
  assert.throws(() => validateData({ ...emptyData(), schemaVersion: 2 }), /Unsupported data version/);
  const data = emptyData();
  data.recipes.push(blankRecord(recipeFields, { title: 'Paper', photos: ['https://example.com/file.png'] }));
  assert.throws(() => validateData(data), /Invalid recipe photo/);
  data.recipes[0].photos = [];
  data.recipes.push({ ...data.recipes[0] });
  assert.throws(() => validateData(data), /duplicate recipe ID/);
});

test('only individually reviewed entries with web sources enter the library', () => {
  const record = { id: 'sample', title: 'Sample', reviewStatus: 'reviewed' };
  const content = {
    schemaVersion: 1,
    recipes: [
      { ...record, id: 'pending', reviewStatus: 'pending', sources: [{ url: 'https://example.com' }] },
      { ...record, sources: [{ url: 'javascript:void(0)' }] },
      { ...record, sources: [{ url: 'https://example.com' }] }
    ]
  };
  assert.deepEqual(reviewedRecipes(content).map(recipe => recipe.id), ['sample']);
});

test('timer derives remaining seconds from wall-clock time', () => {
  assert.equal(remainingSeconds(11_000, 9_999), 2);
  assert.equal(remainingSeconds(11_000, 11_001), 0);
  assert.equal(remainingSeconds(null, 9_999), 0);
});

test('legacy version 1 records and backups retain an unspecified smoking method', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, { title: 'Old layout' });
  const experiment = blankRecord(experimentFields, { title: 'Old trial' });
  delete recipe.method;
  delete experiment.method;
  data.recipes.push(recipe);
  data.experiments.push(experiment);
  const stored = validateData(data);
  const restored = decodeBackup(JSON.stringify({ format: 'duanes-smoke-lab', data }));
  assert.deepEqual(stored, restored);
  assert.deepEqual(restored.recipes[0], { ...recipe, method: '' });
  assert.deepEqual(restored.experiments[0], { ...experiment, method: '' });
  recipe.method = 'steam';
  assert.throws(() => validateData(data), /Invalid smoking method/);
});

test('catalog entries support both methods and a missing legacy method', () => {
  const recipe = {
    title: 'Paper swatches', reviewStatus: 'reviewed', sources: [{ url: 'https://example.invalid' }]
  };
  const recipes = [
    { ...recipe, id: 'cold', method: 'cold' },
    { ...recipe, id: 'hot', method: 'hot' },
    { ...recipe, id: 'unknown' },
    { ...recipe, id: 'invalid', method: 'toString' }
  ];
  assert.deepEqual(reviewedRecipes({ schemaVersion: 1, recipes }).map(entry => [entry.id, entry.method]),
    [['cold', 'cold'], ['hot', 'hot'], ['unknown', '']]);
});

test('catalog photography accepts only local WebP paths with descriptive alt text', () => {
  const primary = { src: 'assets/recipes/swatches/primary.webp', alt: 'Paper swatches in a fan' };
  const serving = { src: 'assets/recipes/swatches/grid.webp', alt: 'Paper swatches in a grid' };
  const [recipe] = reviewedRecipes({ schemaVersion: 1, recipes: [{
    id: 'swatches', title: 'Paper swatches', reviewStatus: 'reviewed',
    sources: [{ url: 'https://example.invalid' }],
    primaryImage: primary,
    servingImages: [
      serving,
      { ...serving, src: 'https://example.invalid/grid.webp' },
      { ...serving, src: 'assets/recipes/swatches/../grid.webp' },
      { ...serving, alt: ' ' },
      { ...serving, src: 'assets/recipes/swatches/grid.png' }
    ]
  }] });
  assert.deepEqual(recipe.primaryImage, primary);
  assert.deepEqual(recipe.servingImages, [serving]);
});

test('print settings and primary photo survive a backup round trip', () => {
  const data = emptyData();
  const first = 'data:image/png;base64,QQ==';
  const second = 'data:image/jpeg;base64,Qg==';
  data.recipes.push(blankRecord(recipeFields, {
    title: 'Old layout', photos: [first, second], primaryPhoto: 1,
    criticalSafety: 'Required fixture text',
    pelletRecommendations: [{ wood: 'A', intensity: 2 }, { wood: 'B', intensity: null }]
  }));
  data.settings.print.size = 'card';
  data.settings.print.style = 'color';
  data.settings.print.photos = true;
  assert.deepEqual(decodeBackup(encodeBackup(data)), data);
  delete data.settings.print;
  const legacy = validateData(data);
  assert.equal(legacy.settings.print.style, 'ink');
  assert.equal(legacy.settings.print.photos, false);
  assert.equal(legacy.recipes[0].primaryPhoto, 1);
});

test('multiple preferred woods and legacy unrated pellets survive backup restore', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, { title: 'Pellet fixture', pelletRecommendations: [
    { wood: 'A', intensity: 2, preferred: true }, { wood: 'B', intensity: null, preferred: true },
    { wood: 'C', intensity: null }, { wood: 'D', intensity: 5, preferred: false }
  ] });
  data.recipes.push(recipe);
  assert.deepEqual(decodeBackup(encodeBackup(data)).recipes[0], recipe);
  recipe.pelletRecommendations[0].preferred = 'true';
  assert.throws(() => validateData(data), /Invalid pellet recommendations/);
});

test('new print defaults leave notes and references off without changing saved choices', () => {
  const data = emptyData();
  assert.equal(data.settings.print.supplemental, true);
  assert.equal(data.settings.print.notes, false);
  assert.equal(data.settings.print.handwriting, false);
  assert.equal(data.settings.print.sources, false);
  Object.assign(data.settings.print, { supplemental: false, notes: true, sources: true });
  assert.deepEqual(decodeBackup(encodeBackup(data)).settings.print, data.settings.print);
});

test('required instruction references survive a personal recipe backup', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, { title: 'Reference test', requiredSources: [
    { url: 'https://example.invalid/reference', label: 'Required reference' }
  ] });
  data.recipes.push(recipe);
  assert.deepEqual(decodeBackup(encodeBackup(data)).recipes[0], recipe);
  recipe.requiredSources[0].url = 'javascript:alert(1)';
  assert.throws(() => validateData(data), /Invalid required references/);
});

test('recipe notes round-trip separately from bundled and personal recipe data', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, { title: 'Paper swatches', notes: 'Original editorial tip' });
  data.recipes.push(recipe);
  data.recipeNotes['library:sample'] = 'Dad’s first batch\nTry the other sample.';
  data.recipeNotes['personal:' + recipe.id] = 'A personal copy has its own notes.';
  assert.deepEqual(decodeBackup(encodeBackup(data)), data);
  data.recipeNotes['library:sample'] = { note: 'Unexpected object' };
  assert.throws(() => validateData(data), /Invalid recipe note/);
});

test('legacy personal notes migrate without moving tips or reviving cleared notes', () => {
  const data = emptyData();
  delete data.recipeNotes;
  const recipe = blankRecord(recipeFields, { title: 'Old recipe', notes: 'Keep as a tip', personalNotes: 'Legacy note' });
  data.recipes.push(recipe);
  const key = 'personal:' + recipe.id;
  const restored = decodeBackup(JSON.stringify({ format: 'duanes-smoke-lab', data }));
  assert.equal(restored.recipeNotes[key], 'Legacy note');
  assert.equal(restored.recipes[0].notes, 'Keep as a tip');
  assert.equal(Object.hasOwn(restored.recipes[0], 'personalNotes'), false);
  delete restored.recipeNotes[key];
  assert.equal(decodeBackup(encodeBackup(restored)).recipeNotes[key], undefined);
});
