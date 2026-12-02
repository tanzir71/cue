// A tiny IndexedDB wrapper: database `cue`, store `sounds`, values are the user's original files.
const DB = 'cue';
const STORE = 'sounds';

let opening: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    opening.catch(() => (opening = null));
  }
  return opening;
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const sounds = {
  get: (id: string) => run<Blob | undefined>('readonly', (s) => s.get(id)),
  put: (id: string, blob: Blob) => run('readwrite', (s) => s.put(blob, id)),
  delete: (id: string) => run('readwrite', (s) => s.delete(id)),
  keys: () => run<IDBValidKey[]>('readonly', (s) => s.getAllKeys()),
};
