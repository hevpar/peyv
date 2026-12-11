// Remember a writer's change to a previously corrected occurrence. These are
// editing-session preferences, scoped to the editor, document and language.
const memories = new WeakMap();
const letters = /^[\p{L}\p{M}]+(?:['’\-\u200c][\p{L}\p{M}]+)*/u;
const letter = /[\p{L}\p{M}]/u;

export function choiceScope(root, language) {
  const identity = root.dataset.documentId || root.closest('[data-proof-context]')?.dataset.proofContext || '';
  return { root, id: JSON.stringify([identity, language]) };
}

function memory(scope, create) {
  let contexts = memories.get(scope.root);
  if (!contexts && create) memories.set(scope.root, contexts = new Map());
  if (!contexts) return;
  let state = contexts.get(scope.id);
  if (!state && create) {
    if (contexts.size >= 24) contexts.delete(contexts.keys().next().value);
    contexts.set(scope.id, state = { text: '', marks: [] });
  }
  return state;
}

export function observeChoiceText(scope, next) {
  const state = memory(scope, false);
  if (!state || state.text === next) return;
  const old = state.text;
  let start = 0, oldEnd = old.length, end = next.length;
  while (start < oldEnd && start < end && old[start] === next[start]) start++;
  while (start < oldEnd && start < end && old[oldEnd-1] === next[end-1]) { oldEnd--; end--; }
  const delta = next.length - old.length;
  state.marks = state.marks.filter(mark => {
    if (oldEnd <= mark.start && !(oldEnd === mark.start && start === mark.start && letter.test(next[end-1] || ''))) {
      mark.start += delta;
      mark.end += delta;
      return true;
    }
    // Typing more letters after an accepted correction (especially an initial
    // capital) is ordinary typing. Only extend a token already edited by hand.
    if (start >= mark.end &&
        !(mark.edited && start === mark.end && start === oldEnd && letter.test(next[start] || ''))) return true;
    // A replacement spanning unrelated words no longer identifies this occurrence.
    if (start < mark.start || oldEnd > mark.end) return false;
    const token = next.slice(mark.start).match(letters)?.[0] || '';
    mark.end = mark.start + token.length;
    mark.edited = true;
    return true;
  });
  state.text = next;
}

export function keepChoice(scope, start, word) {
  return !!memory(scope, false)?.marks.some(mark =>
    mark.start === start && mark.end === start + word.length && mark.edited);
}

export function recordChoices(scope, before, edits, after) {
  if (!edits.length) return;
  observeChoiceText(scope, before);
  const state = memory(scope, true);
  let offset = 0;
  for (const edit of [...edits].sort((a,b) => a.from - b.from)) {
    const from = edit.from + offset, to = edit.to + offset;
    const delta = edit.target.length - (to - from);
    state.marks = state.marks.filter(mark => {
      if (mark.start >= to) { mark.start += delta; mark.end += delta; return true; }
      return mark.end <= from;
    });
    state.marks.push({ start: from, end: from + edit.target.length, edited: false });
    offset += delta;
  }
  state.text = after;
  if (state.marks.length > 64) state.marks.splice(0, state.marks.length - 64);
}

export function recordChoiceCarets(scope, edits) {
  if (!edits.length) return;
  const state = memory(scope, true);
  state.carets = [...state.carets || [], ...edits].slice(-64);
}

export function choiceHistoryCaret(scope, before, after, undo) {
  if (before == null) return null;
  const edits = memory(scope, false)?.carets || [];
  for (let i=edits.length-1; i>=0; i--) {
    const edit = edits[i];
    const from = undo ? edit.target : edit.source, to = undo ? edit.source : edit.target;
    if (before.slice(edit.start, edit.start + from.length) !== from ||
        before.slice(0, edit.start) + to + before.slice(edit.start + from.length) !== after) continue;
    return undo ? edit.caretBefore : edit.caretAfter;
  }
  return null;
}
