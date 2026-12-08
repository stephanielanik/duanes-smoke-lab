import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  backupCounts, blankRecord, decodeBackup, emptyData, encodeBackup,
  recipeFields, remainingSeconds, reviewedRecipes, validateData
} from '../js/data.js';

test('backup preserves photos, favorites, settings and recipe data', () => {
  const data = emptyData();
  const recipe = blankRecord(recipeFields, {
    title: '<b>Paper swatches</b>',
    photos: ['data:image/png;base64,aGVsbG8=']
  });
  data.recipes.push(recipe);
  data.favorites.push('personal:' + recipe.id);
  data.settings.theme = 'dark';
  assert.deepEqual(decodeBackup(encodeBackup(data)), data);
  assert.deepEqual(backupCounts(data), { recipes: 1, experiments: 0, favorites: 1, photos: 1 });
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
