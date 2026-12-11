const DB_KEY = 'peyv.reader-research.v1';
const MARK_KEY = 'peyv.reader-bookmarks.v1';
const SECTION_KEY = 'peyv.reader-section.v1';
const DRAFT_KEY = 'peyv.reader-note-drafts.v1';
const NOTE_SECTION_KEY = 'peyv.reader-note-sections.v1';

const labels = {
  tr: { mark: 'Başlık işareti', marks: 'Yer imleri', markName: 'Başlık / yer imi adı', section: 'Kitap bölümü', sectionHint: 'Örn. Bölüm 3 — Yöntem', folders: 'Kitap ve bölüm notları', none: 'Bölümsüz', notes: 'not', empty: 'Henüz işaret yok', notePreview: 'Not ayrıntısı', book: 'Kitap', page: 'Sayfa', go: 'Bu bölüme git', back: 'Önceki okuma konumuna dön', close: 'Kapat' },
  ku: { mark: 'Sernavê nîşan bike', marks: 'Nîşanên rûpelan', markName: 'Navê sernavê / nîşanê', section: 'Beşa pirtûkê', sectionHint: 'Mînak: Beş 3 — Rêbaz', folders: 'Nîşeyên pirtûk û beşan', none: 'Bê beş', notes: 'nîşe', empty: 'Hîn nîşan tune', notePreview: 'Hûrguliyên nîşeyê', book: 'Pirtûk', page: 'Rûpel', go: 'Biçe vê beşê', back: 'Vegere cihê xwendina berê', close: 'Bigire' },
  ar: { mark: 'تمييز عنوان', marks: 'الإشارات', markName: 'اسم العنوان / الإشارة', section: 'قسم الكتاب', sectionHint: 'مثال: الفصل 3 — المنهج', folders: 'ملاحظات الكتب والأقسام', none: 'بلا قسم', notes: 'ملاحظة', empty: 'لا توجد إشارات', notePreview: 'تفاصيل الملاحظة', book: 'الكتاب', page: 'الصفحة', go: 'اذهب إلى هذا القسم', back: 'العودة إلى موضع القراءة السابق', close: 'إغلاق' },
  fa: { mark: 'نشانه‌گذاری عنوان', marks: 'نشانک‌ها', markName: 'نام عنوان / نشانک', section: 'بخش کتاب', sectionHint: 'مثال: فصل ۳ — روش', folders: 'یادداشت‌های کتاب و بخش', none: 'بدون بخش', notes: 'یادداشت', empty: 'نشانکی نیست', notePreview: 'جزئیات یادداشت', book: 'کتاب', page: 'صفحه', go: 'رفتن به این بخش', back: 'بازگشت به جای مطالعه قبلی', close: 'بستن' },
  en: { mark: 'Mark heading', marks: 'Bookmarks', markName: 'Heading / bookmark name', section: 'Book section', sectionHint: 'e.g. Chapter 3 — Method', folders: 'Book and section notes', none: 'No section', notes: 'notes', empty: 'No bookmarks yet', notePreview: 'Note details', book: 'Book', page: 'Page', go: 'Go to this section', back: 'Return to previous reading position', close: 'Close' },
  de: { mark: 'Überschrift markieren', marks: 'Lesezeichen', markName: 'Name der Überschrift / des Lesezeichens', section: 'Buchabschnitt', sectionHint: 'z. B. Kapitel 3 — Methode', folders: 'Buch- und Abschnittsnotizen', none: 'Ohne Abschnitt', notes: 'Notizen', empty: 'Noch keine Lesezeichen', notePreview: 'Notizdetails', book: 'Buch', page: 'Seite', go: 'Zu diesem Abschnitt', back: 'Zur vorherigen Leseposition', close: 'Schließen' }
};

const readJson = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || '') || fallback; } catch { return fallback; }
};
const writeJson = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const locale = () => ['tr', 'ku', 'en', 'de', 'ar', 'fa'].includes(document.documentElement.lang) ? document.documentElement.lang : 'tr';
const t = () => labels[locale()] || labels.tr;
const db = () => readJson(DB_KEY, { books: [], notes: [], anchors: [] });

function activeBook() {
  const title = document.querySelector('.reader-book-list button.active b')?.textContent?.trim();
  if (!title) return null;
  return db().books?.filter(book => !book.deletedAt).find(book => book.title === title) || null;
}

function pageInput() { return document.querySelector('.pdf-reader header input[type="number"]'); }
function currentPage() { return Math.max(1, Number(pageInput()?.value || 1)); }

const readingHistory = [];
let lastReadingLocation = null;
function visibleReadingLocation() {
  const book = activeBook();
  return book ? { bookId: book.id, page: currentPage() } : null;
}
function rememberVisibleReadingLocation() {
  const location = visibleReadingLocation();
  if (location) lastReadingLocation = location;
  return location;
}
function anchorFor(note, data = db()) {
  return (data.anchors || []).find(item => note.anchorIds?.includes(item.id) && !item.deletedAt) || null;
}
function sectionFor(note) {
  return note.sectionLabel || readJson(NOTE_SECTION_KEY, {})[note.id] || readJson(SECTION_KEY, {})[note.bookId] || t().none;
}
function pageFor(note, anchor = anchorFor(note)) {
  if (anchor?.pageIndex !== null && anchor?.pageIndex !== undefined) return anchor.pageIndex + 1;
  const numeric = Number(anchor?.pageLabel);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
}

function updateBackButton() {
  const button = document.querySelector('.peyv-reading-back');
  if (button) button.hidden = readingHistory.length === 0;
}

function openBookAt(bookId, page) {
  const data = db();
  const book = (data.books || []).find(item => item.id === bookId && !item.deletedAt);
  if (!book) return;
  const applyPage = () => {
    if (activeBook()?.id !== bookId || !pageInput()) return false;
    setPage(page);
    return true;
  };
  if (applyPage()) return;
  const selectBook = () => {
    const button = [...document.querySelectorAll('.reader-book-list button')].find(item => item.querySelector('b')?.textContent?.trim() === book.title);
    if (!button) return false;
    button.click();
    return true;
  };
  if (!selectBook()) document.querySelector('.reader-tabs button:first-of-type')?.click();
  for (const delay of [80, 220, 480, 850, 1400]) {
    setTimeout(() => {
      if (!applyPage()) selectBook();
      setTimeout(applyPage, 100);
    }, delay);
  }
}

function returnToPreviousReading() {
  const previous = readingHistory.pop();
  updateBackButton();
  if (previous) openBookAt(previous.bookId, previous.page);
}

function closeNotePanel() { document.querySelector('.peyv-floating-note')?.remove(); }
function showNotePanel(note) {
  closeNotePanel();
  const data = db();
  const book = (data.books || []).find(item => item.id === note.bookId && !item.deletedAt);
  const anchor = anchorFor(note, data);
  const page = pageFor(note, anchor);
  const panel = document.createElement('aside');
  panel.className = 'peyv-floating-note';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', t().notePreview);
  const heading = document.createElement('header');
  const title = document.createElement('h3');
  title.textContent = note.title || t().notePreview;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', t().close);
  close.addEventListener('click', closeNotePanel);
  heading.append(title, close);
  const body = document.createElement('div');
  body.className = 'peyv-floating-note-body';
  body.textContent = note.quote || note.content || note.comment || note.title || t().notes;
  const meta = document.createElement('dl');
  for (const [label, value] of [[t().book, book?.title || '—'], [t().section, sectionFor(note)], [t().page, anchor?.pageLabel || String(page)]]) {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    meta.append(term, description);
  }
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'peyv-note-go';
  go.textContent = `↗ ${t().go}`;
  go.addEventListener('click', () => {
    if (window.peyvBeforeOpenNoteSource?.(note) === true) return;
    const current = visibleReadingLocation() || lastReadingLocation;
    if (current) {
      persistVisiblePage();
      readingHistory.push(current);
    }
    closeNotePanel();
    updateBackButton();
    openBookAt(note.bookId, page);
  });
  panel.append(heading, body, meta, go);
  document.body.append(panel);
}

function setPage(page) {
  const input = pageInput();
  if (!input) return;
  const max = Math.max(1, Number(input.max || page));
  const next = Math.max(1, Math.min(max, Number(page)));
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, String(next));
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function persistVisiblePage() {
  const book = activeBook();
  const input = pageInput();
  if (!book || !input) return;
  const data = db();
  const page = currentPage();
  lastReadingLocation = { bookId: book.id, page };
  const pageCount = Math.max(1, Number(input.max || page));
  data.books = data.books.map(item => item.id === book.id ? {
    ...item,
    pageCount,
    lastOpenedAt: new Date().toISOString(),
    readingStatus: item.readingStatus === 'unread' ? 'reading' : item.readingStatus,
    readingPosition: { kind: 'pdf', pageIndex: page - 1, pageLabel: String(page), scale: item.readingPosition?.scale || 1.15, rotation: item.readingPosition?.rotation || 0 }
  } : item);
  data.updatedAt = new Date().toISOString();
  writeJson(DB_KEY, data);
  updateProgress();
}

function bookmarks() { return readJson(MARK_KEY, []); }
function markCurrentPage() {
  const book = activeBook();
  if (!book) return;
  const page = currentPage();
  const all = bookmarks();
  const pageText = document.querySelector(`.pdf-page-shell[data-page-number="${page}"] .textLayer`)?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const chapter = pageText.match(/(?:CHAPTER|KAPITEL|BÖLÜM|BEŞ|FASIL)\s+.*?(?=(?:Page|Seite|Sayfa|Rûpel)\s+\d+|$)/iu)?.[0];
  const title = chapter || `${book.title} — ${page}`;
  const existing = all.find(item => item.bookId === book.id && item.pageIndex === page - 1);
  if (existing) {
    existing.title = title;
    existing.updatedAt = new Date().toISOString();
  } else {
    all.push({ id: crypto.randomUUID(), bookId: book.id, title, pageIndex: page - 1, pageLabel: String(page), createdAt: new Date().toISOString() });
  }
  writeJson(MARK_KEY, all);
  renderBookmarkMenu();
}

function renderBookmarkMenu() {
  const menu = document.querySelector('.peyv-bookmark-menu');
  const book = activeBook();
  if (!menu || !book) return;
  const list = bookmarks().filter(item => item.bookId === book.id);
  menu.replaceChildren();
  const heading = document.createElement('h4');
  heading.textContent = `${t().marks} · ${list.length}`;
  menu.append(heading);
  if (!list.length) {
    const empty = document.createElement('small');
    empty.textContent = t().empty;
    menu.append(empty);
  }
  for (const item of list) {
    const button = document.createElement('button');
    const name = document.createElement('span');
    const page = document.createElement('small');
    name.textContent = item.title;
    page.textContent = item.pageLabel;
    button.append(name, page);
    button.addEventListener('click', () => { setPage(item.pageIndex + 1); menu.hidden = true; });
    menu.append(button);
  }
}

function updateProgress() {
  const output = document.querySelector('.peyv-reader-progress');
  const input = pageInput();
  if (!output || !input) return;
  const page = currentPage();
  const total = Math.max(1, Number(input.max || page));
  output.textContent = `${page}/${total} · %${Math.round(page / total * 100)}`;
}

function installReaderTools() {
  const toolbar = document.querySelector('.reader-book-toolbar');
  if (!toolbar || toolbar.querySelector('.peyv-reader-tools')) return;
  const tools = document.createElement('div');
  tools.className = 'peyv-reader-tools';
  const progress = document.createElement('span');
  progress.className = 'peyv-reader-progress';
  const mark = document.createElement('button');
  mark.type = 'button';
  mark.textContent = `🔖 ${t().mark}`;
  mark.addEventListener('click', markCurrentPage);
  const wrap = document.createElement('div');
  wrap.className = 'peyv-bookmark-wrap';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = t().marks;
  const menu = document.createElement('div');
  menu.className = 'peyv-bookmark-menu';
  menu.hidden = true;
  toggle.addEventListener('click', () => { menu.hidden = !menu.hidden; if (!menu.hidden) renderBookmarkMenu(); });
  wrap.append(toggle, menu);
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'peyv-reading-back';
  back.textContent = `↩ ${t().back}`;
  back.hidden = readingHistory.length === 0;
  back.addEventListener('click', returnToPreviousReading);
  tools.append(back, progress, mark, wrap);
  toolbar.append(tools);
  updateProgress();
}

function installSectionField() {
  const save = document.querySelector('.reader-notes .save-note');
  if (!save || document.querySelector('.peyv-section-field')) return;
  const book = activeBook();
  if (!book) return;
  const sections = readJson(SECTION_KEY, {});
  const label = document.createElement('label');
  label.className = 'peyv-section-field';
  label.textContent = t().section;
  const input = document.createElement('input');
  input.placeholder = t().sectionHint;
  input.value = sections[book.id] || '';
  input.addEventListener('input', () => {
    const currentBook = activeBook();
    if (!currentBook) return;
    const next = readJson(SECTION_KEY, {});
    next[currentBook.id] = input.value;
    writeJson(SECTION_KEY, next);
  });
  label.append(input);
  save.before(label);
}

function setControlled(element, value) {
  if (!element) return;
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

let lastBookId = null;
function syncBookDraft() {
  const book = activeBook();
  if (!book || book.id === lastBookId) return;
  const builtInInputs = [...document.querySelectorAll('.reader-notes label:not(.peyv-section-field) input')];
  const title = builtInInputs[0];
  const page = builtInInputs[1];
  const description = document.querySelector('.reader-notes textarea');
  const section = document.querySelector('.peyv-section-field input');
  const drafts = readJson(DRAFT_KEY, {});
  if (lastBookId) {
    drafts[lastBookId] = { title: title?.value || '', page: page?.value || '', description: description?.value || '', section: section?.value || '' };
  }
  const next = drafts[book.id] || { title: '', page: String((book.readingPosition?.pageIndex ?? 0) + 1), description: '', section: readJson(SECTION_KEY, {})[book.id] || '' };
  writeJson(DRAFT_KEY, drafts);
  setControlled(title, next.title);
  setControlled(page, next.page);
  setControlled(description, next.description);
  setControlled(section, next.section);
  lastBookId = book.id;
}

function attachSectionToSavedNote() {
  const book = activeBook();
  const section = document.querySelector('.peyv-section-field input')?.value?.trim() || '';
  if (!book) return;
  setTimeout(() => {
    const data = db();
    const candidate = [...(data.notes || [])]
      .filter(note => note.bookId === book.id && !note.deletedAt)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    if (!candidate) return;
    const noteSections = readJson(NOTE_SECTION_KEY, {});
    noteSections[candidate.id] = section;
    writeJson(NOTE_SECTION_KEY, noteSections);
    data.notes = data.notes.map(note => note.id === candidate.id ? { ...note, sectionLabel: section, updatedAt: new Date().toISOString() } : note);
    data.updatedAt = new Date().toISOString();
    writeJson(DB_KEY, data);
    renderResearchFolders(true);
  }, 180);
}

let folderSignature = '';
function renderResearchFolders(force = false) {
  const host = document.querySelector('.research-hub main');
  if (!host) return;
  const data = db();
  const noteSections = readJson(NOTE_SECTION_KEY, {});
  const bookSections = readJson(SECTION_KEY, {});
  const notes = (data.notes || []).filter(note => !note.deletedAt);
  const signature = notes.map(note => `${note.id}:${note.updatedAt}:${note.sectionLabel || noteSections[note.id] || bookSections[note.bookId] || ''}`).join('|');
  if (!force && signature === folderSignature && host.querySelector('.peyv-note-folders')) return;
  folderSignature = signature;
  host.querySelector('.peyv-note-folders')?.remove();
  const folders = document.createElement('section');
  folders.className = 'peyv-note-folders';
  const heading = document.createElement('h3');
  heading.textContent = t().folders;
  folders.append(heading);
  for (const book of (data.books || []).filter(item => !item.deletedAt)) {
    const bookNotes = notes.filter(note => note.bookId === book.id);
    if (!bookNotes.length) continue;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const count = document.createElement('span');
    const title = document.createElement('span');
    title.textContent = `📁 ${book.title}`;
    count.className = 'peyv-note-count';
    count.textContent = `${bookNotes.length} ${t().notes}`;
    summary.append(title, count);
    details.append(summary);
    const sectionOf = note => note.sectionLabel || noteSections[note.id] || bookSections[note.bookId] || t().none;
    const groups = Map.groupBy ? Map.groupBy(bookNotes, sectionOf) : bookNotes.reduce((map, note) => map.set(sectionOf(note), [...(map.get(sectionOf(note)) || []), note]), new Map());
    for (const [section, sectionNotes] of groups) {
      const group = document.createElement('div');
      group.className = 'peyv-section-group';
      const subtitle = document.createElement('h4');
      subtitle.textContent = `▸ ${section} (${sectionNotes.length})`;
      const list = document.createElement('ul');
      for (const note of sectionNotes) {
        const anchor = (data.anchors || []).find(item => note.anchorIds?.includes(item.id));
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'peyv-note-open';
        button.dataset.peyvNoteId = note.id;
        button.textContent = `${note.title || note.quote?.slice(0, 50) || t().notes}${anchor?.pageLabel ? ` — s. ${anchor.pageLabel}` : ''}`;
        item.append(button);
        list.append(item);
      }
      group.append(subtitle, list);
      details.append(group);
    }
    folders.append(details);
  }
  host.prepend(folders);
}

function tagBuiltInNoteButtons() {
  const book = activeBook();
  if (!book) return;
  const notes = (db().notes || []).filter(note => note.bookId === book.id && !note.deletedAt);
  for (const button of document.querySelectorAll('.reader-notes button:not(.save-note)')) {
    if (button.dataset.peyvNoteId || button.closest('.reader-note-mode')) continue;
    const text = button.textContent?.replace(/\s+/g, ' ').trim() || '';
    const note = notes.find(item => {
      const label = item.title || item.quote || item.content || item.comment || '';
      return label && text.startsWith(label.slice(0, Math.min(label.length, 50)));
    });
    if (note) button.dataset.peyvNoteId = note.id;
  }
}

let scheduled = false;
let protectedPage = null;
function enhance() {
  scheduled = false;
  if (!document.querySelector('.reader-center')) return;
  installReaderTools();
  installSectionField();
  syncBookDraft();
  updateProgress();
  renderResearchFolders();
  tagBuiltInNoteButtons();
  updateBackButton();
}
function scheduleEnhance() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(enhance);
}

document.addEventListener('click', event => {
  const readerButton = event.target.closest('.pdf-reader header button');
  if (readerButton) {
    const controls = [...document.querySelectorAll('.pdf-reader header button')];
    const controlIndex = controls.indexOf(readerButton);
    if (controlIndex >= 2) {
      const page = protectedPage || currentPage();
      const bookId = activeBook()?.id;
      for (const delay of [80, 220, 450]) {
        setTimeout(() => {
          if (activeBook()?.id === bookId && currentPage() !== page) setPage(page);
        }, delay);
      }
    }
  }
  if (event.target.closest('.reader-notes .save-note')) attachSectionToSavedNote();
  if (event.target.closest('.reader-book-list button')) setTimeout(scheduleEnhance, 250);
});
document.addEventListener('click', event => {
  if (event.target.closest('.reader-tabs button')) rememberVisibleReadingLocation();
  const noteButton = event.target.closest('[data-peyv-note-id]');
  if (noteButton) {
    const note = (db().notes || []).find(item => item.id === noteButton.dataset.peyvNoteId && !item.deletedAt);
    if (note) {
      event.preventDefault();
      event.stopImmediatePropagation();
      showNotePanel(note);
    }
    return;
  }
  if (!event.target.closest('.peyv-floating-note')) closeNotePanel();
}, true);
document.addEventListener('pointerdown', event => {
  protectedPage = event.target.closest('.pdf-reader header button') ? currentPage() : null;
}, true);
document.addEventListener('change', event => {
  if (event.target.matches('.pdf-reader header input[type="number"]')) setTimeout(persistVisiblePage, 120);
});
document.addEventListener('keydown', event => {
  if (!document.querySelector('.reader-center') || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.matches('input,textarea,select,[contenteditable="true"]')) return;
  if (event.key === 'PageDown' || event.key === 'ArrowRight') { event.preventDefault(); setPage(currentPage() + 1); }
  if (event.key === 'PageUp' || event.key === 'ArrowLeft') { event.preventDefault(); setPage(currentPage() - 1); }
});
window.addEventListener('beforeunload', persistVisiblePage);
new MutationObserver(scheduleEnhance).observe(document.documentElement, { childList: true, subtree: true });
scheduleEnhance();

window.peyvReaderShowNote = noteId => {
  const note = (db().notes || []).find(item => item.id === noteId && !item.deletedAt);
  if (note) showNotePanel(note);
};
window.peyvReaderOpenNote = noteId => {
  const note = (db().notes || []).find(item => item.id === noteId && !item.deletedAt);
  if (!note) return false;
  openBookAt(note.bookId, pageFor(note));
  for (const delay of [260, 620, 1100]) setTimeout(() => showNotePanel(note), delay);
  return true;
};
