(function(){
  const STORAGE_KEY = 'writerAppState';
  const BACKUP_KEY = 'writerAppBackups';
  const IMPORTED_FILES_KEY = 'writerAppImportedMarkdownFiles';
  const DEFAULT_DOC = {
    id: 'book-' + Date.now(),
    title: 'Untitled Book',
    content: '',
    settings: {
      coverTitle: '',
      coverSubtitle: '',
      coverImageUrl: '',
      coverColor: '#2b6cb0',
      coverStyle: 'modern',
      showCover: false,
      themeEnabled: false
    }
  };

  const COVER_GALLERY = [
    {
      name: 'Sunset Gradient',
      url: 'data:image/svg+xml;base64,' + btoa(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">
          <defs>
            <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ff9a9e"/>
              <stop offset="100%" stop-color="#fad0c4"/>
            </linearGradient>
          </defs>
          <rect width="400" height="600" fill="url(#g)"/>
        </svg>`.trim())
    },
    {
      name: 'Forest',
      url: 'data:image/svg+xml;base64,' + btoa(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">
          <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#2b7a57"/>
              <stop offset="100%" stop-color="#134e4a"/>
            </linearGradient>
          </defs>
          <rect width="400" height="600" fill="url(#g)"/>
          <circle cx="120" cy="220" r="90" fill="#1f453d" opacity="0.65"/>
          <circle cx="280" cy="320" r="130" fill="#215d4d" opacity="0.55"/>
        </svg>`.trim())
    },
    {
      name: 'Ocean Light',
      url: 'data:image/svg+xml;base64,' + btoa(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">
          <defs>
            <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#a5f3fc"/>
              <stop offset="100%" stop-color="#38bdf8"/>
            </linearGradient>
          </defs>
          <rect width="400" height="600" fill="url(#g)"/>
          <path d="M0 420 C 120 360 280 520 400 460 L400 600 L0 600 Z" fill="#38bdf8" opacity="0.3"/>
        </svg>`.trim())
    }
  ];

  const el = {};
  let state = null;
  let importedMarkdownFiles = [];
  let autosaveTimer = null;

  async function init(){
    registerElements();
    // try reading from local IndexedDB first
    try {
      if(globalThis.DB && typeof globalThis.DB.getState === 'function'){
        // if DB exists but empty, migrate localStorage into it
        if(typeof globalThis.DB.migrateFromLocalStorage === 'function'){
          await globalThis.DB.migrateFromLocalStorage().catch(()=>{});
        }
        const dbState = await globalThis.DB.getState();
        const dbImported = await globalThis.DB.getImported();
        if(dbImported) importedMarkdownFiles = dbImported;
        if(dbState){
          state = dbState;
        } else {
          loadState();
        }
      } else {
        loadState();
      }
    } catch (err){
      loadState();
    }

    bindEvents();
    render();
    applyFont();
    const doc = getCurrentDoc();
    if(doc?.settings.themeEnabled){
      applyThemeFromColor(doc.settings.coverColor);
    }
    if(state.autosave){
      scheduleAutosave();
    }
  }

  function registerElements(){
    el.treeRoot = document.getElementById('treeRoot');
    el.title = document.getElementById('title');
    el.editor = document.getElementById('editor');
    el.wordCount = document.getElementById('wordCount');
    el.status = document.getElementById('status');
    el.exportFormat = document.getElementById('exportFormat');
    el.exportFrontmatterMode = document.getElementById('exportFrontmatterMode');
    el.autosaveToggle = document.getElementById('autosaveToggle');
    el.autosaveInterval = document.getElementById('autosaveInterval');
    el.newBookBtn = document.getElementById('newFolderBtn');
    el.newDocBtn = document.getElementById('newDocBtn');
    el.saveBtn = document.getElementById('saveBtn');
    el.exportBtn = document.getElementById('exportBtn');
    el.importFile = document.getElementById('importFile');
    el.exportStateBtn = document.getElementById('exportStateBtn');
    el.importStateFile = document.getElementById('importStateFile');
    el.clearStorageBtn = document.getElementById('clearStorageBtn');
    el.backupsList = document.getElementById('backupsList');
    el.storageStats = document.getElementById('storageStats');
    el.importedFilesList = document.getElementById('importedFilesList');
    el.coverTitle = document.getElementById('coverTitle');
    el.coverSubtitle = document.getElementById('coverSubtitle');
    el.coverImageUrl = document.getElementById('coverImageUrl');
    el.coverGallery = document.getElementById('coverGallery');
    el.coverGalleryReset = document.getElementById('coverGalleryReset');
    el.coverColor = document.getElementById('coverColor');
    el.coverStyle = document.getElementById('coverStyle');
    el.showCover = document.getElementById('showCover');
    el.coverPreview = document.getElementById('coverPreview');
    el.fontSelector = document.getElementById('fontSelector');
    el.librarySearch = document.getElementById('librarySearch');
    el.searchResults = document.getElementById('searchResults');
    el.themeToggle = document.getElementById('themeToggle');
    el.uiModeToggle = document.getElementById('uiModeToggle');
    el.createBookModal = document.getElementById('createBookModal');
    el.modalBackdrop = document.getElementById('modalBackdrop');
    el.createBookForm = document.getElementById('createBookForm');
    el.modalBookTitle = document.getElementById('modalBookTitle');
    el.modalCoverTitle = document.getElementById('modalCoverTitle');
    el.modalCoverColor = document.getElementById('modalCoverColor');
    el.modalShowCover = document.getElementById('modalShowCover');
    el.modalCancel = document.getElementById('modalCancel');
  }

  function bindEvents(){
    document.addEventListener('DOMContentLoaded', () => {});
    el.title.addEventListener('input', () => {
      const doc = getCurrentDoc();
      if(!doc) return;
      doc.title = el.title.value.trim() || 'Untitled Book';
      saveState(false);
      renderTree();
    });

    el.editor.addEventListener('input', () => {
      const doc = getCurrentDoc();
      if(!doc) return;
      doc.content = el.editor.value;
      saveState(false);
      updateWordCount();
      renderStatus('Unsaved changes');
    });

    el.coverTitle.addEventListener('input', () => updateCoverSetting('coverTitle', el.coverTitle.value));
    el.coverSubtitle.addEventListener('input', () => updateCoverSetting('coverSubtitle', el.coverSubtitle.value));
    el.coverImageUrl.addEventListener('input', () => updateCoverSetting('coverImageUrl', el.coverImageUrl.value));
    el.coverGalleryReset.addEventListener('click', () => {
      updateCoverSetting('coverImageUrl', '');
      updateCoverSetting('showCover', false);
      renderCoverGallery();
      renderCoverPreview(getCurrentDoc().settings);
    });
    el.coverColor.addEventListener('input', () => {
      updateCoverSetting('coverColor', el.coverColor.value);
      if(getCurrentDoc()?.settings.themeEnabled){
        applyThemeFromColor(el.coverColor.value);
      }
    });
    el.coverStyle.addEventListener('change', () => updateCoverSetting('coverStyle', el.coverStyle.value));
    el.showCover.addEventListener('change', () => updateCoverSetting('showCover', el.showCover.checked));
    el.themeToggle.addEventListener('change', () => {
      const doc = getCurrentDoc();
      if(!doc) return;
      doc.settings.themeEnabled = el.themeToggle.checked;
      saveState(false);
      if(doc.settings.themeEnabled){
        applyThemeFromColor(doc.settings.coverColor);
      } else {
        resetTheme();
      }
      renderStatus(doc.settings.themeEnabled ? 'Theme enabled' : 'Theme disabled');
    });

    el.fontSelector.addEventListener('change', () => {
      state.fontFamily = el.fontSelector.value;
      saveState(false);
      applyFont();
      renderStatus('Font changed');
    });

    el.librarySearch.addEventListener('input', () => {
      const query = el.librarySearch.value.toLowerCase().trim();
      renderSearchResults(query);
    });

    el.newBookBtn.addEventListener('click', () => {
      openCreateBookModal();
    });

    el.newDocBtn.addEventListener('click', () => {
      createNewPage();
    });

    el.saveBtn.addEventListener('click', () => {
      saveState(true);
      renderStatus('Saved');
    });

    el.exportBtn.addEventListener('click', () => {
      exportCurrentDoc();
    });

    el.importFile.addEventListener('change', onImportFileChange);
    el.exportStateBtn.addEventListener('click', exportAppState);
    el.importStateFile.addEventListener('change', onImportStateChange);
    el.clearStorageBtn.addEventListener('click', clearAppStorage);
    el.treeRoot.addEventListener('click', onTreeClick);
    el.autosaveToggle.addEventListener('change', () => {
      state.autosave = el.autosaveToggle.checked;
      saveState(false);
      scheduleAutosave();
    });
    el.autosaveInterval.addEventListener('change', () => {
      state.autosaveInterval = Number(el.autosaveInterval.value);
      saveState(false);
      scheduleAutosave();
    });
    el.exportFormat.addEventListener('change', () => { state.exportFormat = el.exportFormat.value; saveState(false); });
    el.exportFrontmatterMode.addEventListener('change', () => { state.exportFrontmatterMode = el.exportFrontmatterMode.value; saveState(false); });
    if(el.uiModeToggle){
      el.uiModeToggle.addEventListener('change', () => {
        state.uiMode = el.uiModeToggle.checked ? 'light' : 'dark';
        applyUIMode();
        saveState(false);
      });
    }
    if(el.createBookForm){
      el.createBookForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = (el.modalBookTitle.value || 'New Book').trim();
        const coverTitle = el.modalCoverTitle.value || '';
        const coverColor = el.modalCoverColor.value || '#2b6cb0';
        const showCover = Boolean(el.modalShowCover.checked);
        createNewBook({title, settings:{coverTitle, coverColor, showCover}});
        closeCreateBookModal();
      });
      el.modalCancel.addEventListener('click', () => {
        closeCreateBookModal();
      });
      el.modalBackdrop.addEventListener('click', () => {
        closeCreateBookModal();
      });
    }
  }

  function openCreateBookModal(){
    if(!el.createBookModal) return;
    el.createBookModal.setAttribute('aria-hidden','false');
    el.modalBookTitle.value = '';
    el.modalCoverTitle.value = '';
    el.modalCoverColor.value = '#2b6cb0';
    el.modalShowCover.checked = false;
    el.modalBookTitle.focus();
  }

  function closeCreateBookModal(){
    if(!el.createBookModal) return;
    el.createBookModal.setAttribute('aria-hidden','true');
  }

  function onTreeClick(event){
    const item = event.target.closest('[data-id]');
    if(!item) return;
    const id = item.getAttribute('data-id');
    if(id){
      selectDoc(id);
    }
  }

  function loadState(){
    loadImportedFiles();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if(saved){
        state = JSON.parse(saved);
      }
    } catch (err){
      state = null;
    }
    if(!state || !Array.isArray(state.docs) || !state.docs.length){
      state = {
        docs: [DEFAULT_DOC],
        selectedId: DEFAULT_DOC.id,
        autosave: true,
        autosaveInterval: 6000,
        exportFormat: 'md',
        exportFrontmatterMode: 'replace',
        fontFamily: 'system',
        uiMode: 'dark'
      };
    }
    mergeImportedFilesIntoDocs();
    ensureStateShape();
  }

  function applyUIMode(){
    const mode = state.uiMode || 'dark';
    if(mode === 'light'){
      document.body.classList.add('light-mode');
      if(el.uiModeToggle) el.uiModeToggle.checked = true;
    } else {
      document.body.classList.remove('light-mode');
      if(el.uiModeToggle) el.uiModeToggle.checked = false;
    }
  }

  function ensureStateShape(){
    state.docs = state.docs.map(doc => {
      if(!doc.id) doc.id = 'book-' + Date.now() + Math.random().toString(36).slice(2,6);
      if(typeof doc.title !== 'string') doc.title = 'Untitled Book';
      if(typeof doc.content !== 'string') doc.content = '';
      if(!doc.settings || typeof doc.settings !== 'object') doc.settings = {};
      const defaults = DEFAULT_DOC.settings;
      for(const key in defaults){
        if(!(key in doc.settings)){
          doc.settings[key] = defaults[key];
        }
      }
      return doc;
    });
    if(!state.selectedId || !state.docs.find(d => d.id === state.selectedId)){
      state.selectedId = state.docs[0].id;
    }
    state.autosave = state.autosave !== false;
    if(typeof state.autosaveInterval !== 'number') state.autosaveInterval = 6000;
    if(state.exportFormat !== 'txt' && state.exportFormat !== 'md') state.exportFormat = 'md';
    if(state.exportFrontmatterMode !== 'merge' && state.exportFrontmatterMode !== 'replace') state.exportFrontmatterMode = 'replace';
    if(!state.fontFamily) state.fontFamily = 'system';
  }

  function loadImportedFiles(){
    try {
      importedMarkdownFiles = JSON.parse(localStorage.getItem(IMPORTED_FILES_KEY) || '[]');
      if(!Array.isArray(importedMarkdownFiles)) importedMarkdownFiles = [];
    } catch (err){
      importedMarkdownFiles = [];
    }
  }

  function saveImportedFiles(){
    try {
      localStorage.setItem(IMPORTED_FILES_KEY, JSON.stringify(importedMarkdownFiles));
      if(globalThis.DB && typeof globalThis.DB.setImported === 'function'){
        globalThis.DB.setImported(importedMarkdownFiles).catch(()=>{});
      }
    } catch (err){
      console.warn('Unable to save imported markdown files', err);
    }
    renderStorageStats();
  }

  function mergeImportedFilesIntoDocs(){
    importedMarkdownFiles.forEach(file => {
      const doc = state.docs.find(doc => doc.id === file.id);
      if(doc){
        doc.title = file.title;
        doc.content = file.content;
      } else {
        state.docs.push({
          id: file.id,
          title: file.title,
          content: file.content,
          settings: Object.assign({}, DEFAULT_DOC.settings)
        });
      }
    });
  }

  function renderImportedFiles(){
    if(!el.importedFilesList) return;
    if(importedMarkdownFiles.length === 0){
      el.importedFilesList.innerHTML = '<li class="empty">No imported files yet.</li>';
      return;
    }
    el.importedFilesList.innerHTML = importedMarkdownFiles.map(file => {
      return `<li class="imported-file" data-id="${file.id}">
        <span class="imported-file-name">${escapeHtml(file.filename)}</span>
        <button type="button" class="open-imported-file">Open</button>
      </li>`;
    }).join('');
    el.importedFilesList.querySelectorAll('.open-imported-file').forEach(button => {
      button.addEventListener('click', event => {
        const item = event.target.closest('.imported-file');
        if(!item) return;
        const id = item.getAttribute('data-id');
        selectDoc(id);
        renderStatus('Opened imported file');
      });
    });
  }

  function saveState(createBackup){
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if(globalThis.DB && typeof globalThis.DB.setState === 'function'){
        globalThis.DB.setState(state).catch(()=>{});
      }
      if(createBackup){
        addBackup();
      }
    } catch (err){
      console.warn('Unable to save state', err);
    }
    renderStorageStats();
  }

  function addBackup(){
    try {
      const backups = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]');
      backups.unshift({timestamp: new Date().toISOString(), state: state});
      backups.splice(0, 20);
      localStorage.setItem(BACKUP_KEY, JSON.stringify(backups));
      if(globalThis.DB && typeof globalThis.DB.addBackup === 'function'){
        globalThis.DB.addBackup({timestamp: new Date().toISOString(), state: state}).catch(()=>{});
      }
      renderBackups();
    } catch (err){
      console.warn('Unable to create backup', err);
    }
  }

  function scheduleAutosave(){
    if(autosaveTimer){
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    if(state.autosave && state.autosaveInterval > 0){
      autosaveTimer = setTimeout(() => {
        saveState(true);
        renderStatus('Autosaved');
        scheduleAutosave();
      }, state.autosaveInterval);
    }
  }

  function render(){
    renderTree();
    renderEditor();
    renderCoverSettings();
    renderBackups();
    renderStorageStats();
    renderImportedFiles();
    updateWordCount();
    applyUIMode();
    renderStatus('Idle');
  }

  function applyFont(){
    el.editor.classList.remove('font-merriweather', 'font-lora', 'font-open-sans', 'font-crimson');
    if(state.fontFamily && state.fontFamily !== 'system'){
      el.editor.classList.add('font-' + state.fontFamily);
    }
    el.fontSelector.value = state.fontFamily || 'system';
  }

  function hexToRgb(hex){
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : {r: 43, g: 108, b: 176};
  }

  function rgbToHsl(r, g, b){
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if(max === min){
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch(max){
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return {h: h * 360, s: s * 100, l: l * 100};
  }

  function hslToRgb(h, s, l){
    h = h / 360;
    s = s / 100;
    l = l / 100;
    let r, g, b;

    if(s === 0){
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if(t < 0) t += 1;
        if(t > 1) t -= 1;
        if(t < 1/6) return p + (q - p) * 6 * t;
        if(t < 1/2) return q;
        if(t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  function rgbToHex(r, g, b){
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function generateThemeFromColor(coverColor){
    const rgb = hexToRgb(coverColor);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    const isDark = hsl.l < 30;
    const isLight = hsl.l > 70;

    let bg, panel, text, muted, accent;

    if(isDark || isLight){
      bg = isDark ? rgbToHex(...Object.values(hslToRgb(hsl.h, Math.max(0, hsl.s - 20), Math.max(5, hsl.l - 15)))) : rgbToHex(...Object.values(hslToRgb(hsl.h, Math.max(0, hsl.s - 10), Math.min(95, hsl.l + 10))));
      panel = isDark ? rgbToHex(...Object.values(hslToRgb(hsl.h, Math.max(0, hsl.s - 25), Math.max(8, hsl.l - 10)))) : rgbToHex(...Object.values(hslToRgb(hsl.h, Math.max(0, hsl.s - 15), Math.min(92, hsl.l + 5))));
      text = isDark ? '#e6eef8' : '#0f1720';
      muted = isDark ? '#9fb0c8' : '#4a5568';
      accent = coverColor;
    } else {
      const lightHsl = {h: hsl.h, s: Math.min(100, hsl.s + 10), l: Math.min(95, hsl.l + 15)};
      const darkHsl = {h: hsl.h, s: Math.min(100, hsl.s + 5), l: Math.max(5, hsl.l - 20)};
      const accentHsl = {h: (hsl.h + 30) % 360, s: Math.min(100, hsl.s + 20), l: Math.min(80, hsl.l + 10)};

      bg = rgbToHex(...Object.values(hslToRgb(darkHsl.h, darkHsl.s, darkHsl.l)));
      panel = rgbToHex(...Object.values(hslToRgb(darkHsl.h, darkHsl.s, Math.min(darkHsl.l + 8, 20))));
      text = '#e6eef8';
      muted = '#9fb0c8';
      accent = rgbToHex(...Object.values(hslToRgb(accentHsl.h, accentHsl.s, accentHsl.l)));
    }

    return {bg, panel, text, muted, accent};
  }

  function applyThemeFromColor(coverColor){
    const theme = generateThemeFromColor(coverColor);
    document.documentElement.style.setProperty('--bg', theme.bg);
    document.documentElement.style.setProperty('--panel', theme.panel);
    document.documentElement.style.setProperty('--text', theme.text);
    document.documentElement.style.setProperty('--muted', theme.muted);
    document.documentElement.style.setProperty('--accent', theme.accent);
  }

  function resetTheme(){
    document.documentElement.style.removeProperty('--bg');
    document.documentElement.style.removeProperty('--panel');
    document.documentElement.style.removeProperty('--text');
    document.documentElement.style.removeProperty('--muted');
    document.documentElement.style.removeProperty('--accent');
  }

  function renderSearchResults(query){
    if(!query){
      el.searchResults.classList.remove('active');
      el.searchResults.innerHTML = '';
      return;
    }

    const results = state.docs.filter(doc => 
      doc.title.toLowerCase().includes(query) || 
      doc.content.toLowerCase().includes(query)
    );

    if(results.length === 0){
      el.searchResults.classList.remove('active');
      el.searchResults.innerHTML = '';
      return;
    }

    el.searchResults.classList.add('active');
    el.searchResults.innerHTML = results.map(doc => {
      return `<div class="search-item" data-id="${doc.id}">
        <div class="search-result-title">${escapeHtml(doc.title)}</div>
        <div class="search-result-meta"><small style="color:var(--muted)">${(doc.wordCount||0)} words</small> <button class="open-doc" data-id="${doc.id}">Open</button></div>
      </div>`;
    }).join('');

    el.searchResults.querySelectorAll('.open-doc').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        selectDoc(id);
        el.librarySearch.value = '';
        el.searchResults.classList.remove('active');
        el.searchResults.innerHTML = '';
        e.stopPropagation();
      });
    });
  }

  function getCurrentDoc(){
    return state.docs.find(doc => doc.id === state.selectedId) || state.docs[0];
  }

  function selectDoc(id){
    const doc = state.docs.find(item => item.id === id);
    if(!doc) return;
    state.selectedId = id;
    saveState(false);
    render();
  }

  function renderTree(){
    const currentId = state.selectedId;
    el.treeRoot.innerHTML = state.docs.map(doc => {
      const active = doc.id === currentId ? ' active' : '';
      return `<div class="tree-item${active}" data-id="${doc.id}">${escapeHtml(doc.title)}</div>`;
    }).join('');
  }

  function renderEditor(){
    const doc = getCurrentDoc();
    if(!doc) return;
    el.title.value = doc.title;
    el.editor.value = doc.content;
    el.exportFormat.value = state.exportFormat;
    el.exportFrontmatterMode.value = state.exportFrontmatterMode;
    el.autosaveToggle.checked = state.autosave;
    el.autosaveInterval.value = state.autosaveInterval.toString();
    el.fontSelector.value = state.fontFamily || 'system';
  }

  function renderCoverSettings(){
    const doc = getCurrentDoc();
    if(!doc) return;
    const settings = doc.settings;
    el.coverTitle.value = settings.coverTitle || '';
    el.coverSubtitle.value = settings.coverSubtitle || '';
    el.coverImageUrl.value = settings.coverImageUrl || '';
    el.coverColor.value = settings.coverColor || '#2b6cb0';
    el.coverStyle.value = settings.coverStyle || 'modern';
    el.showCover.checked = Boolean(settings.showCover);
    el.themeToggle.checked = Boolean(settings.themeEnabled);
    renderCoverGallery();
    renderCoverPreview(settings);
    if(settings.themeEnabled){
      applyThemeFromColor(settings.coverColor);
    } else {
      resetTheme();
    }
  }

  function updateCoverSetting(key, value){
    const doc = getCurrentDoc();
    if(!doc) return;
    if(key === 'showCover'){
      doc.settings[key] = Boolean(value);
    } else {
      doc.settings[key] = value;
    }
    saveState(false);
    renderCoverPreview(doc.settings);
    renderCoverGallery();
    renderStatus('Cover settings updated');
  }

  function renderCoverGallery(){
    if(!el.coverGallery) return;
    const selectedUrl = getCurrentDoc()?.settings.coverImageUrl || '';
    el.coverGallery.innerHTML = COVER_GALLERY.map(item => {
      const active = item.url === selectedUrl ? ' active' : '';
      return `<button type="button" class="cover-gallery-item${active}" data-url="${item.url}" title="${escapeHtml(item.name)}">
        <span class="cover-gallery-thumb" style="background-image:url('${item.url}')"></span>
        <span class="cover-gallery-name">${escapeHtml(item.name)}</span>
      </button>`;
    }).join('');
    el.coverGallery.querySelectorAll('.cover-gallery-item').forEach(button => {
      button.addEventListener('click', () => {
        const url = button.getAttribute('data-url');
        updateCoverSetting('coverImageUrl', url);
        updateCoverSetting('showCover', true);
      });
    });
  }

  function renderCoverPreview(settings){
    if(!el.coverPreview) return;
    const showCover = Boolean(settings.showCover);
    const hasImage = settings.coverImageUrl.trim();
    const color = settings.coverColor || '#2b6cb0';
    const title = settings.coverTitle || 'Book Cover Title';
    const subtitle = settings.coverSubtitle || 'Subtitle or author name';

    el.coverPreview.innerHTML = '';
    if(!showCover){
      el.coverPreview.textContent = 'Book cover preview is disabled. Toggle "Show cover" to enable it.';
      el.coverPreview.style.background = 'rgba(255,255,255,0.04)';
      el.coverPreview.style.color = 'var(--muted)';
      return;
    }

    el.coverPreview.style.color = '#fff';
    el.coverPreview.style.background = hasImage ? 'rgba(0,0,0,0.04)' : color;
    el.coverPreview.style.border = hasImage ? '1px solid rgba(255,255,255,0.12)' : 'none';

    if(hasImage){
      const image = document.createElement('img');
      image.src = settings.coverImageUrl;
      image.alt = 'Cover image preview';
      image.loading = 'lazy';
      image.onerror = () => { image.style.display = 'none'; };
      el.coverPreview.appendChild(image);
    }

    const textContainer = document.createElement('div');
    textContainer.className = 'cover-text';
    if(settings.coverStyle === 'classic'){
      textContainer.style.fontFamily = 'Georgia, serif';
    }

    const titleEl = document.createElement('div');
    titleEl.className = 'cover-title';
    titleEl.textContent = title;
    textContainer.appendChild(titleEl);

    if(subtitle){
      const subEl = document.createElement('div');
      subEl.className = 'cover-subtitle';
      subEl.textContent = subtitle;
      textContainer.appendChild(subEl);
    }

    el.coverPreview.appendChild(textContainer);
  }

  function updateWordCount(){
    const content = el.editor.value || '';
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    el.wordCount.textContent = `Words: ${words}`;
    // reflect current document word count in title/status when active
    const doc = getCurrentDoc();
    if(doc){
      doc.wordCount = words;
    }
  }

  function renderStatus(text){
    el.status.textContent = text;
  }

  function createNewBook(){
    createNewBook({});
  }

  function createNewBook(opts){
    opts = opts || {};
    const id = 'book-' + Date.now() + Math.random().toString(36).slice(2,6);
    const newDoc = {
      id,
      title: opts.title || 'New Book',
      content: '',
      settings: Object.assign({
        coverTitle: '',
        coverSubtitle: '',
        coverImageUrl: '',
        coverColor: '#2b6cb0',
        coverStyle: 'modern',
        showCover: false,
        themeEnabled: false
      }, opts.settings || {})
    };
    state.docs.push(newDoc);
    state.selectedId = id;
    saveState(true);
    render();
  }

  function createNewPage(){
    const doc = getCurrentDoc();
    if(!doc) return;
    const id = 'book-' + Date.now() + Math.random().toString(36).slice(2,6);
    const page = {
      id,
      title: `${doc.title} - Page ${state.docs.length + 1}`,
      content: '',
      settings: Object.assign({}, DEFAULT_DOC.settings)
    };
    state.docs.push(page);
    state.selectedId = id;
    saveState(true);
    render();
  }

  function exportCurrentDoc(){
    const doc = getCurrentDoc();
    if(!doc) return;
    let output = doc.content || '';
    if(state.exportFormat === 'md'){
      const frontmatter = buildExportFrontmatter(doc);
      const pf = Utils.parseFrontmatter(output);
      if(state.exportFrontmatterMode === 'merge'){
        if(pf){
          const merged = Object.assign({}, pf.obj, frontmatter);
          output = Utils.buildFrontmatter(merged) + output.slice(pf.end);
        } else {
          output = Utils.buildFrontmatter(frontmatter) + '\n' + output;
        }
      } else {
        output = Utils.buildFrontmatter(frontmatter) + (output.startsWith('---') ? output.slice(output.indexOf('\n---\n') + 5) : '\n' + output);
      }
    }
    const filename = `${doc.title.replace(/[^a-z0-9_-]/gi,'_') || 'book'}.${state.exportFormat}`;
    download(filename, output);
    renderStatus('Exported ' + filename);
  }

  function buildExportFrontmatter(doc){
    const values = {
      title: doc.title,
      updated: new Date().toISOString(),
      coverTitle: doc.settings.coverTitle || '',
      coverSubtitle: doc.settings.coverSubtitle || '',
      coverImageUrl: doc.settings.coverImageUrl || '',
      coverColor: doc.settings.coverColor || '',
      coverStyle: doc.settings.coverStyle || '',
      coverVisible: doc.settings.showCover ? 'true' : 'false'
    };
    const fm = {};
    for(const key in values){
      if(values[key] !== '') {
        fm[key] = values[key];
      }
    }
    return fm;
  }

  function download(filename, text){
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  function onImportFileChange(event){
    const files = Array.from(event.target.files || []);
    if(!files.length) return;

    let importedCount = 0;
    const tasks = files.map(file => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => {
        const content = reader.result.toString();
        const title = Utils.extractTitleFromMarkdown(content, file.name);
        const existingIndex = importedMarkdownFiles.findIndex(item => item.filename === file.name);
        const id = existingIndex >= 0
          ? importedMarkdownFiles[existingIndex].id
          : 'imported-' + Date.now() + Math.random().toString(36).slice(2,6);
        const importedFile = {
          id,
          filename: file.name,
          title,
          content,
          importedAt: new Date().toISOString()
        };

        if(existingIndex >= 0){
          importedMarkdownFiles[existingIndex] = importedFile;
        } else {
          importedMarkdownFiles.push(importedFile);
        }

        const existingDoc = state.docs.find(doc => doc.id === id);
        if(existingDoc){
          existingDoc.title = title;
          existingDoc.content = content;
        } else {
          state.docs.push({
            id,
            title,
            content,
            settings: Object.assign({}, DEFAULT_DOC.settings)
          });
        }
        importedCount += 1;
        resolve();
      };
      reader.readAsText(file, 'utf-8');
    }));

    Promise.all(tasks).then(() => {
      saveImportedFiles();
      state.selectedId = importedMarkdownFiles[importedMarkdownFiles.length - 1]?.id || state.selectedId;
      saveState(true);
      render();
      renderStatus(`Imported ${importedCount} file${importedCount === 1 ? '' : 's'}`);
      event.target.value = '';
    });
  }

  function exportAppState(){
    const text = JSON.stringify(state, null, 2);
    download('writer-app-state.json', text);
    renderStatus('App state exported');
  }

  function onImportStateChange(event){
    const file = event.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if(imported && Array.isArray(imported.docs)){
          state = imported;
          ensureStateShape();
          saveState(false);
          render();
          renderStatus('Imported app state');
        }
      } catch (err){
        console.warn('Invalid state file', err);
      }
      event.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  function clearAppStorage(){
    if(!confirm('Clear app data, backups, and imported files?')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(BACKUP_KEY);
    localStorage.removeItem(IMPORTED_FILES_KEY);
    importedMarkdownFiles = [];
    const newId = 'book-' + Date.now();
    state = {
      docs: [Object.assign({}, DEFAULT_DOC, {id: newId})],
      selectedId: newId,
      autosave: true,
      autosaveInterval: 6000,
      exportFormat: 'md',
      exportFrontmatterMode: 'replace',
      fontFamily: 'system'
    };
    ensureStateShape();
    saveState(true);
    render();
    renderStatus('Storage cleared');
  }

  function renderBackups(){
    // prefer DB backups when available
    let backups = [];
    if(globalThis.DB && typeof globalThis.DB.getBackups === 'function'){
      // async fetch won't block rendering - fallback to localStorage
      globalThis.DB.getBackups().then(dbBackups => {
        if(Array.isArray(dbBackups) && dbBackups.length) {
          backups = dbBackups.slice().reverse();
          el.backupsList.innerHTML = backups.map((backup, index) => {
            const label = backup.timestamp.replace('T', ' ').replace('Z', '');
            return `<li><span>${label}</span><button type="button" data-backup-index="${index}">Restore</button></li>`;
          }).join('');
        }
      }).catch(()=>{});
    }
    backups = backups.length ? backups : JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]');
    el.backupsList.innerHTML = backups.map((backup, index) => {
      const label = backup.timestamp.replace('T', ' ').replace('Z', '');
      return `<li><span>${label}</span><button type="button" data-backup-index="${index}">Restore</button></li>`;
    }).join('');
    el.backupsList.querySelectorAll('button[data-backup-index]').forEach(button => {
      button.addEventListener('click', () => {
        const index = Number(button.getAttribute('data-backup-index'));
        restoreBackup(index);
      });
    });
  }

  function restoreBackup(index){
    const backups = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]');
    const backup = backups[index];
    if(!backup) return;
    state = backup.state;
    ensureStateShape();
    saveState(false);
    render();
    renderStatus('Backup restored');
  }

  function renderStorageStats(){
    const savedState = localStorage.getItem(STORAGE_KEY) || '';
    const savedImports = localStorage.getItem(IMPORTED_FILES_KEY) || '';
    const bytesState = new TextEncoder().encode(savedState).length;
    const bytesImports = new TextEncoder().encode(savedImports).length;
    const importedCount = importedMarkdownFiles.length;
    el.storageStats.textContent = `Saved state: ${bytesState} bytes · Imported markdown: ${importedCount} file${importedCount === 1 ? '' : 's'} · ${bytesImports} bytes`;
  }

  function escapeHtml(str){
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  if(typeof window !== 'undefined'){
    window.addEventListener('DOMContentLoaded', init);
  }
})();
