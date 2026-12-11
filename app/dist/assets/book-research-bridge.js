const READER_DB_KEY = 'peyv.reader-research.v1';
const NOTE_SECTION_KEY = 'peyv.reader-note-sections.v1';
const BOOK_SECTION_KEY = 'peyv.reader-section.v1';
const WRITER_RETURN_KEY = 'peyv.writer-return.v1';
const PENDING_READER_KEY = 'peyv.writer-reader-pending.v1';

const ui = {
  tr: { preview: 'Notu görüntüle', returnWriter: 'Yazıya geri dön', book: 'Kitap', section: 'Bölüm', page: 'Sayfa', noSection: 'Bölümsüz' },
  ku: { preview: 'Nîşeyê bibîne', returnWriter: 'Vegere nivîsê', book: 'Pirtûk', section: 'Beş', page: 'Rûpel', noSection: 'Bê beş' },
  ar: { preview: 'عرض الملاحظة', returnWriter: 'العودة إلى الكتابة', book: 'الكتاب', section: 'القسم', page: 'الصفحة', noSection: 'بلا قسم' },
  fa: { preview: 'نمایش یادداشت', returnWriter: 'بازگشت به نوشتن', book: 'کتاب', section: 'بخش', page: 'صفحه', noSection: 'بدون بخش' },
  en: { preview: 'View note', returnWriter: 'Return to writing', book: 'Book', section: 'Section', page: 'Page', noSection: 'No section' },
  de: { preview: 'Notiz anzeigen', returnWriter: 'Zum Schreiben zurückkehren', book: 'Buch', section: 'Abschnitt', page: 'Seite', noSection: 'Ohne Abschnitt' }
};

const readJson = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || '') || fallback; } catch { return fallback; }
};
const locale = () => ['tr', 'ku', 'en', 'de', 'ar', 'fa'].includes(document.documentElement.lang) ? document.documentElement.lang : 'tr';
const text = () => ui[locale()] || ui.tr;
const readerDb = () => readJson(READER_DB_KEY, { books: [], notes: [], anchors: [] });
const normalize = value => String(value || '').replace(/\s+/g, ' ').trim();
const visible = element => !!element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
function studioIsVisible() {
  return visible(document.querySelector('.book-studio'));
}
const noteBody = note => normalize(note.quote || note.content || note.comment || note.title);

function noteAnchor(note, data = readerDb()) {
  return (data.anchors || []).find(anchor => note.anchorIds?.includes(anchor.id) && !anchor.deletedAt) || null;
}
function notePage(note, anchor = noteAnchor(note)) {
  if (anchor?.pageIndex !== null && anchor?.pageIndex !== undefined) return anchor.pageIndex + 1;
  const number = Number(anchor?.pageLabel);
  return Number.isFinite(number) && number > 0 ? number : 1;
}
function noteSection(note) {
  return note.sectionLabel || readJson(NOTE_SECTION_KEY, {})[note.id] || readJson(BOOK_SECTION_KEY, {})[note.bookId] || text().noSection;
}
function noteBook(note, data = readerDb()) {
  return (data.books || []).find(book => book.id === note.bookId && !book.deletedAt) || null;
}

function findNoteForCard(card) {
  const data = readerDb();
  const quote = normalize(card.querySelector('blockquote')?.textContent);
  const cardText = normalize(card.textContent);
  return (data.notes || []).find(note => {
    if (note.deletedAt || noteBody(note) !== quote) return false;
    const book = noteBook(note, data);
    return !book || cardText.includes(book.title);
  }) || null;
}

function editorElement() {
  return document.querySelector('.book-editor[contenteditable="true"], .book-editor [contenteditable="true"], .book-paper [contenteditable="true"]');
}
function caretOffset(root) {
  const selection = window.getSelection();
  if (!root || !selection?.rangeCount || !root.contains(selection.focusNode)) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const prefix = range.cloneRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(range.endContainer, range.endOffset);
  return prefix.toString().length;
}
function setCaretOffset(root, requested) {
  if (!root) return false;
  const target = Math.max(0, Number(requested || 0));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  let remaining = target;
  while ((node = walker.nextNode())) {
    if (remaining <= node.nodeValue.length) {
      const range = document.createRange();
      range.setStart(node, remaining);
      range.collapse(true);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      root.focus({ preventScroll: true });
      return true;
    }
    remaining -= node.nodeValue.length;
  }
  root.focus({ preventScroll: true });
  document.execCommand('selectAll', false, null);
  window.getSelection()?.collapseToEnd();
  return true;
}

function activeSectionTitle() {
  const active = document.querySelector('.book-list button.active');
  const strong = active?.querySelector('strong')?.textContent;
  if (strong) return normalize(strong);
  const identity = [...document.querySelectorAll('.book-identity *')].map(item => normalize(item.textContent)).filter(Boolean);
  return identity.at(-1) || '';
}
function captureWriterContext(noteId) {
  const editor = editorElement();
  const stage = document.querySelector('.book-stage');
  const active = document.querySelector('.book-list button.active');
  const context = {
    noteId,
    phase: 'reading',
    sectionTitle: activeSectionTitle(),
    sectionText: normalize(editor?.innerText),
    caret: caretOffset(editor),
    editorScrollTop: editor?.scrollTop || 0,
    stageScrollTop: stage?.scrollTop || 0,
    capturedAt: new Date().toISOString()
  };
  sessionStorage.setItem(WRITER_RETURN_KEY, JSON.stringify(context));
  return context;
}
function writerContext() {
  try { return JSON.parse(sessionStorage.getItem(WRITER_RETURN_KEY) || 'null'); } catch { return null; }
}

function enhanceStudioNotes() {
  if (!document.querySelector('.book-studio')) return;
  for (const card of document.querySelectorAll('.book-research-note')) {
    if (card.dataset.peyvWriterEnhanced) continue;
    const note = findNoteForCard(card);
    if (!note) continue;
    card.dataset.peyvWriterEnhanced = 'true';
    const anchor = noteAnchor(note);
    const meta = document.createElement('div');
    meta.className = 'peyv-writer-note-meta';
    meta.textContent = `${note.title || text().preview} · ${text().section}: ${noteSection(note)} · ${text().page}: ${anchor?.pageLabel || notePage(note)}`;
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'peyv-writer-note-preview';
    preview.textContent = text().preview;
    preview.dataset.peyvWriterPreview = note.id;
    const buttons = [...card.querySelectorAll('button')];
    const source = buttons.at(-1);
    if (source) {
      source.dataset.peyvWriterSource = note.id;
    }
    card.querySelector('blockquote')?.after(meta);
    (source?.parentElement || card).append(preview);
  }
}

function scheduleOpenReaderNote(noteId) {
  for (const delay of [120, 280, 520, 900, 1450]) {
    setTimeout(() => {
      if (!document.querySelector('.reader-center') || studioIsVisible()) return;
      if (window.peyvReaderOpenNote?.(noteId)) {
        sessionStorage.removeItem(PENDING_READER_KEY);
        enhanceReaderReturn();
      }
    }, delay);
  }
}

function findReaderLauncher() {
  const names = ['Pirtûkxane û Lêkolîn', 'Kitaplık ve Araştırma', 'Bibliothek und Recherche', 'المكتبة والبحث', 'کتابخانه و پژوهش'];
  return [...document.querySelectorAll('button')].find(button => names.some(name => normalize(button.textContent).includes(name)));
}

let pendingOpenReaderHandler = null;
function reactClickHandler(element) {
  if (!element) return null;
  const key = Object.keys(element).find(item => item.startsWith('__reactProps$'));
  return key && typeof element[key]?.onClick === 'function' ? element[key].onClick : null;
}
function invokeReactClick(handler, element) {
  if (!handler) return false;
  handler({ type: 'click', target: element, currentTarget: element, preventDefault() {}, stopPropagation() {} });
  return true;
}
function openReaderFromStudio(noteId) {
  sessionStorage.setItem(PENDING_READER_KEY, noteId);
  document.querySelector('.peyv-floating-note')?.remove();
  const back = [...document.querySelectorAll('button')].find(button =>
    visible(button) && /Vegere PEYV|PEYV.e dön|Zu PEYV zurückkehren|العودة إلى PEYV|بازگشت به PEYV/i.test(normalize(button.textContent))
  );
  if (back && !invokeReactClick(reactClickHandler(back), back)) back.click();
  for (const delay of [120, 300, 620, 1000, 1500]) {
    setTimeout(() => {
      if (studioIsVisible()) return;
      const launcher = findReaderLauncher();
      if (launcher && !invokeReactClick(reactClickHandler(launcher), launcher)) launcher.click();
      scheduleOpenReaderNote(noteId);
    }, delay);
  }
}

window.peyvBeforeOpenNoteSource = note => {
  const context = writerContext();
  if (!context || context.phase !== 'reading') return false;
  context.noteId = note?.id || context.noteId;
  sessionStorage.setItem(WRITER_RETURN_KEY, JSON.stringify(context));
  openReaderFromStudio(context.noteId);
  return true;
};

function openWriterSource(source, event) {
  if (!source?.dataset.peyvWriterSource) return false;
  event?.preventDefault?.();
  event?.stopImmediatePropagation?.();
  captureWriterContext(source.dataset.peyvWriterSource);
  const noteId = source.dataset.peyvWriterSource;
  setTimeout(() => openReaderFromStudio(noteId), 0);
  return true;
}

function enhanceReaderReturn() {
  const context = writerContext();
  if (!context || !document.querySelector('.reader-center') || studioIsVisible() || document.querySelector('.peyv-writer-return')) return;
  const host = document.querySelector('.peyv-reader-tools') || document.querySelector('.reader-book-toolbar') || document.querySelector('.reader-head');
  if (!host) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'peyv-writer-return';
  button.textContent = `↩ ${text().returnWriter}`;
  button.addEventListener('click', returnToWriter);
  host.prepend(button);
}

function findStudioLauncher() {
  const names = ['Kitap Stüdyosu', 'Stûdyoya Pirtûkan', 'Buchstudio', 'Buchschreibstudio', 'استوديو الكتاب', 'استودیوی کتاب'];
  return [...document.querySelectorAll('button')].find(button => names.some(name => normalize(button.textContent).includes(name)));
}
function restoreWriterContext() {
  const context = writerContext();
  if (!context || context.phase !== 'returning' || !document.querySelector('.book-studio')) return false;
  const section = [...document.querySelectorAll('.book-list button')].find(button => normalize(button.textContent).startsWith(context.sectionTitle));
  section?.click();
  const restore = () => {
    const editor = editorElement();
    if (!editor) return false;
    setCaretOffset(editor, context.caret);
    editor.scrollTop = context.editorScrollTop || 0;
    const stage = document.querySelector('.book-stage');
    if (stage) stage.scrollTop = context.stageScrollTop || 0;
    sessionStorage.removeItem(WRITER_RETURN_KEY);
    document.querySelector('.peyv-writer-return')?.remove();
    return true;
  };
  for (const delay of [60, 180, 420, 800]) setTimeout(restore, delay);
  return true;
}

function openStudioAndRestore() {
  if (document.querySelector('.book-studio')) {
    restoreWriterContext();
    return;
  }
  const launcher = findStudioLauncher();
  if (launcher && !invokeReactClick(reactClickHandler(launcher), launcher)) launcher.click();
  for (const delay of [100, 260, 520, 900, 1450]) setTimeout(restoreWriterContext, delay);
}
function returnToWriter() {
  const context = writerContext();
  if (!context) return;
  context.phase = 'returning';
  sessionStorage.setItem(WRITER_RETURN_KEY, JSON.stringify(context));
  document.querySelector('.peyv-floating-note')?.remove();
  const back = [...document.querySelectorAll('button')].find(button =>
    visible(button) && /Vegere PEYV|PEYV.e dön|Zu PEYV zurückkehren|العودة إلى PEYV|بازگشت به PEYV/i.test(normalize(button.textContent))
  );
  if (back && !invokeReactClick(reactClickHandler(back), back)) back.click();
  for (const delay of [120, 300, 600, 1000]) setTimeout(openStudioAndRestore, delay);
}

document.addEventListener('click', event => {
  const sourceJump = event.target.closest('.peyv-floating-note button');
  const context = writerContext();
  if (sourceJump && context?.phase === 'reading' && !/kapat|close/i.test(normalize(sourceJump.textContent))) {
    document.querySelector('.peyv-floating-note')?.remove();
    invokeReactClick(pendingOpenReaderHandler, null);
    scheduleOpenReaderNote(context.noteId);
  }
  const preview = event.target.closest('[data-peyv-writer-preview]');
  if (preview) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const source = preview.closest('.book-research-note')?.querySelector('[data-peyv-writer-source]');
    captureWriterContext(preview.dataset.peyvWriterPreview);
    window.peyvReaderShowNote?.(preview.dataset.peyvWriterPreview);
    const go = document.querySelector('.peyv-floating-note .peyv-note-go');
    if (go) go.addEventListener('click', goEvent => {
      goEvent.preventDefault();
      goEvent.stopImmediatePropagation();
      document.querySelector('.peyv-floating-note')?.remove();
      setTimeout(() => source?.click(), 0);
    }, { capture: true, once: true });
    return;
  }
  const source = event.target.closest('[data-peyv-writer-source]');
  if (source) {
    openWriterSource(source, event);
    return;
  }
}, true);

let queued = false;
let pendingLaunchQueued = false;
function openPendingReader() {
  const noteId = sessionStorage.getItem(PENDING_READER_KEY);
  if (!noteId || pendingLaunchQueued || studioIsVisible()) return;
  pendingLaunchQueued = true;
  setTimeout(() => {
    const launcher = findReaderLauncher();
    const handler = reactClickHandler(launcher);
    if (launcher && !invokeReactClick(handler, launcher)) launcher.click();
    scheduleOpenReaderNote(noteId);
    setTimeout(() => { pendingLaunchQueued = false; }, 1700);
  }, 80);
}
function enhance() {
  queued = false;
  enhanceStudioNotes();
  enhanceReaderReturn();
  const context = writerContext();
  if (context?.phase === 'returning' && document.querySelector('.book-studio')) restoreWriterContext();
  openPendingReader();
}
function scheduleEnhance() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(enhance);
}
new MutationObserver(scheduleEnhance).observe(document.documentElement, { childList: true, subtree: true });
scheduleEnhance();
