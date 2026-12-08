import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { reviewedRecipes, pelletOptions, isReviewedGuide } from '../js/data.js';

const readContent = name => JSON.parse(readFileSync(new URL('../content/' + name + '.json', import.meta.url)));

test('bundled reviewed recipes render from the catalog and reference available assets', () => {
  const catalog = readContent('recipes');
  const visible = reviewedRecipes(catalog);
  assert.deepEqual(visible.map(recipe => recipe.id),
    catalog.recipes.filter(recipe => recipe.reviewStatus === 'reviewed').map(recipe => recipe.id));
  assert.ok(visible.length);
  for (const recipe of visible) {
    assert.ok(recipe.ingredients?.trim() && recipe.steps?.trim(), recipe.id);
    const expected = catalog.recipes.find(entry => entry.id === recipe.id);
    assert.equal(recipe.servingImages.length, expected.servingImages?.length ?? 0, recipe.id);
    if (expected.primaryImage) assert.ok(recipe.primaryImage, recipe.id);
    for (const image of [recipe.primaryImage, ...recipe.servingImages].filter(Boolean)) {
      assert.ok(existsSync(new URL('../' + image.src, import.meta.url)), image.src);
    }
    const rawPellets = expected.pelletRecommendations;
    const pellets = pelletOptions(recipe);
    if (!rawPellets?.length && recipe.wood) assert.equal(pellets[0]?.wood, recipe.wood);
    for (const pellet of rawPellets || []) {
      assert.ok(pellets.some(item => item.wood === pellet.wood && item.preferred === pellet.preferred &&
        item.intensity === (pellet.intensity ?? null)), recipe.id + ': ' + pellet.wood);
    }
  }
});

test('bundled guides meet the local renderer and wood guide contracts', () => {
  const guides = readContent('guides');
  assert.equal(guides.schemaVersion, 1);
  for (const entries of Object.values(guides).filter(Array.isArray)) {
    for (const entry of entries.filter(item => item.reviewStatus === 'reviewed')) {
      assert.ok(isReviewedGuide(entry), entry.title);
    }
  }
  for (const section of ['equipment', 'safety']) assert.ok(guides[section].some(isReviewedGuide));
  assert.ok(guides.woodPairings.length);
  assert.ok(guides.woodPairings.every(entry => entry.food && entry.wood));
});

test('the sockeye recipe identifies its required smoking schedule outside optional sources', () => {
  const recipe = reviewedRecipes(readContent('recipes'))
    .find(entry => entry.id === 'hot-smoked-alaskan-sockeye-salmon');
  assert.ok(recipe.requiredSources.some(link => link.url.includes('/food/smoking-fish.php')));
  assert.match(recipe.steps, /UAF smoking schedule/);
});
