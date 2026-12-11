const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_PLAINTEXT_BYTES = 100 * 1024 * 1024;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function validSnapshot(value) {
  return Boolean(value && value.version === 1 && value.document
    && typeof value.document.title === 'string'
    && typeof value.document.html === 'string'
    && value.document.title.length <= 1024
    && Buffer.byteLength(value.document.html, 'utf8') <= MAX_PLAINTEXT_BYTES);
}

function createSecureRecoveryStore({ root, safeStorage, now = () => Date.now() }) {
  const filePath = path.join(root, 'document-recovery.v1.enc.json');

  async function clear() {
    await fs.promises.rm(filePath, { force: true }).catch(() => {});
    await fs.promises.rm(`${filePath}.bak`, { force: true }).catch(() => {});
  }

  async function save(snapshot) {
    if (!validSnapshot(snapshot)) throw new Error('Geçersiz belge kurtarma kaydı.');
    if (!safeStorage?.isEncryptionAvailable?.()) {
      await clear();
      return { saved: false, reason: 'encryption-unavailable' };
    }
    const plaintext = JSON.stringify(snapshot);
    if (Buffer.byteLength(plaintext, 'utf8') > MAX_PLAINTEXT_BYTES) throw new Error('Belge kurtarma sınırını aşıyor.');
    const wrapper = JSON.stringify({
      version: 1,
      createdAt: new Date(now()).toISOString(),
      ciphertext: safeStorage.encryptString(plaintext).toString('base64')
    });
    await fs.promises.mkdir(root, { recursive: true });
    const temporary = `${filePath}.tmp-${crypto.randomUUID()}`;
    const backup = `${filePath}.bak`;
    try {
      const handle = await fs.promises.open(temporary, 'wx', 0o600);
      try { await handle.writeFile(wrapper, 'utf8'); await handle.sync(); } finally { await handle.close(); }
      if (fs.existsSync(filePath)) { await fs.promises.rm(backup, { force: true }); await fs.promises.rename(filePath, backup); }
      try { await fs.promises.rename(temporary, filePath); await fs.promises.rm(backup, { force: true }); }
      catch (error) { if (fs.existsSync(backup) && !fs.existsSync(filePath)) await fs.promises.rename(backup, filePath); throw error; }
    } finally { await fs.promises.rm(temporary, { force: true }).catch(() => {}); }
    return { saved: true };
  }

  async function read(clearAfterRead = false) {
    let wrapper;
    try {
      const stat = await fs.promises.stat(filePath);
      if (!stat.isFile() || stat.size > MAX_PLAINTEXT_BYTES * 2) return null;
      wrapper = JSON.parse(await fs.promises.readFile(filePath, 'utf8'));
    } catch { return null; }
    finally { if (clearAfterRead) await clear(); }
    if (wrapper?.version !== 1 || typeof wrapper.ciphertext !== 'string') return null;
    const createdAt = Date.parse(wrapper.createdAt);
    if (!Number.isFinite(createdAt) || now() - createdAt > MAX_AGE_MS || createdAt - now() > 60_000) return null;
    if (!safeStorage?.isEncryptionAvailable?.()) return null;
    try {
      const snapshot = JSON.parse(safeStorage.decryptString(Buffer.from(wrapper.ciphertext, 'base64')));
      return validSnapshot(snapshot) ? snapshot : null;
    } catch { return null; }
  }

  // One shared backup path serves this document. Keep filesystem operations in IPC arrival order.
  let pending = Promise.resolve();
  function enqueue(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  return {
    filePath,
    save: snapshot => enqueue(() => save(snapshot)),
    peek: () => enqueue(() => read(false)),
    consume: () => enqueue(() => read(true)),
    clear: () => enqueue(clear)
  };
}

module.exports = { createSecureRecoveryStore, validSnapshot, MAX_PLAINTEXT_BYTES, MAX_AGE_MS };
