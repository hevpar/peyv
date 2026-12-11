// Coordinates edits with the existing spell worker. Keep the text, positions and
// document identity together until its asynchronous answer has been checked.
import { choiceScope, observeChoiceText, keepChoice, recordChoices, recordChoiceCarets, choiceHistoryCaret } from './proofing-choices.js';
const sessions = new WeakMap();
const replacing = new WeakSet();
const capitalizing = new WeakSet();
const wordPattern = /[\p{L}\p{M}]+(?:[’'\-][\p{L}\p{M}]+)*/gu;
const blockSelector = 'p,div,li,td,th,blockquote,h1,h2,h3,h4,h5,h6,pre';
const excluded = '.no-spell,[contenteditable="false"],code,pre,a,script,style';

document.addEventListener('beforeinput', event => {
  const root = event.target.closest?.('.page[contenteditable="true"]');
  if (!root || capitalizing.has(root) || event.isComposing || event.inputType !== 'insertText' ||
      !/^\p{Ll}$/u.test(event.data || '') || !['ku','tr','en','de'].includes(root.lang?.split('-')[0])) return;
  const selection = root.ownerDocument.getSelection();
  if (!selection?.isCollapsed || !selection.rangeCount || !root.contains(selection.anchorNode)) return;
  const prefix = root.ownerDocument.createRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(selection.anchorNode, selection.anchorOffset);
  if (!/(?:^|[.!?]\s+|\n)\s*$/u.test(prefix.toString())) return;
  event.preventDefault();
  capitalizing.add(root);
  try { root.ownerDocument.execCommand('insertText', false, event.data.toLocaleUpperCase(root.lang)); }
  finally { capitalizing.delete(root); }
}, true);

// For a manual suggestion, send at most the preceding end of this line to
// the local spell worker. Keep the menu attached to the clicked occurrence.
export function proofingContextBefore(root, node, offset = 0) {
  if (!node) return (root?.value ?? '').slice(Math.max(0, offset - 64), offset).split(/[\r\n]/u).pop();
  if (!root?.contains(node) || node.nodeType !== Node.TEXT_NODE) return '';
  const block = node.parentElement.closest(blockSelector) || root;
  const walker = document.createTreeWalker(root.contains(block) ? block : root, NodeFilter.SHOW_ALL);
  walker.currentNode = node;
  let context = node.data.slice(Math.max(0, offset - 64), offset);
  while (context.length < 64 && walker.previousNode()) {
    const prev = walker.currentNode;
    if (prev.nodeName === 'BR' || prev.parentElement?.closest(excluded)) break;
    if (prev.nodeType === Node.TEXT_NODE) context = prev.data.slice(context.length - 64) + context;
  }
  return context.split(/[\r\n]/u).pop();
}

function currentSession(root) {
  const state = sessions.get(root);
  if (state && (state.documentId !== root.dataset.documentId || state.language !== root.lang)) {
    sessions.delete(root);
    return undefined;
  }
  return state;
}

function remember(root, state) {
  sessions.set(root, { documentId: root.dataset.documentId, language: root.lang, ...state });
  return sessions.get(root);
}

function snapshot(root) {
  const runs = [];
  let text = '', lastBlock, separate = false;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches(excluded)) {
        separate = true;
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeName === 'BR') { text += '\n'; continue; }
    if (node.nodeType !== Node.TEXT_NODE || !node.length) continue;
    const block = node.parentElement.closest(blockSelector);
    if (text && (block !== lastBlock || separate) && !text.endsWith('\n')) text += '\n';
    lastBlock = block;
    separate = false;
    runs.push({ node, start: text.length, end: text.length + node.length });
    text += node.data;
  }
  return { text, runs };
}

function changedInterval(before, after) {
  let start = 0, oldEnd = before.length, end = after.length;
  while (start < oldEnd && start < end && before[start] === after[start]) start++;
  while (oldEnd > start && end > start && before[oldEnd - 1] === after[end - 1]) { oldEnd--; end--; }
  while (start && !/\s/u.test(after[start - 1])) start--;
  while (end < after.length && !/\s/u.test(after[end])) end++;
  return { start, end };
}

document.addEventListener('beforeinput', event => {
  const root = event.target.closest?.('.page[contenteditable="true"]');
  if (!root) return;
  if (event.inputType?.startsWith('history')) {
    remember(root, { history: true, beforeHistory: snapshot(root).text });
    return;
  }
  const state = currentSession(root);
  if (!state || state.history) remember(root, { before: snapshot(root).text });
}, true);

// Automatic replacements already commit the complete corrected HTML in the
// worker callback. Keep Chromium's native undo entry without dispatching
// each intermediate replacement to React as another user keystroke.
document.addEventListener('input', event => {
  if (replacing.has(event.target)) { event.stopImmediatePropagation(); return; }
  if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
  const root = event.target.closest?.('.page[contenteditable="true"]');
  if (!root) return;
  const current = snapshot(root);
  const scope = choiceScope(root, root.lang);
  observeChoiceText(scope, current.text);
  const previous = currentSession(root)?.beforeHistory;
  const caret = choiceHistoryCaret(scope, previous, current.text, event.inputType === 'historyUndo');
  if (caret === null) return;
  const dest = current.runs.find(part => caret >= part.start && caret <= part.end);
  if (dest) root.ownerDocument.getSelection().collapse(dest.node, caret - dest.start);
}, true);

export function prepareMainProof(root, locale, id, includeTrailing) {
  let state = currentSession(root);
  if (state?.history) return null;
  // Input without a prior beforeinput is possible for editor paste commands.
  if (!state) state = remember(root, { before: '' });
  const { text } = snapshot(root);
  observeChoiceText(choiceScope(root, locale), text);
  const { start, end } = changedInterval(state.before, text);
  // Kurdish contextual rules use the preceding words in a sentence.
  const base = locale === 'ku' ? 0 : start;
  const sample = locale === 'ku' ? text : text.slice(base, end);
  state.pending = { text, start, end, base, sample, id, includeTrailing };
  return { type: 'ku-autocorrect', id, locale, text: sample, includeTrailing: includeTrailing || end < text.length && locale !== 'ku' };
}

export function hasMainEdit(root) {
  const state = currentSession(root);
  return Boolean(state && !state.history);
}

export function applyMainProof(root, reply, ignored) {
  const state = currentSession(root), request = state?.pending;
  if (!request || request.id !== reply.id || state.history) return 0;
  if (request.includeTrailing) sessions.delete(root);
  const current = snapshot(root);
  if (current.text !== request.text || !reply.corrections?.length) return 0;
  const scope = choiceScope(root, reply.locale);
  const words = [...request.sample.matchAll(wordPattern)];
  const changes = [];
  const selection = root.ownerDocument.getSelection();
  const caretRun = selection?.isCollapsed && current.runs.find(run => run.node === selection.anchorNode);
  let caret = caretRun ? caretRun.start + selection.anchorOffset : null;
  // Pagination may park a collapsed caret on a paragraph boundary or an
  // empty text node. Resolve that DOM position in the same text coordinate
  // system as the worker offsets before performing a native edit.
  if (caret === null && selection?.isCollapsed && selection.rangeCount && root.contains(selection.anchorNode)) {
    const point = selection.getRangeAt(0);
    const after = current.runs.find(part => point.comparePoint(part.node, 0) >= 0);
    caret = after?.start ?? current.text.length;
  }
  if (selection?.rangeCount && !selection.isCollapsed && root.contains(selection.anchorNode)) return 0;
  for (const fix of reply.corrections) {
    const word = words[fix.occurrence];
    if (!word || word[0] !== fix.source || !fix.target || fix.source === fix.target) continue;
    if (ignored?.has(reply.locale + ':' + fix.source.toLocaleLowerCase(reply.locale))) continue;
    const start = request.base + word.index, end = start + fix.source.length;
    if (start >= request.end || end <= request.start) continue;
    if (keepChoice(scope, start, fix.source)) continue;
    const run = current.runs.find(part => start >= part.start && end <= part.end);
    if (run) changes.push({ run, start, source: fix.source, target: fix.target });
  }
  // Reverse order keeps original offsets valid and preserves all inline markup.
  changes.sort((a, b) => b.start - a.start);
  const applied = [];
  const undoEdits = [];
  const useNativeUndo = caret !== null && root === root.ownerDocument.activeElement;
  replacing.add(root);
  try {
    for (const { run, start, source, target } of changes) {
      const live = run.node.isConnected && run.node.data.slice(start - run.start, start - run.start + source.length) === source
        ? run : snapshot(root).runs.find(part => start >= part.start && start + source.length <= part.end);
      if (!live || live.node.data.slice(start - live.start, start - live.start + source.length) !== source) continue;
      const offset = start - live.start;
      if (useNativeUndo) {
        let prefix = 0, suffix = 0;
        while (prefix < source.length && prefix < target.length && source[prefix] === target[prefix]) prefix++;
        while (suffix < source.length - prefix && suffix < target.length - prefix &&
               source[source.length - suffix - 1] === target[target.length - suffix - 1]) suffix++;
        const range = root.ownerDocument.createRange();
        range.setStart(live.node, offset + prefix);
        range.setEnd(live.node, offset + source.length - suffix);
        selection.removeAllRanges();
        selection.addRange(range);
        const inserted = target.slice(prefix, target.length - suffix);
        if (!root.ownerDocument.execCommand(inserted ? 'insertText' : 'delete', false, inserted)) continue;
      } else {
        live.node.replaceData(offset, source.length, target);
      }
      const caretBefore = caret;
      if (caret !== null && caret > start) {
        caret = caret >= start + source.length
          ? caret + target.length - source.length : start + Math.min(caret - start, target.length);
      }
      if (useNativeUndo) undoEdits.push({ start, source, target, caretBefore, caretAfter: caret });
      applied.push({ from:start, to:start + source.length, target });
    }
  } finally {
    replacing.delete(root);
    if (useNativeUndo && changes.length) {
      const dest = snapshot(root).runs.find(part => caret >= part.start && caret <= part.end);
      if (dest) selection.collapse(dest.node, caret - dest.start);
    }
  }
  if (applied.length) recordChoices(scope, current.text, applied, snapshot(root).text);
  recordChoiceCarets(scope, undoEdits);
  return applied.length;
}
