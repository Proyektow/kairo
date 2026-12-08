const DB_NAME = 'kairo_db';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const STORE_BACKGROUNDS = 'backgrounds';

const memoryFallback = {
  sessions: new Map(),
  backgrounds: new Map(),
};

let dbPromise = null;

function hasIndexedDB() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

export function openDB() {
  if (dbPromise) return dbPromise;
  if (!hasIndexedDB()) {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
          store.createIndex('startedAt', 'startedAt', { unique: false });
          store.createIndex('dateKey', 'dateKey', { unique: false });
          store.createIndex('tagId', 'tagId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_BACKGROUNDS)) {
          db.createObjectStore(STORE_BACKGROUNDS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function runTx(storeName, mode, operation) {
  return openDB().then((db) => {
    if (!db) return operation(null);
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const result = operation(store, tx);
        tx.oncomplete = () => resolve(result instanceof Promise ? result : result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
  });
}

export async function addSession(record) {
  const db = await openDB();
  if (!db) {
    memoryFallback.sessions.set(record.id, record);
    return record;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return record;
}

export async function getAllSessions() {
  const db = await openDB();
  if (!db) {
    return Array.from(memoryFallback.sessions.values()).sort((a, b) => b.startedAt - a.startedAt);
  }
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readonly');
    const req = tx.objectStore(STORE_SESSIONS).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return rows.sort((a, b) => b.startedAt - a.startedAt);
}

export async function deleteSession(id) {
  const db = await openDB();
  if (!db) {
    memoryFallback.sessions.delete(id);
    return;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateSessionTag(sessionId, { tagId, tagName, tagColor }) {
  const db = await openDB();
  if (!db) {
    const existing = memoryFallback.sessions.get(sessionId);
    if (!existing) return null;
    const updated = { ...existing, tagId, tagName, tagColor };
    memoryFallback.sessions.set(sessionId, updated);
    return updated;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    const store = tx.objectStore(STORE_SESSIONS);
    const getReq = store.get(sessionId);
    let updatedRecord = null;
    getReq.onsuccess = () => {
      const existing = getReq.result;
      if (!existing) return;
      updatedRecord = { ...existing, tagId, tagName, tagColor };
      store.put(updatedRecord);
    };
    tx.oncomplete = () => resolve(updatedRecord);
    tx.onerror = () => reject(tx.error);
  });
}

export async function bulkPutSessions(records) {
  if (!Array.isArray(records) || records.length === 0) return;
  const db = await openDB();
  if (!db) {
    for (const r of records) memoryFallback.sessions.set(r.id, r);
    return;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    const store = tx.objectStore(STORE_SESSIONS);
    for (const r of records) store.put(r);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSessions() {
  const db = await openDB();
  if (!db) {
    memoryFallback.sessions.clear();
    return;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveBackground(entry) {
  const db = await openDB();
  if (!db) {
    memoryFallback.backgrounds.set(entry.id, entry);
    return entry;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BACKGROUNDS, 'readwrite');
    tx.objectStore(STORE_BACKGROUNDS).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return entry;
}

export async function getBackground(id) {
  if (!id) return null;
  const db = await openDB();
  if (!db) {
    return memoryFallback.backgrounds.get(id) || null;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BACKGROUNDS, 'readonly');
    const req = tx.objectStore(STORE_BACKGROUNDS).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllBackgrounds() {
  const db = await openDB();
  if (!db) {
    return Array.from(memoryFallback.backgrounds.values()).sort((a, b) => b.createdAt - a.createdAt);
  }
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BACKGROUNDS, 'readonly');
    const req = tx.objectStore(STORE_BACKGROUNDS).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteBackground(id) {
  const db = await openDB();
  if (!db) {
    memoryFallback.backgrounds.delete(id);
    return;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BACKGROUNDS, 'readwrite');
    tx.objectStore(STORE_BACKGROUNDS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function compressImageFile(file, maxDim = 2560, quality = 0.88) {
  if (!file || typeof document === 'undefined') return file;
  if (!file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outMime = file.type === 'image/png' && file.size < 900_000 ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            resolve(blob || file);
          },
          outMime,
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
