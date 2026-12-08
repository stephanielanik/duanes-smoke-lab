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

export function readPhotos(fileList) {
  return Promise.all([...fileList].map(file => new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) ||
        file.size > 2_950_000) {
      reject(new Error('Choose JPEG, PNG, WebP or GIF photos under 2.95 MB each.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  })));
}
