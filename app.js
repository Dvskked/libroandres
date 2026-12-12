(function () {
  'use strict';

  const BOOK = window.BOOK_DATA;
  const STORAGE_KEY = 'arquitectura-perdi-v3';

  // Flatten chapters
  const chapters = [];
  const chapterMap = {};
  BOOK.parts.forEach(function (part) {
    part.chapters.forEach(function (ch) {
      const entry = Object.assign({}, ch, {
        partId: part.id,
        partNumber: part.number,
        partName: part.name,
        partLabel: 'Parte ' + part.number
      });
      chapters.push(entry);
      chapterMap[ch.id] = entry;
    });
  });

  const defaults = {
    currentChapterId: chapters[0].id,
    read: {},
    theme: 'dark',
    fontSize: 19,
    started: false,
    showReader: false
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaults);
      const p = JSON.parse(raw);
      return Object.assign({}, defaults, p, { read: Object.assign({}, p.read || {}) });
    } catch (e) {
      return Object.assign({}, defaults);
    }
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  // Elements
  const coverView = document.getElementById('coverView');
  const readerView = document.getElementById('readerView');
  const tocBody = document.getElementById('tocBody');
  const drawer = document.getElementById('tocDrawer');
  const overlay = document.getElementById('drawerOverlay');
  const tocToggle = document.getElementById('tocToggle');
  const closeDrawer = document.getElementById('closeDrawer');
  const startBtn = document.getElementById('startBtn');
  const continueBtn = document.getElementById('continueBtn');
  const homeBtn = document.getElementById('homeBtn');
  const prevBtn = document.getElementById('prevChapter');
  const nextBtn = document.getElementById('nextChapter');
  const markReadBtn = document.getElementById('markReadBtn');
  const themeToggle = document.getElementById('themeToggle');
  const themeLabel = document.getElementById('themeLabel');
  const fontDown = document.getElementById('fontDown');
  const fontUp = document.getElementById('fontUp');

  const chapterPartLabel = document.getElementById('chapterPartLabel');
  const chapterNum = document.getElementById('chapterNum');
  const chapterTitle = document.getElementById('chapterTitle');
  const chapterBody = document.getElementById('chapterBody');
  const readerLocation = document.getElementById('readerLocation');
  const readerProgress = document.getElementById('readerProgress');
  const coverProgress = document.getElementById('coverProgress');
  const pageFooterRight = document.getElementById('pageFooterRight');

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readCount() {
    return chapters.filter(function (c) { return !!state.read[c.id]; }).length;
  }
  function pct() {
    return Math.round((readCount() / chapters.length) * 100);
  }
  function currentIndex() {
    return chapters.findIndex(function (c) { return c.id === state.currentChapterId; });
  }

  function applyTheme() {
    document.body.classList.toggle('theme-light', state.theme === 'light');
    themeToggle.setAttribute('aria-pressed', state.theme === 'light' ? 'true' : 'false');
    themeLabel.textContent = state.theme === 'light' ? 'Claro' : 'Tema';
  }
  function applyFont() {
    document.documentElement.style.setProperty('--reader-size', state.fontSize + 'px');
  }

  function updateProgressUI() {
    const count = readCount();
    const p = pct();
    readerProgress.textContent = count + ' / 40 leídos';
    coverProgress.textContent = p + '% leído';
  }

  function buildToc() {
    tocBody.innerHTML = '';
    BOOK.parts.forEach(function (part) {
      const wrap = document.createElement('div');
      wrap.className = 'toc-part';
      const h = document.createElement('div');
      h.className = 'toc-part-title';
      h.innerHTML = 'Parte ' + esc(part.number) + '<span class="toc-part-name">' + esc(part.name) + '</span>';
      wrap.appendChild(h);

      part.chapters.forEach(function (ch) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toc-item';
        btn.dataset.id = ch.id;
        btn.innerHTML =
          '<span class="toc-item-num">' + ch.number + '</span>' +
          '<span class="toc-item-title">' + esc(ch.title) + '</span>' +
          '<span class="toc-item-mark" aria-hidden="true">' + (state.read[ch.id] ? 'Leído' : '') + '</span>';
        btn.addEventListener('click', function () {
          goToChapter(ch.id);
          openReader();
          closeDrawerFn();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        wrap.appendChild(btn);
      });
      tocBody.appendChild(wrap);
    });
    syncToc();
  }

  function syncToc() {
    tocBody.querySelectorAll('.toc-item').forEach(function (btn) {
      const id = btn.dataset.id;
      btn.classList.toggle('active', id === state.currentChapterId);
      btn.classList.toggle('is-read', !!state.read[id]);
      const mark = btn.querySelector('.toc-item-mark');
      if (mark) mark.textContent = state.read[id] ? 'Leído' : '';
    });
  }
  function renderChapter() {
    const ch = chapterMap[state.currentChapterId] || chapters[0];
    state.currentChapterId = ch.id;

    chapterPartLabel.textContent = ch.partLabel + ': ' + ch.partName;
    chapterNum.textContent = 'Capítulo ' + ch.number;
    chapterTitle.textContent = ch.title;
    readerLocation.textContent = ch.partLabel + ' · Capítulo ' + ch.number;
    pageFooterRight.textContent = 'Capítulo ' + ch.number + ' de 40';

    chapterBody.innerHTML = '';
    (ch.content || []).forEach(function (block, index) {
      if (block.type === 'quote') {
        const p = document.createElement('p');
        p.className = 'quote-block no-indent';
        p.textContent = block.text;
        chapterBody.appendChild(p);
        return;
      }
      const p = document.createElement('p');
      p.textContent = block.text;
      const prev = ch.content[index - 1];
      if (index === 0 || (prev && (prev.type === 'quote' || prev.type === 'break'))) {
        p.className = 'no-indent';
      }
      chapterBody.appendChild(p);
    });

    const idx = currentIndex();
    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= chapters.length - 1;

    const isRead = !!state.read[state.currentChapterId];
    markReadBtn.classList.toggle('is-read', isRead);
    markReadBtn.textContent = isRead ? 'Leído' : 'Marcar como leído';

    updateProgressUI();
    syncToc();
    saveState();
  }

  function goToChapter(id) {
    if (!chapterMap[id]) return;
    state.currentChapterId = id;
    state.started = true;
    renderChapter();
    saveState();
  }

  function openReader() {
    coverView.classList.add('hidden');
    readerView.classList.add('active');
    state.showReader = true;
    saveState();
  }
  function showCover() {
    coverView.classList.remove('hidden');
    readerView.classList.remove('active');
    state.showReader = false;
    saveState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDrawerFn() {
    drawer.classList.add('open');
    overlay.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    tocToggle.setAttribute('aria-expanded', 'true');
  }
  function closeDrawerFn() {
    drawer.classList.remove('open');
    overlay.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    tocToggle.setAttribute('aria-expanded', 'false');
  }

  // Events
  tocToggle.addEventListener('click', function () {
    if (drawer.classList.contains('open')) closeDrawerFn(); else openDrawerFn();
  });
  closeDrawer.addEventListener('click', closeDrawerFn);
  overlay.addEventListener('click', closeDrawerFn);

  homeBtn.addEventListener('click', showCover);
  startBtn.addEventListener('click', function () {
    goToChapter(chapters[0].id);
    openReader();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  continueBtn.addEventListener('click', function () {
    goToChapter(state.currentChapterId || chapters[0].id);
    openReader();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  prevBtn.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx > 0) { goToChapter(chapters[idx - 1].id); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  nextBtn.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx < chapters.length - 1) { goToChapter(chapters[idx + 1].id); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });

  markReadBtn.addEventListener('click', function () {
    const id = state.currentChapterId;
    state.read[id] = !state.read[id];
    renderChapter();
  });

  themeToggle.addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });
  fontDown.addEventListener('click', function () {
    state.fontSize = Math.max(16, (state.fontSize || 19) - 1);
    applyFont();
    saveState();
  });
  fontUp.addEventListener('click', function () {
    state.fontSize = Math.min(26, (state.fontSize || 19) + 1);
    applyFont();
    saveState();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawerFn();
    if (drawer.classList.contains('open')) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!readerView.classList.contains('active')) return;
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); prevBtn.click(); }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); nextBtn.click(); }
  });

  // Init
  function init() {
    if (!chapterMap[state.currentChapterId]) state.currentChapterId = chapters[0].id;
    applyTheme();
    applyFont();
    buildToc();
    renderChapter();
    updateProgressUI();

    if (state.started) {
      continueBtn.style.display = '';
      const ch = chapterMap[state.currentChapterId];
      if (ch) continueBtn.textContent = 'Continuar: Capítulo ' + ch.number + ' — ' + ch.title;
    }

    // default to cover on load (user can continue)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
