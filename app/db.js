(function(){
  const DB_NAME = 'writer-app-db';
  const DB_VERSION = 1;

  function openDB(){
    return new Promise((resolve, reject) => {
      if(!('indexedDB' in window)) return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if(!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if(!db.objectStoreNames.contains('backups')) db.createObjectStore('backups', {keyPath:'id', autoIncrement:true});
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function withStore(mode, fn){
    const db = await openDB();
    if(!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['kv','backups'], mode);
      const kv = tx.objectStore('kv');
      const backups = tx.objectStore('backups');
      fn({kv,backups,tx,db}, resolve, reject);
      tx.oncomplete = () => {};
      tx.onabort = tx.onerror = () => {};
    });
  }

  async function getState(){
    const db = await openDB();
    if(!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction('kv','readonly');
      const store = tx.objectStore('kv');
      const req = store.get('state');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  async function setState(state){
    const db = await openDB();
    if(!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction('kv','readwrite');
      const store = tx.objectStore('kv');
      const req = store.put(state, 'state');
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  }

  async function getImported(){
    const db = await openDB();
    if(!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction('kv','readonly');
      const store = tx.objectStore('kv');
      const req = store.get('imported');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  async function setImported(list){
    const db = await openDB();
    if(!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction('kv','readwrite');
      const store = tx.objectStore('kv');
      const req = store.put(list, 'imported');
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  }

  async function addBackup(backup){
    const db = await openDB();
    if(!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction('backups','readwrite');
      const store = tx.objectStore('backups');
      const req = store.add(backup);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  }

  async function getBackups(){
    const db = await openDB();
    if(!db) return [];
    return new Promise((resolve) => {
      const tx = db.transaction('backups','readonly');
      const store = tx.objectStore('backups');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  async function migrateFromLocalStorage(){
    if(!('indexedDB' in window)) return false;
    const db = await openDB();
    if(!db) return false;
    // check if state already present
    const existing = await getState();
    if(existing) return false;
    try {
      const stateText = localStorage.getItem('writerAppState');
      const importedText = localStorage.getItem('writerAppImportedMarkdownFiles');
      const backupsText = localStorage.getItem('writerAppBackups');
      if(stateText){
        const obj = JSON.parse(stateText);
        await setState(obj);
      }
      if(importedText){
        const list = JSON.parse(importedText);
        await setImported(list);
      }
      if(backupsText){
        const list = JSON.parse(backupsText);
        for(const b of list.slice().reverse()){
          try { await addBackup(b); } catch(e){}
        }
      }
      return true;
    } catch (err){
      return false;
    }
  }

  if(typeof module !== 'undefined' && module.exports){
    module.exports = {getState,setState,getImported,setImported,addBackup,getBackups,migrateFromLocalStorage};
  }
  if(typeof globalThis !== 'undefined'){
    globalThis.DB = globalThis.DB || {};
    Object.assign(globalThis.DB, {getState,setState,getImported,setImported,addBackup,getBackups,migrateFromLocalStorage});
  }
})();
