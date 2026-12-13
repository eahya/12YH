/* ==========================================================================
   Bayanaat | بيانات — Multi-Store IndexedDB Persistence Layer (js/db.js)
   ========================================================================== */

(function (global) {
  const DB_NAME = 'BayanaatDB';
  const DB_VERSION = 1;

  let dbInstance = null;

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('users')) {
          const users = db.createObjectStore('users', { keyPath: 'id' });
          users.createIndex('email', 'email', { unique: true });
        }
        if (!db.objectStoreNames.contains('datasets')) {
          const datasets = db.createObjectStore('datasets', { keyPath: 'id' });
          datasets.createIndex('userId', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains('reports')) {
          const reports = db.createObjectStore('reports', { keyPath: 'id' });
          reports.createIndex('userId', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains('payments')) {
          const payments = db.createObjectStore('payments', { keyPath: 'id' });
          payments.createIndex('userId', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains('appState')) {
          db.createObjectStore('appState', { keyPath: 'key' });
        }
      };
      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        resolve(dbInstance);
      };
      request.onerror = (event) => reject(event.target.error);
    });
  }

  function generateId(prefix = 'id') {
    if (crypto && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function txStore(storeName, mode, callback) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = callback(store);
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } else {
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      }
    });
  }

  async function getAllByIndex(storeName, indexName, value) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  // ---------- Users ----------
  async function createUser({ name, email, password, language = 'ar' }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      throw new Error('EMAIL_EXISTS');
    }
    const passwordHash = await hashPassword(password);
    const user = {
      id: generateId('usr'),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      language,
      plan: 'free',
      subscriptionStatus: 'active',
      createdAt: new Date().toISOString()
    };
    await txStore('users', 'readwrite', (store) => store.add(user));
    return user;
  }

  async function getUserByEmail(email) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('users', 'readonly');
      const index = tx.objectStore('users').index('email');
      const req = index.get(email.trim().toLowerCase());
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getUserById(id) {
    return txStore('users', 'readonly', (store) => store.get(id));
  }

  async function updateUser(user) {
    await txStore('users', 'readwrite', (store) => store.put(user));
    return user;
  }

  async function authenticateUser(email, password) {
    const user = await getUserByEmail(email);
    if (!user) return null;
    const hash = await hashPassword(password);
    if (hash !== user.passwordHash) return null;
    return user;
  }

  // ---------- Datasets (Strict Per-User Isolation) ----------
  async function saveDataset(userId, dataset) {
    const record = {
      ...dataset,
      id: dataset.id || generateId('ds'),
      userId,
      uploadedAt: dataset.uploadedAt || new Date().toISOString()
    };
    await txStore('datasets', 'readwrite', (store) => store.put(record));
    await setActiveDatasetId(userId, record.id);
    return record;
  }

  async function getUserDatasets(userId) {
    const list = await getAllByIndex('datasets', 'userId', userId);
    return list.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  }

  async function getDatasetById(userId, datasetId) {
    const ds = await txStore('datasets', 'readonly', (store) => store.get(datasetId));
    if (!ds || ds.userId !== userId) return null;
    return ds;
  }

  async function deleteDataset(userId, datasetId) {
    const ds = await getDatasetById(userId, datasetId);
    if (!ds) return false;
    await txStore('datasets', 'readwrite', (store) => store.delete(datasetId));
    const activeId = await getActiveDatasetId(userId);
    if (activeId === datasetId) {
      const remaining = await getUserDatasets(userId);
      await setActiveDatasetId(userId, remaining[0] ? remaining[0].id : null);
    }
    return true;
  }

  // ---------- Active Dataset State ----------
  async function setActiveDatasetId(userId, datasetId) {
    const key = `activeDataset_${userId}`;
    await txStore('appState', 'readwrite', (store) => store.put({ key, value: datasetId }));
  }

  async function getActiveDatasetId(userId) {
    const key = `activeDataset_${userId}`;
    const res = await txStore('appState', 'readonly', (store) => store.get(key));
    return res ? res.value : null;
  }

  async function getActiveDataset(userId) {
    const id = await getActiveDatasetId(userId);
    if (id) {
      const ds = await getDatasetById(userId, id);
      if (ds) return ds;
    }
    const all = await getUserDatasets(userId);
    if (all.length > 0) {
      await setActiveDatasetId(userId, all[0].id);
      return all[0];
    }
    return null;
  }

  // ---------- Reports ----------
  async function saveReport(userId, report) {
    const record = {
      ...report,
      id: report.id || generateId('rep'),
      userId,
      createdAt: report.createdAt || new Date().toISOString()
    };
    await txStore('reports', 'readwrite', (store) => store.put(record));
    return record;
  }

  async function getUserReports(userId) {
    const list = await getAllByIndex('reports', 'userId', userId);
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function deleteReport(userId, reportId) {
    const rep = await txStore('reports', 'readonly', (store) => store.get(reportId));
    if (!rep || rep.userId !== userId) return false;
    await txStore('reports', 'readwrite', (store) => store.delete(reportId));
    return true;
  }

  // ---------- Payments ----------
  async function savePayment(userId, payment) {
    const record = {
      ...payment,
      id: payment.id || generateId('pay'),
      userId,
      createdAt: payment.createdAt || new Date().toISOString()
    };
    await txStore('payments', 'readwrite', (store) => store.put(record));
    return record;
  }

  async function getUserPayments(userId) {
    const list = await getAllByIndex('payments', 'userId', userId);
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  // ---------- Backup & Restore ----------
  async function exportUserBackup(userId) {
    const user = await getUserById(userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    const datasets = await getUserDatasets(userId);
    const reports = await getUserReports(userId);
    const payments = await getUserPayments(userId);
    const activeDatasetId = await getActiveDatasetId(userId);

    const safeUser = { ...user };
    delete safeUser.passwordHash;

    return {
      app: 'Bayanaat',
      version: 1,
      exportedAt: new Date().toISOString(),
      user: safeUser,
      activeDatasetId,
      datasets,
      reports,
      payments
    };
  }

  async function restoreUserBackup(userId, backup) {
    if (!backup || backup.app !== 'Bayanaat' || !Array.isArray(backup.datasets) || !Array.isArray(backup.reports)) {
      throw new Error('INVALID_BACKUP_FORMAT');
    }
    for (const ds of backup.datasets) {
      await txStore('datasets', 'readwrite', (store) =>
        store.put({ ...ds, userId })
      );
    }
    for (const rep of backup.reports) {
      await txStore('reports', 'readwrite', (store) =>
        store.put({ ...rep, userId })
      );
    }
    if (Array.isArray(backup.payments)) {
      for (const pay of backup.payments) {
        await txStore('payments', 'readwrite', (store) =>
          store.put({ ...pay, userId })
        );
      }
    }
    if (backup.activeDatasetId) {
      await setActiveDatasetId(userId, backup.activeDatasetId);
    }
    return {
      datasetsCount: backup.datasets.length,
      reportsCount: backup.reports.length
    };
  }

  global.BayanaatDB = {
    openDB,
    hashPassword,
    createUser,
    getUserByEmail,
    getUserById,
    updateUser,
    authenticateUser,
    saveDataset,
    getUserDatasets,
    getDatasetById,
    deleteDataset,
    setActiveDatasetId,
    getActiveDatasetId,
    getActiveDataset,
    saveReport,
    getUserReports,
    deleteReport,
    savePayment,
    getUserPayments,
    exportUserBackup,
    restoreUserBackup
  };
})(window);
