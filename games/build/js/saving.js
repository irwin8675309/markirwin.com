// ============================================================
// Build — saving.js
// IndexedDB persistence for saved creations + autosave recovery.
// Stores environment, objects, decorations, camera and a thumbnail.
// ============================================================
import { STORAGE } from './config.js';

let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(STORAGE.dbName, STORAGE.dbVersion);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORAGE.storeCreations)) {
        const s = db.createObjectStore(STORAGE.storeCreations, { keyPath: 'id' });
        s.createIndex('updated', 'updated');
      }
      if (!db.objectStoreNames.contains(STORAGE.storeMeta)) {
        db.createObjectStore(STORAGE.storeMeta);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

function tx(store, mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    try { result = fn(s); } catch (e) { reject(e); return; }
    t.oncomplete = () => resolve(result && result.__req ? result.__req.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

function reqWrap(request) { return { __req: request }; }

// ---- public API ----------------------------------------------
export async function saveCreation(record) {
  record.updated = Date.now();
  return tx(STORAGE.storeCreations, 'readwrite', s => reqWrap(s.put(record)));
}

export async function listCreations() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORAGE.storeCreations, 'readonly');
    const s = t.objectStore(STORAGE.storeCreations);
    const all = s.getAll();
    all.onsuccess = () => {
      const arr = all.result || [];
      arr.sort((a, b) => b.updated - a.updated);
      resolve(arr);
    };
    all.onerror = () => reject(all.error);
  });
}

export async function getCreation(id) {
  return tx(STORAGE.storeCreations, 'readonly', s => reqWrap(s.get(id)));
}

export async function deleteCreation(id) {
  return tx(STORAGE.storeCreations, 'readwrite', s => reqWrap(s.delete(id)));
}

export async function clearCreations() {
  return tx(STORAGE.storeCreations, 'readwrite', s => reqWrap(s.clear()));
}

// ---- autosave (recovery) -------------------------------------
// One recovery save per world, so opening an empty world never
// overwrites the other one's recovery data.
const autosaveKeyFor = (env) => STORAGE.autosaveKey + '-' + env;

export async function writeAutosave(record) {
  record.updated = Date.now();
  return tx(STORAGE.storeMeta, 'readwrite', s => reqWrap(s.put(record, autosaveKeyFor(record.env))));
}

export async function readAutosave(env) {
  const rec = await tx(STORAGE.storeMeta, 'readonly', s => reqWrap(s.get(autosaveKeyFor(env))));
  if (rec) return rec;
  // Older versions kept a single shared save; use it if it belongs to this world.
  const legacy = await tx(STORAGE.storeMeta, 'readonly', s => reqWrap(s.get(STORAGE.autosaveKey)));
  return legacy && legacy.env === env ? legacy : null;
}

export async function clearAutosave() {
  return tx(STORAGE.storeMeta, 'readwrite', s => reqWrap(s.delete(STORAGE.autosaveKey)));
}