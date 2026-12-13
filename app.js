(function () {
  'use strict';

  const BOOK = window.BOOK_DATA;
  const STORAGE_KEY = 'arquitectura-perdi-v6';
  const CONTENT = window.CHAPTER_CONTENT || {};

  // Aplanar capítulos y unir el contenido escrito en los archivos de cada capítulo.
  const chapters = [];
  const chapterMap = {};
  BOOK.parts.forEach(function (part) {
    part.chapters.forEach(function (ch) {
      const entry = Object.assign({}, ch, {
        partId: part.id,
        partNumber: part.number,
        partName: part.name,
        partLabel: 'Parte ' + part.number,
        content: CONTENT[ch.id] || []
      });
      chapters.push(entry);
      chapterMap[ch.id] = entry;
    });
  });

  const TOTAL = chapters.length;

  const defaults = {
    currentChapterId: chapters[0].id,
    read: {},
    theme: 'dark',
    fontSize: 19,
    started: false
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaults);
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed, { read: Object.assign({}, parsed.read || {}) });
    } catch (e) {
      return Object.assign({}, defaults);
    }
  }

  let state = loadState();

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  // Elementos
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
  const chapterFigure = document.getElementById('chapterFigure');
  const chapterImage = document.getElementById('chapterImage');
  const readerLocation = document.getElementById('readerLocation');
  const readerProgress = document.getElementById('readerProgress');
  const coverProgress = document.getElementById('coverProgress');
  const pageFooterLeft = document.getElementById('pageFooterLeft');
  const pageFooterRight = document.getElementById('pageFooterRight');
  const pageHeaderRight = document.getElementById('pageHeaderRight');
  const readingBarFill = document.getElementById('readingBarFill');
  const navIndexBtn = document.getElementById('navIndexBtn');

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Negritas (**texto**) y cursivas (*texto*) del manuscrito.
  function formatInline(s) {
    return esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function readCount() {
    return chapters.filter(function (c) { return !!state.read[c.id]; }).length;
  }

  function overallPct() {
    return Math.round((readCount() / TOTAL) * 100);
  }

  function currentIndex() {
    return chapters.findIndex(function (c) { return c.id === state.currentChapterId; });
  }

  function applyTheme() {
    document.body.classList.toggle('theme-light', state.theme === 'light');
    themeToggle.setAttribute('aria-pressed', state.theme === 'light' ? 'true' : 'false');
    themeLabel.textContent = state.theme === 'light' ? 'Claro' : 'Oscuro';
  }

  function applyFont() {
    document.documentElement.style.setProperty('--reader-size', state.fontSize + 'px');
  }

  function updateProgressUI() {
    const count = readCount();
    readerProgress.textContent = count + ' / ' + TOTAL + ' leídos';
    coverProgress.textContent = overallPct() + '% leído';
  }

  function buildToc() {
    tocBody.innerHTML = '';
    BOOK.parts.forEach(function (part) {
      const wrap = document.createElement('div');
      wrap.className = 'toc-part';

      const heading = document.createElement('div');
      heading.className = 'toc-part-title';
      heading.innerHTML = 'Parte ' + esc(part.number) + '<span class="toc-part-name">' + esc(part.name) + '</span>';
      wrap.appendChild(heading);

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
    readerLocation.textContent = ch.partLabel + ' · Capítulo ' + ch.number + ' de ' + TOTAL;
    pageFooterLeft.textContent = BOOK.author;
    pageFooterRight.textContent = 'Capítulo ' + ch.number + ' de ' + TOTAL;

    if (ch.image) {
      chapterImage.src = ch.image;
      chapterImage.alt = 'Ilustración del capítulo ' + ch.number;
      chapterFigure.hidden = false;
    } else {
      chapterFigure.hidden = true;
    }

    chapterBody.innerHTML = '';

    if (!ch.content.length) {
      const p = document.createElement('p');
      p.className = 'chapter-empty';
      p.textContent = 'Este capítulo todavía se está escribiendo.';
      chapterBody.appendChild(p);
    } else {
      ch.content.forEach(function (block) {
        if (block.type === 'break') {
          const br = document.createElement('div');
          br.className = 'scene-break';
          br.setAttribute('aria-hidden', 'true');
          br.innerHTML = '<span></span><span></span><span></span>';
          chapterBody.appendChild(br);
          return;
        }

        if (block.type === 'quote') {
          const q = document.createElement('blockquote');
          q.className = 'quote-block';
          q.innerHTML = formatInline(block.text);
          chapterBody.appendChild(q);
          return;
        }

        if (block.type === 'letter') {
          const div = document.createElement('div');
          div.className = 'letter-block';
          String(block.text).split('\n').forEach(function (line) {
            const p = document.createElement('p');
            p.innerHTML = formatInline(line);
            div.appendChild(p);
          });
          chapterBody.appendChild(div);
          return;
        }

        const p = document.createElement('p');
        p.innerHTML = formatInline(block.text);
        if (block.indent === false || /^[—–]/.test(block.text)) p.classList.add('is-dialogue');
        chapterBody.appendChild(p);
      });
    }

    const idx = currentIndex();
    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= TOTAL - 1;

    const isRead = !!state.read[state.currentChapterId];
    markReadBtn.classList.toggle('is-read', isRead);
    markReadBtn.textContent = isRead ? 'Leído' : 'Marcar como leído';

    updateProgressUI();
    syncToc();
    updateReadingBar();
    saveState();
  }

  function goToChapter(id) {
    if (!chapterMap[id]) return;
    state.currentChapterId = id;
    state.started = true;
    renderChapter();
    saveState();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openReader() {
    coverView.classList.add('hidden');
    readerView.classList.add('active');
    updateReadingBar();
    saveState();
  }

  function showCover() {
    coverView.classList.remove('hidden');
    readerView.classList.remove('active');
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

  function updateReadingBar() {
    if (!readingBarFill) return;
    if (!readerView.classList.contains('active')) {
      readingBarFill.style.width = '0%';
      return;
    }
    const article = document.querySelector('.book-page-inner');
    if (!article) return;
    const rect = article.getBoundingClientRect();
    const scrollTop = window.scrollY || window.pageYOffset;
    const start = article.offsetTop;
    const total = article.offsetHeight - window.innerHeight;
    let value = total > 0 ? (scrollTop - start + 80) / total : 0;
    value = Math.max(0, Math.min(1, value));
    readingBarFill.style.width = (value * 100).toFixed(2) + '%';

    // Marcar como leído al llegar al final del capítulo.
    if (value > 0.97 && state.currentChapterId && !state.read[state.currentChapterId]) {
      state.read[state.currentChapterId] = true;
      updateProgressUI();
      syncToc();
      markReadBtn.classList.add('is-read');
      markReadBtn.textContent = 'Leído';
      saveState();
    }
  }

  // Eventos
  tocToggle.addEventListener('click', function () {
    if (drawer.classList.contains('open')) closeDrawerFn(); else openDrawerFn();
  });
  closeDrawer.addEventListener('click', closeDrawerFn);
  overlay.addEventListener('click', closeDrawerFn);

  homeBtn.addEventListener('click', showCover);

  startBtn.addEventListener('click', function () {
    goToChapter(chapters[0].id);
    openReader();
  });

  continueBtn.addEventListener('click', function () {
    goToChapter(state.currentChapterId || chapters[0].id);
    openReader();
  });

  navIndexBtn.addEventListener('click', openDrawerFn);

  prevBtn.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx > 0) goToChapter(chapters[idx - 1].id);
  });

  nextBtn.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx < TOTAL - 1) goToChapter(chapters[idx + 1].id);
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

  let ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      updateReadingBar();
      ticking = false;
    });
  }, { passive: true });

  window.addEventListener('resize', updateReadingBar);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawerFn();
    if (drawer.classList.contains('open')) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!readerView.classList.contains('active')) return;
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); prevBtn.click(); }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); nextBtn.click(); }
  });

  // Inicio
  function init() {
    if (!chapterMap[state.currentChapterId]) state.currentChapterId = chapters[0].id;
    if (pageHeaderRight) pageHeaderRight.textContent = BOOK.author || 'Andres';
    if (chapterImage) {
      chapterImage.addEventListener('error', function () {
        if (chapterFigure) chapterFigure.hidden = true;
      });
    }
    applyTheme();
    applyFont();
    buildToc();
    renderChapter();

    if (state.started) {
      continueBtn.style.display = '';
      const ch = chapterMap[state.currentChapterId];
      if (ch) continueBtn.textContent = 'Continuar: Capítulo ' + ch.number + ' — ' + ch.title;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
