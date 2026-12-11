import { choiceScope, observeChoiceText, keepChoice, recordChoices, recordChoiceCarets, choiceHistoryCaret } from './proofing-choices.js';

import { proofingContextBefore } from './main-proofing-edits.js';

const CUSTOM_LOCALES = new Set(['ku', 'tr', 'en', 'de', 'ar', 'fa']);
const NATIVE_LOCALES = new Set();
const EDITABLE_SELECTOR = [
  '.page[contenteditable="true"]',
  '.book-editor[contenteditable="true"]',
  '.reader-center textarea',
  '.reader-notes label input:not([type])',
  '.reader-center input[type="text"]',
  '.reader-note-editor[contenteditable="true"]',
  '.sicil-object-content.text[contenteditable="true"]',
  '.sicil-inspector textarea',
  '.sicil-inspector input[type="text"]',
  '.hejmar-formula-bar > input:not(.hejmar-name-box)',
  '.hejmar-panel input[type="text"]',
  '[data-peyv-proofing="true"]'
].join(',');

const locale = () => {
  const raw = localStorage.getItem('dokuman.locale') || document.documentElement.lang || 'ku';
  return String(raw).toLowerCase().split('-')[0];
};

let worker;
let sequence = 0;
const loaded = new Set();
const loading = new Map();
const pending = new Map();
let menu;
const scanTimers = new WeakMap();
const highlightRangesByTarget = new Map();

function ensureWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./spellWorker-v6n4_N6Q.js', import.meta.url), { type: 'module' });
  worker.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type === 'loaded') loaded.add(data.locale);
    const key = data.id ?? `load:${data.locale}`;
    const resolve = pending.get(key);
    if (resolve) {
      pending.delete(key);
      resolve(data);
    }
  });
  return worker;
}

function request(data, timeout = 3500) {
  ensureWorker();
  const key = data.id ?? `load:${data.locale}`;
  return new Promise(resolve => {
    pending.set(key, resolve);
    worker.postMessage(data);
    window.setTimeout(() => {
      if (!pending.has(key)) return;
      pending.delete(key);
      resolve({ type: 'timeout', locale: data.locale });
    }, timeout);
  });
}

async function ensureLocale(code) {
  if (loaded.has(code)) return true;
  if (!loading.has(code)) {
    let custom = [];
    try { custom = JSON.parse(localStorage.getItem(`dokuman.dictionary.${code}`) || '[]'); } catch {}
    loading.set(code, request({ type: 'load', locale: code, custom }, 10000)
      .then(reply => reply.type === 'loaded').finally(() => loading.delete(code)));
  }
  return loading.get(code);
}

window.addEventListener('peyv-dictionary-updated', async event => {
  const { locale: code, from, to, source } = event.detail || {};
  if (source === 'global' || !CUSTOM_LOCALES.has(code) || !from || !to) return;
  if (await ensureLocale(code)) worker.postMessage({ type: 'add', locale: code, word: from, custom: [{ from, to }] });
});

async function saveManualCorrection(from, to) {
  const code = locale();
  const target = to.trim().normalize('NFC');
  if (!target || target === from || !(await ensureLocale(code))) return false;
  const key = `dokuman.dictionary.${code}`;
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
  custom = custom.filter(entry => !(entry && typeof entry === 'object' && entry.from === from));
  custom.push({ from, to: target });
  localStorage.setItem(key, JSON.stringify(custom));
  worker.postMessage({ type: 'add', locale: code, word: from, custom: [{ from, to: target }] });
  window.dispatchEvent(new CustomEvent('peyv-dictionary-updated', { detail: { locale: code, from, to: target, source: 'global' } }));
  return true;
}

function textOf(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    ? target.value
    : target.innerText || '';
}

function wordsOf(target) {
  return [...new Set((textOf(target).match(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu) || []).map(word => word.normalize('NFC')))];
}

function updateHighlights() {
  if (!globalThis.CSS?.highlights || typeof globalThis.Highlight !== 'function') return;
  const ranges = [];
  for (const [target, targetRanges] of highlightRangesByTarget) {
    if (!target.isConnected) {
      highlightRangesByTarget.delete(target);
      continue;
    }
    ranges.push(...targetRanges);
  }
  if (ranges.length) CSS.highlights.set('peyv-spelling', new Highlight(...ranges));
  else CSS.highlights.delete('peyv-spelling');
}

function markIncorrectWords(target, incorrect = []) {
  if (!target.matches('[contenteditable="true"]')) {
    highlightRangesByTarget.delete(target);
    updateHighlights();
    return;
  }
  const exact = new Set(incorrect.map(word => word.normalize('NFC')));
  const folded = new Set(incorrect.map(word => word.normalize('NFC').toLocaleLowerCase(locale())));
  const ranges = [];
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const pattern = /[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.no-spell,.misspelled')) continue;
    for (const match of node.nodeValue.matchAll(pattern)) {
      const word = match[0].normalize('NFC');
      if (!exact.has(word) && !folded.has(word.toLocaleLowerCase(locale()))) continue;
      const range = new Range();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      ranges.push(range);
    }
  }
  highlightRangesByTarget.set(target, ranges);
  updateHighlights();
}

function editableFrom(node) {
  return node instanceof Element ? node.closest(EDITABLE_SELECTOR) : null;
}

function applyLanguage(root = document) {
  const code = locale();
  for (const target of root.querySelectorAll?.(EDITABLE_SELECTOR) || []) {
    target.lang = code;
    target.spellcheck = !CUSTOM_LOCALES.has(code);
    target.dataset.peyvProofLocale = code;
  }
}

const FEEDBACK_LABELS = new Set([
  'Bersiv bişîne', 'Geri bildirim gönder', 'Send feedback', 'Feedback senden',
  'إرسال ملاحظات', 'ارسال بازخورد', 'Pirsgirêka vê taybetmendiyê ragihîne',
  'Bu özellikle ilgili sorun bildir', 'Report a problem with this feature',
  'Problem mit dieser Funktion melden', 'الإبلاغ عن مشكلة في هذه الميزة',
  'گزارش مشکل این قابلیت'
]);

function removeFeedback(root = document) {
  for (const element of root.querySelectorAll?.('.feedback-launcher,.feedback-backdrop,.feedback-dialog') || []) element.style.display = 'none';
  for (const button of root.querySelectorAll?.('button') || []) {
    if (FEEDBACK_LABELS.has(button.textContent.trim())) button.style.display = 'none';
  }
}

async function scan(target) {
  if (!target?.isConnected || target.matches('.page')) return;
  const code = locale();
  if (!CUSTOM_LOCALES.has(code) || !(await ensureLocale(code))) {
    target.classList.remove('peyv-proof-has-errors');
    delete target.dataset.peyvProofCount;
    highlightRangesByTarget.delete(target);
    updateHighlights();
    return;
  }
  const words = isFormula(target) ? [] : wordsOf(target);
  if (!words.length) {
    target.classList.remove('peyv-proof-has-errors');
    target.dataset.peyvProofCount = '0';
    highlightRangesByTarget.delete(target);
    updateHighlights();
    return;
  }
  const result = await request({ type: 'check', id: ++sequence, locale: code, words });
  if (result.type !== 'checked' || !target.isConnected) return;
  const count = result.incorrect?.length || 0;
  target.dataset.peyvProofCount = String(count);
  target.classList.toggle('peyv-proof-has-errors', count > 0);
  target.setAttribute('aria-invalid', count > 0 ? 'spelling' : 'false');
  markIncorrectWords(target, result.incorrect || []);
}

function scheduleScan(target) {
  const previous = scanTimers.get(target);
  if (previous) previous.forEach(clearTimeout);
  const timers = [380, 1050].map((delay, index) => window.setTimeout(() => {
    if (index === 1) scanTimers.delete(target);
    scan(target);
  }, delay));
  scanTimers.set(target, timers);
}

const typingRuns = new WeakMap();
const beforeHistory = new WeakMap();
const composing = new WeakSet();
const replacing = new WeakSet();
const isCell = target => target.matches('.hejmar-formula-bar > input:not(.hejmar-name-box)');
const isFormula = target => isCell(target) && /^\s*[=+@'-]/u.test(target.value);
const wordPart = /[\p{L}\p{M}'’\-\u200c]/u;

function isProse(target) {
  if (target.matches('.sicil-inspector textarea')) {
    // The inspector also edits the payloads of QR codes and barcodes.
    return !!document.querySelector('.sicil-object.selected .sicil-object-content.text');
  }
  if (target.matches('.reader-notes input')) {
    const notes = target.closest('.reader-notes');
    return target === notes.querySelector('label:not(.peyv-section-field) input') ||
      !!target.closest('.peyv-section-field');
  }
  return target.matches('.book-editor,.reader-center textarea,.reader-note-editor,.sicil-object-content.text') ||
    isCell(target);
}

function editingPoint(target) {
  if (document.activeElement !== target || !target.isConnected) return null;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.selectionStart === target.selectionEnd
      ? { node: null, text: target.value, caret: target.selectionEnd } : null;
  }
  const selection = getSelection();
  const node = selection?.focusNode;
  if (!selection?.isCollapsed || node?.nodeType !== Node.TEXT_NODE || !target.contains(node) ||
      node.parentElement.closest('code,pre,a,[contenteditable="false"],.no-spell')) return null;
  return { node, text: node.data, caret: selection.focusOffset };
}

function cancelTyping(target) {
  clearTimeout(typingRuns.get(target)?.timer);
  typingRuns.delete(target);
}

function selectOffsets(target, node, from, to) {
  if (node) getSelection().setBaseAndExtent(node, from, node, to);
  else target.setSelectionRange(from, to);
}

function choicePosition(target, node) {
  if (!node) return { text: target.value, base: 0 };
  const prefix = new Range();
  prefix.selectNodeContents(target);
  prefix.setEnd(node, 0);
  return { text: target.textContent, base: prefix.toString().length };
}

async function typingEdits(target, run) {
  const { code, point, start } = run;
  if (!(await ensureLocale(code))) return [];
  // Give the worker preceding sentence context even when a formatting span splits it.
  let beforeNode = '';
  if (point.node && target.contains(point.node)) {
    const block = point.node.parentElement?.closest('p,li,div,article');
    if (block && target.contains(block)) {
      const prefixRange = new Range();
      prefixRange.selectNodeContents(block);
      prefixRange.setEnd(point.node, 0);
      beforeNode = prefixRange.toString().slice(-256);
    }
  }
  const prefix = (beforeNode + point.text.slice(0, start)).slice(-256);
  const part = prefix + point.text.slice(start, point.caret);
  const reply = await request({ type: 'ku-autocorrect', id: ++sequence, locale: code,
    text: part, includeTrailing: true });
  if (!reply.corrections?.length) return [];
  const words = [...part.matchAll(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu)];
  const edits = [];
  const firstSeen = new Set();
  for (const [index, match] of words.entries()) {
    const change = reply.corrections.find(item => item.source === match[0] &&
      (item.occurrence === index || (item.occurrence == null && !(item.firstOnly && firstSeen.has(item.source)))));
    if (!change || change.source === change.target) continue;
    firstSeen.add(change.source);
    if (match.index < prefix.length) continue;
    const from = start + match.index - prefix.length;
    const to = from + change.source.length;
    if (keepChoice(run.scope, run.choice.base + from, change.source)) continue;
    const token = (point.text.slice(0, from).match(/\S*$/u)?.[0] || '') +
      change.source + (point.text.slice(to).match(/^\S*/u)?.[0] || '');
    if (/[@#_\\/\d=]|:\/\/|[a-z]\.[a-z]/iu.test(token) || wordPart.test(point.text[to] || '')) continue;
    edits.push({ from, to, target: change.target });
  }
  return edits;
}

async function correctTyping(target, run) {
  const { code, point } = run;
  const edits = await typingEdits(target, run);
  const live = editingPoint(target);
  if (!live || live.node !== point.node || live.text !== point.text || live.caret !== point.caret ||
      locale() !== code || typingRuns.get(target) !== run || isFormula(target)) return;
  typingRuns.delete(target);
  if (!edits.length) return;
  // Use Chromium's edit command so undo and controlled fields receive ordinary input.
  replacing.add(target);
  let node = live.node;
  let caret = live.caret;
  const applied = [];
  const undoEdits = [];
  try {
    for (const edit of edits.reverse()) {
      if (node && (!node.isConnected || edit.to > node.length)) break;
      selectOffsets(target, node, edit.from, edit.to);
      if (!document.execCommand('insertText', false, edit.target)) break;
      applied.push({ from: run.choice.base + edit.from, to: run.choice.base + edit.to, target: edit.target });
      const caretBefore = run.choice.base + caret;
      caret += edit.target.length - (edit.to - edit.from);
      undoEdits.push({ start:run.choice.base + edit.from, source:point.text.slice(edit.from, edit.to),
        target:edit.target, caretBefore, caretAfter:run.choice.base + caret });
      if (node) node = getSelection().focusNode;
    }
    if (!node || (node.isConnected && node.nodeType === Node.TEXT_NODE && caret <= node.length)) {
      selectOffsets(target, node, caret, caret);
    }
  } finally { replacing.delete(target); }
  if (applied.length) recordChoices(run.scope, run.choice.text, applied, point.node ? target.textContent : target.value);
  recordChoiceCarets(run.scope, undoEdits);
}

function scheduleTyping(target, event) {
  if (replacing.has(target)) return;
  const previous = typingRuns.get(target);
  cancelTyping(target);
  if (!event.isTrusted || event.isComposing || composing.has(target) || !isProse(target) ||
      isFormula(target) || !['insertText', 'insertCompositionText'].includes(event.inputType)) return;
  const point = editingPoint(target);
  if (!point || !event.data) return;
  let start = Math.max(0, point.caret - event.data.length);
  // Chromium turns a trailing NBSP into an ordinary space as the next word begins.
  // Controlled editors may also replace a text node while retaining its content.
  if (previous && previous.point.caret === start &&
      point.text.slice(0, start).replaceAll('\u00a0', ' ') ===
        previous.point.text.slice(0, start).replaceAll('\u00a0', ' ')) start = previous.start;
  while (start && !/\s/u.test(point.text[start - 1])) start--;
  const run = { point, start, code: locale(), timer: 0 };
  if (!CUSTOM_LOCALES.has(run.code)) return;
  run.scope = choiceScope(target, run.code);
  run.choice = choicePosition(target, point.node);
  observeChoiceText(run.scope, run.choice.text);
  typingRuns.set(target, run);
  run.timer = setTimeout(() => correctTyping(target, run), 420);
}

// Enter and Tab commit immediately, even while the language worker is still loading.
// Track the original cell rather than the formula bar, which is reused on navigation.
const committedCells = new WeakMap();
window.peyvCellProofing = {
  cancelAll(field) { if (field) committedCells.delete(field); },
  cancel(field, bookId, sheetId, address) {
    committedCells.get(field)?.delete(JSON.stringify([bookId, sheetId, address]));
  },
  async commit(field, bookId, sheetId, address, text, revision, api) {
    if (!field) return;
    this.cancel(field, bookId, sheetId, address);
    const run = typingRuns.get(field);
    if (!run || run.point.text !== text || isFormula(field) || composing.has(field)) return;
    cancelTyping(field);
    const key = JSON.stringify([bookId, sheetId, address]);
    const cells = committedCells.get(field) || new Map();
    committedCells.set(field, cells);
    cells.set(key, run);
    try {
      const edits = await typingEdits(field, run);
      if (!edits.length || !field.isConnected || locale() !== run.code ||
          committedCells.get(field) !== cells || cells.get(key) !== run) return;
      let corrected = text;
      for (const edit of edits.reverse()) {
        corrected = corrected.slice(0, edit.from) + edit.target + corrected.slice(edit.to);
      }
      const amendBook = book => {
        if (book.id !== bookId || book.metadata?.revision < revision) return book;
        const sheet = book.sheets.find(item => item.id === sheetId);
        if (!sheet || sheet.cells[address]?.input !== text) return book;
        const updated = api.edit(book, sheet, corrected);
        return updated === sheet ? book :
          { ...book, sheets: book.sheets.map(item => item === sheet ? updated : item) };
      };
      const current = api.latest();
      const updated = amendBook(current);
      if (updated === current) return;
      // Fold the edit into this commit, including subsequent commits' undo snapshots.
      api.apply(updated, book => {
        const amended = amendBook(book);
        return amended === book ? book : api.recalculate(amended);
      });
      recordChoices(run.scope, text, edits, corrected);
    } finally {
      if (cells.get(key) === run) cells.delete(key);
    }
  }
};

function wordAtInput(target) {
  const value = target.value || '';
  let start = target.selectionStart ?? 0;
  let end = target.selectionEnd ?? start;
  const letter = /[\p{L}\p{M}'’\-]/u;
  if (start === end) {
    while (start > 0 && letter.test(value[start - 1])) start -= 1;
    while (end < value.length && letter.test(value[end])) end += 1;
  }
  return { word: value.slice(start, end), start, end, target };
}

function wordAtContent(target, event) {
  const caret = document.caretPositionFromPoint?.(event.clientX, event.clientY);
  const selection = window.getSelection();
  const caretInside = caret?.offsetNode && target.contains(caret.offsetNode.nodeType === Node.TEXT_NODE ? caret.offsetNode.parentElement : caret.offsetNode);
  let node = caretInside ? caret.offsetNode : selection?.anchorNode;
  let offset = caretInside ? caret.offset : selection?.anchorOffset ?? 0;
  if (node?.nodeType !== Node.TEXT_NODE) node = node?.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE || !target.contains(node)) return null;
  const value = node.nodeValue || '';
  const letter = /[\p{L}\p{M}'’\-]/u;
  let start = Math.min(offset, value.length);
  let end = start;
  while (start > 0 && letter.test(value[start - 1])) start -= 1;
  while (end < value.length && letter.test(value[end])) end += 1;
  return { word: value.slice(start, end), start, end, target, node };
}

function replaceWord(context, replacement) {
  let inputDispatched = false;
  if (context.target instanceof HTMLInputElement || context.target instanceof HTMLTextAreaElement) {
    const target = context.target;
    target.focus();
    target.setSelectionRange?.(context.start, context.end);
    try {
      inputDispatched = document.execCommand('insertText', false, replacement);
    } catch {}
    if (!inputDispatched) {
      const nextValue = `${target.value.slice(0, context.start)}${replacement}${target.value.slice(context.end)}`;
      const prototype = target instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
      if (setter) setter.call(target, nextValue);
      else target.value = nextValue;
      const caret = context.start + replacement.length;
      target.setSelectionRange?.(caret, caret);
    }
  } else {
    context.node.replaceData(context.start, context.end - context.start, replacement);
  }
  if (!inputDispatched) context.target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: replacement }));
  context.target.dispatchEvent(new Event('change', { bubbles: true }));
  scheduleScan(context.target);
}

function closeMenu() {
  menu?.remove();
  menu = null;
}

function showMenu(event, context, suggestions) {
  closeMenu();
  menu = document.createElement('div');
  menu.className = 'peyv-global-spell-menu no-spell';
  menu.style.left = `${Math.min(event.clientX, innerWidth - 280)}px`;
  menu.style.top = `${Math.min(event.clientY, innerHeight - 250)}px`;
  const title = document.createElement('strong');
  title.textContent = context.word;
  menu.append(title);
  const list = document.createElement('div');
  list.className = 'peyv-global-spell-suggestions';
  if (suggestions.length) {
    for (const suggestion of suggestions.slice(0, 8)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = suggestion;
      button.addEventListener('click', () => { replaceWord(context, suggestion); closeMenu(); });
      list.append(button);
    }
  } else {
    const empty = document.createElement('span');
    empty.textContent = locale() === 'ku' ? 'Pêşniyar tune'
      : locale() === 'tr' ? 'Öneri yok'
      : locale() === 'en' ? 'No suggestions'
      : locale() === 'de' ? 'Keine Vorschläge'
      : locale() === 'ar' ? 'لا اقتراحات'
      : 'پیشنهادی نیست';
    list.append(empty);
  }
  menu.append(list);
  const manual = document.createElement('div');
  manual.className = 'peyv-global-spell-manual';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = context.word;
  input.lang = locale();
  input.spellcheck = false;
  input.setAttribute('aria-label', locale() === 'ku' ? 'Rastnivîsê binivîse' : 'Enter correction');
  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = locale() === 'ku' ? 'Sererast bike' : locale() === 'tr' ? 'Düzelt' : 'Correct';
  save.addEventListener('click', async () => {
    if (await saveManualCorrection(context.word, input.value)) {
      replaceWord(context, input.value.trim().normalize('NFC'));
      closeMenu();
    }
  });
  manual.append(input, save);
  menu.append(manual);
  document.body.append(menu);
}

document.addEventListener('contextmenu', async event => {
  const target = editableFrom(event.target);
  if (!target || isFormula(target)) return;
  const code = locale();
  applyLanguage(document);
  if (target.matches('.page') && CUSTOM_LOCALES.has(code)) return;
  if (NATIVE_LOCALES.has(code)) {
    if (target.matches('.page')) event.stopImmediatePropagation();
    return;
  }
  if (!CUSTOM_LOCALES.has(code)) return;
  const context = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    ? wordAtInput(target)
    : wordAtContent(target, event);
  if (!context?.word.trim()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const ready = await ensureLocale(code);
  if (!ready) return;
  const contextBefore = code === 'ku' ? proofingContextBefore(target, context.node, context.start) : '';
  const result = await request({ type: 'suggest', id: ++sequence, locale: code, word: context.word, contextBefore, custom: [] });
  showMenu(event, context, result.suggestions || []);
}, true);

// Chromium may select the restored word on undo. Restore the user's own
// caret only when the text change exactly reverses one of our replacements.
document.addEventListener('beforeinput', event => {
  if (!event.inputType?.startsWith('history')) return;
  const target = editableFrom(event.target);
  if (target && isProse(target)) beforeHistory.set(target, target.value ?? target.textContent);
}, true);

document.addEventListener('input', event => {
  const target = editableFrom(event.target);
  if (target) {
    if (event.inputType?.startsWith('history') && beforeHistory.has(target)) {
      const text = target.value ?? target.textContent;
      const scope = choiceScope(target, locale());
      observeChoiceText(scope, text);
      const caret = choiceHistoryCaret(scope, beforeHistory.get(target), text, event.inputType === 'historyUndo');
      beforeHistory.delete(target);
      if (caret !== null) {
        if ('selectionStart' in target) target.setSelectionRange(caret, caret);
        else {
          let start = 0;
          const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
          for (let node=walker.nextNode(); node; node=walker.nextNode()) {
            if (caret <= start + node.length) { getSelection().collapse(node, caret - start); break; }
            start += node.length;
          }
        }
      }
    }
    scheduleTyping(target, event);
    scheduleScan(target);
  }
}, true);

document.addEventListener('focusout', event => cancelTyping(event.target), true);
document.addEventListener('compositionstart', event => {
  cancelTyping(event.target);
  composing.add(event.target);
}, true);
document.addEventListener('compositionend', event => {
  composing.delete(event.target);
  const target = editableFrom(event.target);
  if (target && event.isTrusted && event.data) scheduleTyping(target, {
    isTrusted: true, isComposing: false, inputType: 'insertCompositionText', data: event.data
  });
}, true);

document.addEventListener('click', event => {
  if (!event.target.closest('.peyv-global-spell-menu')) closeMenu();
}, true);
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); }, true);
document.addEventListener('scroll', closeMenu, true);

const observer = new MutationObserver(records => {
  applyLanguage(document);
  removeFeedback(document);
  for (const record of records) for (const node of record.addedNodes) {
    if (!(node instanceof Element)) continue;
    if (node.matches?.(EDITABLE_SELECTOR)) scheduleScan(node);
    for (const target of node.querySelectorAll?.(EDITABLE_SELECTOR) || []) scheduleScan(target);
  }
});

applyLanguage(document);
removeFeedback(document);
observer.observe(document.documentElement, { childList: true, subtree: true });

