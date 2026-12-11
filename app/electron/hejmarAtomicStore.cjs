const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const DEFAULT_MAX_BYTES = 100 * 1024 * 1024;
const RETRYABLE_CODES = new Set(['EBUSY', 'EPERM', 'EACCES']);

class HejmarStorageError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'HejmarStorageError';
    this.code = code;
    this.details = details;
  }
}

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const sha256 = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

function ensureInsideRoot(root, candidate) {
  const resolvedRoot = path.resolve(root);
  const resolvedCandidate = path.resolve(candidate);
  const relative = path.relative(resolvedRoot, resolvedCandidate);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new HejmarStorageError('HEJMAR_PATH_ESCAPE', 'HEJMAR kayıt yolu izinli profil kökünün dışında.');
  }
  return resolvedCandidate;
}

function validateWorkbook(workbook) {
  if (!workbook || typeof workbook !== 'object' || !Array.isArray(workbook.sheets) || workbook.sheets.length === 0) {
    throw new HejmarStorageError('HEJMAR_SCHEMA', 'Geçersiz HEJMAR çalışma kitabı.');
  }
  if (!/^[A-Za-z0-9._-]{1,128}$/u.test(String(workbook.id || ''))) {
    throw new HejmarStorageError('HEJMAR_WORKBOOK_ID', 'Geçersiz HEJMAR çalışma kitabı kimliği.');
  }
  const revision = Number(workbook.metadata?.revision || 0);
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw new HejmarStorageError('HEJMAR_REVISION', 'Geçersiz HEJMAR kayıt sürümü.');
  }
  for (const sheet of workbook.sheets) {
    if (!sheet || typeof sheet !== 'object' || !/^[A-Za-z0-9._-]{1,128}$/u.test(String(sheet.id || ''))) {
      throw new HejmarStorageError('HEJMAR_SCHEMA', 'Geçersiz HEJMAR sayfa yapısı.');
    }
  }
  return { workbookId: String(workbook.id), revision };
}

function parseAndValidate(buffer, maxBytes = DEFAULT_MAX_BYTES) {
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer);
  if (buffer.length > maxBytes) throw new HejmarStorageError('HEJMAR_SIZE', 'HEJMAR çalışma kitabı 100 MiB sınırını aşıyor.');
  let workbook;
  try { workbook = JSON.parse(buffer.toString('utf8')); }
  catch (error) { throw new HejmarStorageError('HEJMAR_CORRUPT_JSON', 'HEJMAR kayıt dosyası bozuk veya kesik.', { cause: error.message }); }
  const identity = validateWorkbook(workbook);
  return { workbook, identity, bytes: buffer.length, sha256: sha256(buffer) };
}

function createNodeAdapter() {
  return {
    ...fs.promises,
    faultPoint: async () => undefined,
  };
}

async function retryOperation(operation, { retries = 3, baseDelayMs = 18, stage = 'operation', faultPoint }) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      await faultPoint?.(`${stage}:attempt`, { attempt });
      return await operation();
    } catch (error) {
      lastError = error;
      if (!RETRYABLE_CODES.has(error?.code) || attempt === retries) throw error;
      await delay(baseDelayMs * (attempt + 1));
    }
  }
  throw lastError;
}

async function assertSafeRoot(adapter, root) {
  await adapter.mkdir(root, { recursive: true });
  const stat = await adapter.lstat(root);
  if (stat.isSymbolicLink()) {
    throw new HejmarStorageError('HEJMAR_REPARSE_ROOT', 'HEJMAR profil kökü yeniden yönlendiriliyor.');
  }
  if (!stat.isDirectory()) {
    throw new HejmarStorageError('HEJMAR_UNSAFE_ROOT', 'HEJMAR profil kökü bir klasör olmalı ve bağlantı olmamalıdır.');
  }
  const realRoot = await adapter.realpath(root);
  if (process.platform !== 'win32' && path.resolve(realRoot) !== path.resolve(root)) {
    throw new HejmarStorageError('HEJMAR_REPARSE_ROOT', 'HEJMAR profil kökü yeniden yönlendiriliyor.');
  }
}

async function syncFile(adapter, filePath) {
  const handle = await adapter.open(filePath, 'r+');
  try { await handle.sync(); } finally { await handle.close(); }
}

async function writeFully(adapter, handle, buffer, faultPoint) {
  let offset = 0;
  while (offset < buffer.length) {
    const length = Math.min(64 * 1024, buffer.length - offset);
    const result = await handle.write(buffer, offset, length, offset);
    if (!result || result.bytesWritten <= 0) throw new HejmarStorageError('HEJMAR_SHORT_WRITE', 'HEJMAR geçici dosyasına kısa yazma oluştu.');
    offset += result.bytesWritten;
    await faultPoint('write:after-chunk', { offset, total: buffer.length });
  }
  if (offset !== buffer.length) throw new HejmarStorageError('HEJMAR_SHORT_WRITE', 'HEJMAR geçici dosyası tam yazılamadı.');
}

function createHejmarStore(options = {}) {
  const root = path.resolve(options.root || '');
  if (!root) throw new HejmarStorageError('HEJMAR_ROOT', 'HEJMAR profil kökü gereklidir.');
  const adapter = options.adapter || createNodeAdapter();
  const filename = options.filename || 'hejmar-workbook.json';
  if (path.basename(filename) !== filename) throw new HejmarStorageError('HEJMAR_PATH_ESCAPE', 'HEJMAR dosya adı klasör içeremez.');
  const target = ensureInsideRoot(root, path.join(root, filename));
  const backup = ensureInsideRoot(root, `${target}.backup`);
  const audit = ensureInsideRoot(root, path.join(root, 'hejmar-storage-audit.jsonl'));
  const maxBytes = options.maxBytes || DEFAULT_MAX_BYTES;
  let queue = Promise.resolve();

  const point = async (stage, details = {}) => adapter.faultPoint?.(stage, details);
  const auditEvent = async record => {
    const line = `${JSON.stringify({ at: new Date().toISOString(), ...record })}\n`;
    try { await adapter.appendFile(audit, line, { encoding: 'utf8', mode: 0o600 }); } catch { /* audit must not overwrite the primary failure */ }
  };

  const readCandidate = async filePath => {
    try { return { state: 'valid', ...parseAndValidate(await adapter.readFile(filePath), maxBytes) }; }
    catch (error) {
      if (error?.code === 'ENOENT') return { state: 'missing', error };
      return { state: 'invalid', error };
    }
  };

  const load = async () => {
    await assertSafeRoot(adapter, root);
    const primary = await readCandidate(target);
    if (primary.state === 'valid') return { workbook: primary.workbook, recovered: false, source: 'primary', sha256: primary.sha256, bytes: primary.bytes };
    const previous = await readCandidate(backup);
    if (primary.state === 'missing' && previous.state === 'missing') return null;
    if (previous.state === 'valid') {
      const workbook = structuredClone(previous.workbook);
      workbook.metadata = { ...(workbook.metadata || {}), storageRecovery: { source: 'backup', at: new Date().toISOString() } };
      await auditEvent({ action: 'load', result: 'recovered', primary: primary.state, backupSha256: previous.sha256 });
      return { workbook, recovered: true, source: 'backup', sha256: previous.sha256, bytes: previous.bytes };
    }
    await auditEvent({ action: 'load', result: 'failed', primary: primary.state, backup: previous.state });
    throw new HejmarStorageError('HEJMAR_BOTH_CORRUPT', 'Ana HEJMAR kaydı ve yedeği okunamıyor; dosyalar korunmuştur.', { primary: primary.error?.code || primary.state, backup: previous.error?.code || previous.state });
  };

  const saveTask = async workbook => {
    await assertSafeRoot(adapter, root);
    const identity = validateWorkbook(workbook);
    const serialized = Buffer.from(JSON.stringify(workbook), 'utf8');
    if (serialized.length > maxBytes) throw new HejmarStorageError('HEJMAR_SIZE', 'HEJMAR çalışma kitabı 100 MiB sınırını aşıyor.');
    parseAndValidate(serialized, maxBytes);
    const existing = await readCandidate(target);
    if (existing.state === 'valid' && existing.identity.workbookId === identity.workbookId && identity.revision < existing.identity.revision) {
      throw new HejmarStorageError('HEJMAR_STALE_REVISION', 'Eski HEJMAR sürümü daha yeni kaydın üzerine yazamaz.', { current: existing.identity.revision, incoming: identity.revision });
    }
    const token = crypto.randomUUID();
    const temporary = ensureInsideRoot(root, `${target}.pending-${token}`);
    const backupTemporary = ensureInsideRoot(root, `${backup}.pending-${token}`);
    let handle;
    try {
      await point('open:before', { temporary });
      handle = await adapter.open(temporary, 'wx', 0o600);
      await point('open:after', { temporary });
      await writeFully(adapter, handle, serialized, point);
      await point('fsync:before', { temporary });
      await handle.sync();
      await point('fsync:after', { temporary });
      await handle.close(); handle = null;
      const verified = parseAndValidate(await adapter.readFile(temporary), maxBytes);
      if (verified.sha256 !== sha256(serialized)) throw new HejmarStorageError('HEJMAR_VERIFY', 'HEJMAR geçici dosyası doğrulanamadı.');
      if (existing.state === 'valid') {
        await point('backup:before', { backupTemporary });
        await adapter.copyFile(target, backupTemporary);
        await syncFile(adapter, backupTemporary);
        parseAndValidate(await adapter.readFile(backupTemporary), maxBytes);
        await retryOperation(() => adapter.rename(backupTemporary, backup), { stage: 'backup-rename', faultPoint: point });
        await point('backup:after', { backup });
      }
      await point('rename:before', { temporary, target });
      await retryOperation(() => adapter.rename(temporary, target), { stage: 'target-rename', faultPoint: point });
      await point('rename:after', { target });
      const committed = parseAndValidate(await adapter.readFile(target), maxBytes);
      if (committed.sha256 !== verified.sha256) throw new HejmarStorageError('HEJMAR_VERIFY', 'Kaydedilen HEJMAR dosyası doğrulanamadı.');
      await auditEvent({ action: 'save', result: 'ok', workbookId: identity.workbookId, revision: identity.revision, bytes: committed.bytes, sha256: committed.sha256 });
      return { saved: true, bytes: committed.bytes, sha256: committed.sha256, revision: identity.revision };
    } catch (error) {
      try { if (handle) await handle.close(); } catch {}
      for (const residue of [temporary, backupTemporary]) try { await adapter.unlink(residue); } catch {}
      await auditEvent({ action: 'save', result: 'failed', workbookId: identity.workbookId, revision: identity.revision, code: error?.code || 'HEJMAR_SAVE_FAILED', message: error?.message || String(error) });
      throw error instanceof HejmarStorageError ? error : new HejmarStorageError(error?.code || 'HEJMAR_SAVE_FAILED', `HEJMAR kaydı tamamlanamadı: ${error?.message || error}`);
    }
  };

  const save = workbook => {
    const task = () => saveTask(workbook);
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  };

  return { root, target, backup, audit, load, save, validateWorkbook, parseAndValidate };
}

module.exports = {
  DEFAULT_MAX_BYTES,
  HejmarStorageError,
  createHejmarStore,
  createNodeAdapter,
  ensureInsideRoot,
  parseAndValidate,
  validateWorkbook,
};
