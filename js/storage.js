import { emptyData, validateData } from './data.js';

const databaseName = 'duanes-smoke-lab';
const storeName = 'lab';

export function openStorage(factory = indexedDB) {
  return new Promise((resolve, reject) => {
    const request = factory.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Smoke Lab windows and reload.'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

export function readStorage(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName).objectStore(storeName).get('current');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      try {
        const record = request.result;
        resolve(record ? { revision: record.revision, data: validateData(record.data) } :
          { revision: 0, data: emptyData() });
      } catch (error) {
        reject(error);
      }
    };
  });
}

export function writeStorage(db, data, expectedRevision) {
  const validated = validateData(data);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.get('current');
    let conflict;
    transaction.onabort = () => reject(conflict || transaction.error || new Error('Save canceled.'));
    transaction.oncomplete = () => resolve({ revision: expectedRevision + 1, data: validated });
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== expectedRevision) {
        conflict = new Error('Data changed in another window. Reload before saving.');
        transaction.abort();
        return;
      }
      store.put({ revision: expectedRevision + 1, data: validated }, 'current');
    };
  });
}

export const photoAccept = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';

async function compressPhoto(file) {
  if (!/^(image\/(jpeg|png|webp|gif|heic|heif))$/i.test(file.type) &&
      !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) {
    throw new Error('Choose a JPEG, PNG, WebP, GIF, HEIC or HEIF photo.');
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('This browser could not open the photo. Try selecting a JPEG from your photo library.');
    });
    const ratio = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    let width = Math.max(1, Math.round(image.naturalWidth * ratio));
    let height = Math.max(1, Math.round(image.naturalHeight * ratio));
    // Bound stored data even for high-entropy photos.
    while (true) {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      const data = canvas.toDataURL('image/jpeg', .82);
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= 700_000) return data;
      if (Math.max(width, height) <= 320) throw new Error('This photo could not be compressed.');
      width = Math.max(1, Math.floor(width * .75));
      height = Math.max(1, Math.floor(height * .75));
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readPhotos(fileList) {
  const photos = [];
  for (const file of fileList) photos.push(await compressPhoto(file));
  return photos;
}
