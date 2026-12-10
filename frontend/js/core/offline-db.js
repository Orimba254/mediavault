// IndexedDB queue persistence. Edit here to change the database name, quota or record storage.
const DB_NAME = 'mediavault-field-demo-v1';
const STORE = 'submissions';
const LIMIT = 100 * 1024 * 1024;
let connection;
export function openQueue() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('IndexedDB is unavailable. No files have been saved.'));
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other MediaVault tabs and retry.'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
  }).catch(error => { connection = undefined; throw error; });
  return connection;
}
export async function listRecords() {
  const db = await openQueue();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject(tx.error || req.error);
  });
}
// Every mutation runs in a single read/write transaction; success means committed.
export async function mutateRecords(change) {
  const db = await openQueue();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.getAll();
    let result, failure;
    req.onsuccess = () => {
      try {
        const records = req.result;
        const mutation = change(records);
        if (!mutation || !Array.isArray(mutation.put) || !Array.isArray(mutation.remove)) throw new Error('Invalid queue mutation.');
        const remaining = new Map(records.map(r => [r.id, r]));
        for (const id of mutation.remove) remaining.delete(id);
        for (const r of mutation.put) remaining.set(r.id, r);
        const bytes = [...remaining.values()].reduce((n, r) => n + (r.fileBlob?.size || 0), 0);
        if (bytes > LIMIT) throw new Error('Demo queue limit is 100 MiB. Delete a submission and retry.');
        for (const id of mutation.remove) store.delete(id);
        for (const r of mutation.put) store.put(r);
        result = mutation.result;
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = tx.onerror = () => reject(failure || tx.error || new Error('Queue transaction failed.'));
  });
}
