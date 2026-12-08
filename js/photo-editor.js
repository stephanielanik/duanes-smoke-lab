import { primaryPhotoIndex } from './data.js';
import { photoAccept, readPhotos } from './storage.js';

// The editor keeps primary identity separate from display order.
export function photoEditor(record, ui, submit) {
  const { actions, button, el, field, p } = ui;
  const items = record.photos.map(src => ({ src }));
  let primary = items[primaryPhotoIndex(record)];
  const list = el('div');
  const status = el('p', { role: 'status' });
  const library = el('input', { type: 'file', accept: photoAccept, multiple: true, onchange: add });
  const camera = el('input', { type: 'file', accept: 'image/*', capture: 'environment', onchange: add });

  function render() {
    list.replaceChildren(...items.map((item, index) => {
      const shift = offset => {
        const other = index + offset;
        [items[index], items[other]] = [items[other], items[index]];
        render();
        list.children[other].querySelector(offset < 0 ? '.move-up' : '.move-down').focus();
      };
      const choose = button(item === primary ? 'Primary photo' : 'Make primary', () => {
        primary = item;
        render();
        list.children[index].querySelector('.choose-primary').focus();
      });
      choose.className = 'choose-primary';
      choose.setAttribute('aria-pressed', String(item === primary));
      const up = button('Move up', () => shift(-1));
      up.className = 'move-up';
      up.disabled = index === 0;
      const down = button('Move down', () => shift(1));
      down.className = 'move-down';
      down.disabled = index === items.length - 1;
      const remove = button('Remove photo', () => {
        items.splice(index, 1);
        if (primary === item) primary = items[0];
        render();
        (list.children[Math.min(index, items.length - 1)]?.querySelector('.choose-primary') || library).focus();
        status.textContent = 'Photo removed.';
      });
      return el('article', { class: 'card', 'aria-label': 'Photo ' + (index + 1) },
        el('img', { class: 'photo', alt: 'Recipe photo ' + (index + 1), src: item.src }),
        actions(choose, up, down, remove));
    }));
    library.disabled = camera.disabled = items.length >= 8;
  }

  async function add(event) {
    const input = event.currentTarget;
    const files = [...input.files];
    input.value = '';
    if (!files.length) return;
    if (items.length + files.length > 8) {
      status.textContent = 'Keep up to eight photos per recipe.';
      return;
    }
    submit.disabled = library.disabled = camera.disabled = true;
    status.textContent = 'Preparing photos…';
    try {
      items.push(...(await readPhotos(files)).map(src => ({ src })));
      primary ||= items[0];
      status.textContent = 'Photos ready. Save the recipe to keep them.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
      render();
    }
  }

  render();
  return {
    node: el('section', {}, el('h3', {}, 'Recipe photos'),
      p('Choose a primary photo for the library, recipe header and Full Color print.'),
      list, field('Take a photo', camera), field('Choose photos from library', library), status),
    values: () => ({ photos: items.map(item => item.src), primaryPhoto: primary ? items.indexOf(primary) : null })
  };
}
