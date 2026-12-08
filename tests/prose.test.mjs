import assert from 'node:assert/strict';
import { test } from 'node:test';
import { proseBlocks } from '../js/views.js';

test('recipe prose keeps nested bullets under the preceding item and resets at headings', () => {
  const text = [
    '### Whole Vegetables', '- Whole pieces', '  - Large pieces', '    - Quartered',
    '  - Small pieces', '- Crumbled topping', '', '### Make Your Own Smoked Seasonings',
    '- **Sample blend**', '  - First ingredient', '  - Second ingredient'
  ].join('\n');
  const [first, vegetables, second, seasoning] = proseBlocks(text);
  assert.equal(first.text, 'Whole Vegetables');
  assert.equal(second.text, 'Make Your Own Smoked Seasonings');
  assert.deepEqual(vegetables.items.map(item => item.text), ['Whole pieces', 'Crumbled topping']);
  const children = vegetables.items[0].children[0];
  assert.deepEqual(children.items.map(item => item.text), ['Large pieces', 'Small pieces']);
  assert.equal(children.items[0].children[0].items[0].text, 'Quartered');
  assert.equal(seasoning.items[0].text, '**Sample blend**');
  assert.deepEqual(seasoning.items[0].children[0].items.map(item => item.text), ['First ingredient', 'Second ingredient']);
});

test('legacy recipe prose keeps paragraph boundaries, mixed bullet markers and numbering', () => {
  const blocks = proseBlocks('Sweet Heat: A variation.\nMore text.\n\n• Alpha\n* Beta\n- Gamma\n3. Third\n4. Fourth');
  assert.deepEqual(blocks.map(block => block.type), ['p', 'ul', 'ol']);
  assert.deepEqual(blocks[0].lines, ['Sweet Heat: A variation.', 'More text.']);
  assert.deepEqual(blocks[1].items.map(item => item.text), ['Alpha', 'Beta', 'Gamma']);
  assert.deepEqual(blocks[2].items.map(item => item.number), [3, 4]);
});
