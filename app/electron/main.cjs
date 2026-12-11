const { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, screen, session, shell } = require('electron');
const path = require('path');
const { fileURLToPath } = require('url');
const fs = require('fs');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { createHejmarStore } = require('./hejmarAtomicStore.cjs');
const { assertTrustedHejmarSender } = require('./hejmarIpcSecurity.cjs');
const { chooseUserDataPath } = require('./hejmarUserDataPath.cjs');
const { createSecureRecoveryStore } = require('./secureRecoveryStore.cjs');
const { isAllowedExternalUrl } = require('./externalUrlPolicy.cjs');

// Hevpar build: Peyv works offline. The renderer may not open any network
// connection; web and mail links go to the system browser only after a click
// and a confirmation (see openExternalAfterConfirm).
const BLOCKED_RENDERER_URLS = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'];
// Only what Peyv itself uses: copying text (translation, spelling report) and
// the paste entry of its own editor menu. Every other permission is refused.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'clipboard-read']);
const APP_VERSION = '0.10.4';
const aboutCopy = {
  ku: { title: 'Derbarê Peyv', detail: 'Pêşdebir: Merg\nJi aliyê Hevpar ve tê belavkirin.\nLîsans: GPL-3.0-or-later\n\nPeyv bêyî înternetê dixebite û bi serê xwe tiştekî naşîne.\nhevpar.github.io' },
  de: { title: 'Über Peyv', detail: 'Entwickelt von: Merg\nVeröffentlicht von Hevpar.\nLizenz: GPL-3.0-or-later\n\nPeyv arbeitet ohne Internet und sendet von sich aus nichts.\nhevpar.github.io' },
  en: { title: 'About Peyv', detail: 'Developed by: Merg\nPublished by Hevpar.\nLicense: GPL-3.0-or-later\n\nPeyv works offline and sends nothing on its own.\nhevpar.github.io' },
  tr: { title: 'Peyv hakkında', detail: 'Geliştiren: Merg\nYayımlayan: Hevpar\nLisans: GPL-3.0-or-later\n\nPeyv internetsiz çalışır ve kendiliğinden hiçbir şey göndermez.\nhevpar.github.io' }
};

const legacyUserData = path.join(app.getPath('appData'), 'Doküman');
const hasExplicitUserData = process.argv.some(argument => String(argument).startsWith('--user-data-dir='));
const selectedUserData = chooseUserDataPath({
  appData: app.getPath('appData'),
  current: app.getPath('userData'),
  legacy: legacyUserData,
  hasExplicitUserData,
});
if (path.resolve(selectedUserData) !== path.resolve(app.getPath('userData'))) app.setPath('userData', selectedUserData);

let hejmarStore;
const getHejmarStore = () => {
  if (!hejmarStore) hejmarStore = createHejmarStore({ root: app.getPath('userData') });
  return hejmarStore;
};
const readerRoot = () => path.join(app.getPath('userData'), 'reader-library', 'assets');
const readerExtensions = new Set(['pdf','epub','txt','html','htm','docx']);
const readerMime = { pdf:'application/pdf', epub:'application/epub+zip', txt:'text/plain', html:'text/html', htm:'text/html', docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const nativeExtensions = new Set(['.peyv', '.hejmar', '.docx', '.xlsx']);
if (process.platform === 'win32') app.setAppUserModelId('org.hevpar.peyv');
let mainWindow = null;
let documentDirty = false;
let allowWindowClose = false;
let closeAfterSave = false;
let closePromptActive = false;
let currentHejmarFilePath = null;
let currentPeyvFilePath = null;
const closePromptCopy = {
  ku: {
    message: 'Guhertinên nehatine tomarkirin hene.',
    detail: 'Ma tu dixwazî berî girtinê belgeyê tomar bikî?',
    buttons: ['Tomar bike', 'Bê tomarkirinê derkeve', 'Betal bike']
  },
  tr: {
    message: 'Kaydedilmemiş değişiklikler var.',
    detail: 'Kapatmadan önce belgeyi kaydetmek ister misiniz?',
    buttons: ['Kaydet', 'Kaydetmeden çık', 'İptal']
  },
  ar: {
    message: 'توجد تغييرات غير محفوظة.',
    detail: 'هل تريد حفظ المستند قبل الإغلاق؟',
    buttons: ['حفظ', 'الخروج دون حفظ', 'إلغاء']
  },
  fa: {
    message: 'تغییرات ذخیره‌نشده وجود دارد.',
    detail: 'آیا می‌خواهید پیش از بستن، سند را ذخیره کنید؟',
    buttons: ['ذخیره', 'خروج بدون ذخیره', 'لغو']
  },
  en: {
    message: 'There are unsaved changes.',
    detail: 'Would you like to save the document before closing?',
    buttons: ['Save', 'Close without saving', 'Cancel']
  },
  de: {
    message: 'Es gibt nicht gespeicherte Änderungen.',
    detail: 'Möchten Sie das Dokument vor dem Schließen speichern?',
    buttons: ['Speichern', 'Ohne Speichern schließen', 'Abbrechen']
  }
};
// Asked before a link leaves Peyv. "Cancel" is the default button.
const linkPromptCopy = {
  ku: {
    message: 'Tu dixwazî vî lînkî li derveyî Peyv vekî?',
    detail: 'Peyv dê vê navnîşanê bide browser an bernameya e-nameyê:',
    buttons: ['Veke', 'Betal bike']
  },
  de: {
    message: 'Diesen Link außerhalb von Peyv öffnen?',
    detail: 'Peyv gibt diese Adresse an den Browser oder das E-Mail-Programm weiter:',
    buttons: ['Öffnen', 'Abbrechen']
  },
  tr: {
    message: 'Bu bağlantı Peyv dışında açılsın mı?',
    detail: 'Peyv bu adresi tarayıcıya veya e-posta programına iletecek:',
    buttons: ['Aç', 'İptal']
  },
  en: {
    message: 'Open this link outside Peyv?',
    detail: 'Peyv will pass this address to your browser or email program:',
    buttons: ['Open', 'Cancel']
  }
};
// World of the preload script (contextIsolation); page scripts cannot reach it.
const PRELOAD_WORLD_ID = 999;
// A link only leaves Peyv if real input happened this shortly before.
const USER_INPUT_WINDOW_MS = 3000;
let linkPromptActive = false;

async function followsUserInput(win) {
  try {
    const elapsed = await win.webContents.executeJavaScriptInIsolatedWorld(PRELOAD_WORLD_ID, [
      { code: "typeof peyvMsSinceUserInput === 'function' ? peyvMsSinceUserInput() : -1" }
    ]);
    return typeof elapsed === 'number' && elapsed >= 0 && elapsed <= USER_INPUT_WINDOW_MS;
  } catch {
    return false;
  }
}

// Hands a web or mail link to the system only after a click or key press in
// Peyv and after the user confirmed the full address. Navigations a script
// starts on its own are dropped without a dialog.
async function openExternalAfterConfirm(win, url) {
  if (!isAllowedExternalUrl(url) || !win || win.isDestroyed() || linkPromptActive) return;
  if (!(await followsUserInput(win))) return;
  if (linkPromptActive || win.isDestroyed()) return;
  linkPromptActive = true;
  try {
    const address = new URL(String(url)).href;
    const locale = await closePromptLanguage(win);
    const copy = Object.hasOwn(linkPromptCopy, locale) ? linkPromptCopy[locale] : linkPromptCopy.en;
    const { response } = await dialog.showMessageBox(win, {
      type: 'question', title: 'PEYV', message: copy.message,
      detail: `${copy.detail}\n\n${address}`,
      buttons: copy.buttons, defaultId: 1, cancelId: 1, noLink: true
    });
    if (response === 0) await shell.openExternal(address);
  } catch {
    // Nothing is opened when anything goes wrong.
  } finally {
    linkPromptActive = false;
  }
}

async function closePromptLanguage(win) {
  try {
    const locale = await win.webContents.executeJavaScript(
      "localStorage.getItem('dokuman.locale') || document.documentElement.lang || 'tr'",
      true
    );
    return String(locale || 'tr').toLowerCase().split('-')[0];
  } catch {
    return 'tr';
  }
}
let recoveryStore;
const getRecoveryStore = () => {
  if (!recoveryStore) recoveryStore = createSecureRecoveryStore({ root: app.getPath('userData'), safeStorage });
  return recoveryStore;
};
const assertTrustedRenderer = event => {
  const expectedSource = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents.getURL() : '';
  return assertTrustedHejmarSender(event, app.isPackaged, expectedSource);
};
let pendingNativePath = process.argv.find(argument => nativeExtensions.has(path.extname(String(argument)).toLowerCase())) || null;

function nativePathFromArgs(argv = []) {
  return argv.find(argument => nativeExtensions.has(path.extname(String(argument)).toLowerCase())) || null;
}

async function readNativeFile(filePath) {
  const resolved = path.resolve(String(filePath || ''));
  const extension = path.extname(resolved).toLowerCase();
  if (!nativeExtensions.has(extension)) throw new Error('Desteklenmeyen PEYV dosyası');
  const stat = await fs.promises.stat(resolved);
  if (!stat.isFile() || stat.size > 100 * 1024 * 1024) throw new Error('PEYV dosyası geçersiz veya çok büyük');
  if (stat.size === 0 && (extension === '.peyv' || extension === '.hejmar')) {
    return { extension: extension.slice(1), name: path.basename(resolved), filePath: resolved, createNew: true };
  }
  if (extension === '.docx' || extension === '.xlsx') {
    return { extension: extension.slice(1), name: path.basename(resolved), filePath: resolved, dataBase64: (await fs.promises.readFile(resolved)).toString('base64') };
  }
  const data = JSON.parse(await fs.promises.readFile(resolved, 'utf8'));
  if (extension === '.peyv' && (data?.kind !== 'peyv-document' || typeof data?.document?.html !== 'string')) throw new Error('Geçersiz PEYV belgesi');
  if (extension === '.hejmar' && (data?.kind !== 'peyv-hejmar' || !Array.isArray(data?.workbook?.sheets))) throw new Error('Geçersiz HEJMAR çalışma kitabı');
  return { extension: extension.slice(1), name: path.basename(resolved), filePath: resolved, data };
}

function runRegistry(args) {
  return new Promise((resolve, reject) => {
    execFile('reg.exe', args, { windowsHide: true }, error => error ? reject(error) : resolve());
  });
}

async function registerWindowsShellNew() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const executable = process.execPath;
  const hejmarIcon = path.join(process.resourcesPath, 'hejmar.ico');
  const registrations = [
    { extension: '.peyv', progId: 'PEYV Belgesi', label: 'PEYV Belgesi', mimeType: 'application/x-peyv-document', icon: `${executable},0` },
    { extension: '.hejmar', progId: 'HEJMAR Çalışma Kitabı', label: 'HEJMAR Çalışma Kitabı', mimeType: 'application/x-peyv-hejmar', icon: `\"${hejmarIcon}\",0` }
  ];
  for (const item of registrations) {
    const extensionKey = `HKCU\\Software\\Classes\\${item.extension}`;
    const progIdKey = `HKCU\\Software\\Classes\\${item.progId}`;
    await runRegistry(['add', extensionKey, '/ve', '/d', item.progId, '/f']);
    await runRegistry(['add', extensionKey, '/v', 'Content Type', '/d', item.mimeType, '/f']);
    await runRegistry(['add', `${extensionKey}\\ShellNew`, '/v', 'NullFile', '/t', 'REG_SZ', '/d', '', '/f']);
    await runRegistry(['add', progIdKey, '/ve', '/d', item.label, '/f']);
    await runRegistry(['add', `${progIdKey}\\DefaultIcon`, '/ve', '/d', item.icon, '/f']);
    await runRegistry(['add', `${progIdKey}\\shell\\open\\command`, '/ve', '/d', `\"${executable}\" \"%1\"`, '/f']);
  }
  execFile('ie4uinit.exe', ['-show'], { windowsHide: true }, () => {});
}

function runOptionalCommand(command, args) {
  return new Promise(resolve => {
    execFile(command, args, { windowsHide: true }, (error, stdout) => resolve({ ok: !error, stdout: String(stdout || '').trim() }));
  });
}

async function registerLinuxFileAssociations() {
  if (process.platform !== 'linux' || !app.isPackaged) return;
  const home = app.getPath('home');
  const dataRoot = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  const mimeRoot = path.join(dataRoot, 'mime');
  const mimePackages = path.join(mimeRoot, 'packages');
  const iconRoot = path.join(dataRoot, 'icons', 'hicolor', '256x256', 'mimetypes');
  const resources = [
    { source: path.join(process.resourcesPath, 'peyv-icon.png'), target: path.join(iconRoot, 'application-x-peyv-document.png') },
    { source: path.join(process.resourcesPath, 'hejmar-icon.png'), target: path.join(iconRoot, 'application-x-peyv-hejmar.png') }
  ];

  await fs.promises.mkdir(mimePackages, { recursive: true });
  await fs.promises.mkdir(iconRoot, { recursive: true });
  for (const resource of resources) {
    if (fs.existsSync(resource.source)) await fs.promises.copyFile(resource.source, resource.target);
  }

  const mimeXml = `<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="application/x-peyv-document">
    <comment>PEYV Belgesi</comment>
    <glob pattern="*.peyv"/>
  </mime-type>
  <mime-type type="application/x-peyv-hejmar">
    <comment>HEJMAR Çalışma Kitabı</comment>
    <glob pattern="*.hejmar"/>
  </mime-type>
</mime-info>
`;
  await fs.promises.writeFile(path.join(mimePackages, 'org.hevpar.peyv.xml'), mimeXml, { encoding: 'utf8', mode: 0o644 });

  const xdgTemplates = await runOptionalCommand('xdg-user-dir', ['TEMPLATES']);
  const templatesDir = xdgTemplates.ok && xdgTemplates.stdout ? xdgTemplates.stdout : path.join(home, 'Templates');
  await fs.promises.mkdir(templatesDir, { recursive: true });
  for (const template of ['PEYV Belgesi.peyv', 'HEJMAR Çalışma Kitabı.hejmar']) {
    const templatePath = path.join(templatesDir, template);
    if (!fs.existsSync(templatePath)) await fs.promises.writeFile(templatePath, '', { flag: 'wx', mode: 0o600 });
  }

  await runOptionalCommand('update-mime-database', [mimeRoot]);
  await runOptionalCommand('gtk-update-icon-cache', ['-f', '-t', path.join(dataRoot, 'icons', 'hicolor')]);
}

async function dispatchNativeFile(filePath) {
  if (!filePath) return;
  try {
    const payload = await readNativeFile(filePath);
    if (payload.extension === 'xlsx') currentHejmarFilePath = payload.filePath;
    currentPeyvFilePath = payload.extension === 'peyv' ? payload.filePath : null;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('peyv-file:open', payload);
  } catch (error) {
    if (mainWindow && !mainWindow.isDestroyed()) dialog.showMessageBox(mainWindow, { type: 'error', title: 'PEYV', message: 'Dosya açılamadı', detail: error.message || String(error) });
  }
}

async function savePeyvDocument(event, request) {
  const payload = request?.payload;
  if (payload?.kind !== 'peyv-document' || typeof payload?.document?.html !== 'string') {
    throw new Error('PEYV belge verisi geçersiz.');
  }
  const serialized = JSON.stringify(payload, null, 2);
  if (Buffer.byteLength(serialized, 'utf8') > 100 * 1024 * 1024) throw new Error('PEYV belgesi güvenli boyut sınırını aşıyor.');
  let filePath = request?.saveAs === true ? null : currentPeyvFilePath;
  if (!filePath || path.extname(filePath).toLowerCase() !== '.peyv') {
    if (request?.autoSave === true) {
      await getRecoveryStore().save({ version: 1, document: payload.document });
      return { saved: true, recoveryOnly: true, autoSaved: true };
    }
    const safeName = String(request?.name || 'PEYV.peyv').replace(/[\\/:*?\"<>|\u0000-\u001F]/g, ' ').trim() || 'PEYV.peyv';
    const win = BrowserWindow.fromWebContents(event.sender);
    const locale = await closePromptLanguage(win);
    const result = await dialog.showSaveDialog(win, {
      title: locale === 'en' ? (request?.saveAs === true ? 'PEYV — Save As' : 'Save PEYV project') : locale === 'de' ? (request?.saveAs === true ? 'PEYV — Speichern unter' : 'PEYV-Projekt speichern') : request?.saveAs === true ? 'PEYV — Farklı kaydet' : 'PEYV projesini kaydet',
      defaultPath: path.join(app.getPath('documents'), safeName.toLowerCase().endsWith('.peyv') ? safeName : `${safeName}.peyv`),
      filters: [{ name: locale === 'en' ? 'PEYV project' : locale === 'de' ? 'PEYV-Projekt' : 'PEYV projesi', extensions: ['peyv'] }]
    });
    if (result.canceled || !result.filePath) return { saved: false };
    filePath = result.filePath.toLowerCase().endsWith('.peyv') ? result.filePath : `${result.filePath}.peyv`;
  }
  await writeAtomicFile(filePath, Buffer.from(serialized, 'utf8'));
  currentPeyvFilePath = path.resolve(filePath);
  return { saved: true, filePath: currentPeyvFilePath, autoSaved: request?.autoSave === true };
}

async function writeAtomicFile(filePath, data) {
  const temporary = `${filePath}.tmp-${crypto.randomUUID()}`;
  const backup = `${filePath}.bak`;
  try {
    const handle = await fs.promises.open(temporary, 'wx', 0o600);
    try { await handle.writeFile(data); await handle.sync(); } finally { await handle.close(); }
    if (fs.existsSync(filePath)) {
      await fs.promises.rm(backup, { force: true });
      await fs.promises.rename(filePath, backup);
    }
    try {
      await fs.promises.rename(temporary, filePath);
      await fs.promises.rm(backup, { force: true });
    } catch (error) {
      if (fs.existsSync(backup) && !fs.existsSync(filePath)) await fs.promises.rename(backup, filePath);
      throw error;
    }
  } finally {
    await fs.promises.rm(temporary, { force: true }).catch(() => {});
  }
}

async function saveHejmarXlsx(event, request) {
  const data = request?.data;
  if (!Array.isArray(data) || data.length < 1 || data.length > 100 * 1024 * 1024 || data.some(byte => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
    throw new Error('XLSX verisi geçersiz veya çok büyük.');
  }
  let filePath = request?.saveAs === true ? null : currentHejmarFilePath;
  if (!filePath || path.extname(filePath).toLowerCase() !== '.xlsx') {
    const safeName = String(request?.name || 'HEJMAR.xlsx').replace(/[\\/:*?\"<>|\u0000-\u001F]/g, ' ').trim() || 'HEJMAR.xlsx';
    const win = BrowserWindow.fromWebContents(event.sender);
    const locale = await closePromptLanguage(win);
    const result = await dialog.showSaveDialog(win, {
      title: locale === 'en' ? (request?.saveAs === true ? 'HEJMAR — Save As' : 'Save HEJMAR workbook') : locale === 'de' ? (request?.saveAs === true ? 'HEJMAR — Speichern unter' : 'HEJMAR-Arbeitsmappe speichern') : request?.saveAs === true ? 'HEJMAR — Farklı kaydet' : 'HEJMAR çalışma kitabını kaydet',
      defaultPath: path.join(app.getPath('documents'), safeName.toLowerCase().endsWith('.xlsx') ? safeName : `${safeName}.xlsx`),
      filters: [{ name: locale === 'en' ? 'Excel workbook' : locale === 'de' ? 'Excel-Arbeitsmappe' : 'Excel çalışma kitabı', extensions: ['xlsx'] }]
    });
    if (result.canceled || !result.filePath) return { saved: false };
    filePath = result.filePath.toLowerCase().endsWith('.xlsx') ? result.filePath : `${result.filePath}.xlsx`;
  }
  await writeAtomicFile(filePath, Buffer.from(data));
  currentHejmarFilePath = path.resolve(filePath);
  return { saved: true, filePath: currentHejmarFilePath };
}

async function hashFile(filePath) {
  return new Promise((resolve,reject)=>{ const hash=crypto.createHash('sha256'); const stream=fs.createReadStream(filePath); stream.on('data',chunk=>hash.update(chunk)); stream.on('error',reject); stream.on('end',()=>resolve(hash.digest('hex'))); });
}

async function importReaderBooks(event) {
  const win=BrowserWindow.fromWebContents(event.sender);
  const locale=await closePromptLanguage(win);
  const result=await dialog.showOpenDialog(win,{title:locale==='en'?'Add books to the PEYV library':locale==='de'?'Bücher zur PEYV-Bibliothek hinzufügen':'Kitapları PEYV kitaplığına ekle',properties:['openFile','multiSelections'],filters:[{name:locale==='en'?'Books':locale==='de'?'Bücher':'Kitaplar',extensions:[...readerExtensions]}]});
  if(result.canceled)return {canceled:true,assets:[]};
  await fs.promises.mkdir(readerRoot(),{recursive:true}); const assets=[]; const rejected=[];
  for(const selectedPath of result.filePaths){
    try{
      const stat=await fs.promises.stat(selectedPath); const extension=path.extname(selectedPath).slice(1).toLowerCase();
      if(!stat.isFile()||!readerExtensions.has(extension))throw new Error('Desteklenmeyen dosya türü');
      if(stat.size>250*1024*1024)throw new Error('Dosya 250 MiB sınırını aşıyor');
      const sha256=await hashFile(selectedPath); const id=`asset-${crypto.randomUUID()}`; const storedName=`${sha256}.${extension}`; const target=path.join(readerRoot(),storedName);
      if(!fs.existsSync(target))await fs.promises.copyFile(selectedPath,target,fs.constants.COPYFILE_EXCL);
      assets.push({id,originalName:path.basename(selectedPath),extension,mime:readerMime[extension]||'application/octet-stream',size:stat.size,sha256,storedName,createdAt:new Date().toISOString()});
    }catch(error){rejected.push({name:path.basename(selectedPath),reason:error.message||String(error)});}
  }
  return {canceled:false,assets,rejected};
}

async function readReaderAsset(_event,request){
  const sha256=String(request?.sha256||''); const extension=String(request?.extension||'').toLowerCase();
  if(!/^[0-9a-f]{64}$/u.test(sha256)||!readerExtensions.has(extension))throw new Error('Geçersiz kitap varlığı');
  const filePath=path.join(readerRoot(),`${sha256}.${extension}`); const stat=await fs.promises.stat(filePath);
  if(stat.size>100*1024*1024)throw new Error('Bu dosya temel okuyucu önizleme sınırını aşıyor');
  const buffer=await fs.promises.readFile(filePath);
  // Electron's invoke bridge can stall on typed-array/ArrayBuffer return values in
  // some runtime versions. A plain byte array is clone-safe; the renderer restores
  // it to Uint8Array before handing it to PDF.js/Mammoth.
  const data = Array.from(buffer);
  return {data,mime:readerMime[extension],size:stat.size};
}

const trustedHandler = handler => async (event, ...args) => {
  assertTrustedRenderer(event);
  return handler(event, ...args);
};

// Hevpar build: the online language check of the original program is left out.
// Peyv stores no API key and sends no text; the window offers no such function.
ipcMain.handle('dokuman-export:pdf', async (event, request) => {
  assertTrustedRenderer(event);
  const win = BrowserWindow.fromWebContents(event.sender);
  const rawTitle = String(request?.title || 'PEYV');
  const safeTitle = rawTitle.trim().replace(/[\\/:*?"<>|]/g, '-') || 'PEYV';
  const result = await dialog.showSaveDialog(win, {
    title: 'PDF',
    defaultPath: path.join(app.getPath('documents'), `${safeTitle}.pdf`),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePath) return { saved: false };
  const allowedPageSizes = new Set(['A3','A4','A5','Letter','Legal']);
  const pageSize = allowedPageSizes.has(request?.pageSize) ? request.pageSize : 'A4';
  const pdf = await event.sender.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    pageSize,
    landscape: request?.orientation === 'landscape',
    margins: { marginType: 'none' }
  });
  const temporary = `${result.filePath}.tmp-${crypto.randomUUID()}`; const backup = `${result.filePath}.bak`;
  try {
    const handle = await fs.promises.open(temporary, 'wx', 0o600);
    try { await handle.writeFile(pdf); await handle.sync(); } finally { await handle.close(); }
    if (fs.existsSync(result.filePath)) { await fs.promises.rm(backup, { force:true }); await fs.promises.rename(result.filePath, backup); }
    try { await fs.promises.rename(temporary, result.filePath); await fs.promises.rm(backup, { force:true }); }
    catch (error) { if (fs.existsSync(backup) && !fs.existsSync(result.filePath)) await fs.promises.rename(backup, result.filePath); throw error; }
  } finally { await fs.promises.rm(temporary, { force:true }).catch(()=>{}); }
  return { saved: true, filePath: result.filePath };
});
ipcMain.handle('dokuman-export:docx', async (event, request) => {
  assertTrustedRenderer(event);
  const rawTitle = String(request?.title || 'PEYV');
  const safeTitle = rawTitle.trim().replace(/[\\/:*?"<>|]/g, '-') || 'PEYV';
  const data = request?.data;
  if (!data || typeof data.byteLength !== 'number' || data.byteLength < 1 || data.byteLength > 100 * 1024 * 1024) throw new Error('DOCX verisi geçersiz veya çok büyük.');
  const win = BrowserWindow.fromWebContents(event.sender);
  const locale = await closePromptLanguage(win);
  const result = await dialog.showSaveDialog(win, {
    title: locale === 'en' ? 'Save PEYV document' : locale === 'de' ? 'PEYV-Dokument speichern' : 'PEYV belgesini kaydet',
    defaultPath: path.join(app.getPath('documents'), `${safeTitle}.docx`),
    filters: [{ name: locale === 'en' ? 'Word document' : locale === 'de' ? 'Word-Dokument' : 'Word belgesi', extensions: ['docx'] }]
  });
  if (result.canceled || !result.filePath) return { saved: false };
  const temporary = `${result.filePath}.tmp-${crypto.randomUUID()}`;
  const backup = `${result.filePath}.bak`;
  try {
    const handle = await fs.promises.open(temporary, 'wx', 0o600);
    try { await handle.writeFile(Buffer.from(data)); await handle.sync(); } finally { await handle.close(); }
    if (fs.existsSync(result.filePath)) { await fs.promises.rm(backup, { force: true }); await fs.promises.rename(result.filePath, backup); }
    try { await fs.promises.rename(temporary, result.filePath); await fs.promises.rm(backup, { force: true }); }
    catch (error) { if (fs.existsSync(backup) && !fs.existsSync(result.filePath)) await fs.promises.rename(backup, result.filePath); throw error; }
  } finally { await fs.promises.rm(temporary, { force: true }).catch(() => {}); }
  return { saved: true, filePath: result.filePath };
});
ipcMain.handle('peyv-session:set-dirty', (event, value) => {
  assertTrustedRenderer(event);
  documentDirty = value === true;
  return { dirty: documentDirty };
});
ipcMain.handle('peyv-recovery:update', (event, snapshot) => {
  assertTrustedRenderer(event);
  return getRecoveryStore().save(snapshot);
});
ipcMain.handle('peyv-recovery:consume', event => {
  assertTrustedRenderer(event);
  return getRecoveryStore().consume();
});
ipcMain.handle('peyv-recovery:peek', event => {
  assertTrustedRenderer(event);
  return getRecoveryStore().peek();
});
ipcMain.handle('peyv-recovery:clear', event => {
  assertTrustedRenderer(event);
  return getRecoveryStore().clear();
});
ipcMain.handle('peyv-session:save-result', async (event, saved) => {
  assertTrustedRenderer(event);
  if (saved === true) {
    documentDirty = false;
    await getRecoveryStore().clear();
    if (closeAfterSave && mainWindow && !mainWindow.isDestroyed()) {
      allowWindowClose = true;
      mainWindow.close();
    }
  }
  closeAfterSave = false;
  return { saved: saved === true };
});
ipcMain.handle('peyv-session:discard-and-close', event => {
  assertTrustedRenderer(event);
  if (mainWindow && !mainWindow.isDestroyed()) { allowWindowClose = true; mainWindow.close(); }
  return { closed: true };
});
ipcMain.handle('peyv-reader:import', trustedHandler(importReaderBooks));
ipcMain.handle('peyv-reader:read-asset', trustedHandler(readReaderAsset));
ipcMain.handle('peyv-hejmar:load', async event => {
  assertTrustedRenderer(event);
  const result = await getHejmarStore().load();
  return result?.workbook || null;
});
ipcMain.handle('peyv-hejmar:save', async (event, workbook) => {
  assertTrustedRenderer(event);
  return getHejmarStore().save(workbook);
});
ipcMain.handle('peyv-hejmar-file:save-xlsx', trustedHandler(saveHejmarXlsx));
ipcMain.handle('peyv-hejmar-file:clear-path', trustedHandler(() => {
  currentHejmarFilePath = null;
  return { cleared: true };
}));
ipcMain.handle('peyv-document:save', trustedHandler(savePeyvDocument));
ipcMain.handle('peyv-document:clear-path', trustedHandler(() => {
  currentPeyvFilePath = null;
  return { cleared: true };
}));
ipcMain.handle('peyv-file:consume', trustedHandler(async () => {
  const filePath = pendingNativePath; pendingNativePath = null;
  if (!filePath) return null;
  const payload = await readNativeFile(filePath);
  if (payload.extension === 'xlsx') currentHejmarFilePath = payload.filePath;
  currentPeyvFilePath = payload.extension === 'peyv' ? payload.filePath : null;
  return payload;
}));

// Chromium's own spell checker downloads dictionaries from Google on Linux.
// Peyv brings its own offline dictionaries, so it stays off there.
const useNativeSpellChecker = process.platform === 'win32' || process.platform === 'darwin';

const appPageRoot = () => path.resolve(__dirname, '..', 'dist');
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

// True only for files of Peyv's own interface (dist folder), or for the
// development server while running unpackaged.
function isAppPageUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === 'file:') {
      const target = path.resolve(fileURLToPath(url));
      const root = appPageRoot();
      return samePath(target, root) || samePath(target.slice(0, root.length + 1), root + path.sep);
    }
    if (!app.isPackaged) return url.origin === new URL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173').origin;
    return false;
  } catch { return false; }
}

// Subframes may only show Peyv's own files or local blank or blob content.
// Peyv itself uses no subframes; this keeps injected ones from loading anything else.
function isAllowedSubframeUrl(value) {
  const url = String(value || '');
  if (url === 'about:blank' || url === 'about:srcdoc') return true;
  if (url.startsWith('blob:')) return true;   // blob URLs only resolve inside this page's own origin
  return isAppPageUrl(url);
}

function isPermissionAllowed(webContents, permission, requestingUrl) {
  if (!ALLOWED_PERMISSIONS.has(permission)) return false;
  if (!webContents || !mainWindow || mainWindow.isDestroyed() || webContents !== mainWindow.webContents) return false;
  return isAppPageUrl(requestingUrl);
}

function configureOfflineSession() {
  const ses = session.defaultSession;
  // Network requests are always cancelled. Local files are only served from
  // Peyv's own interface folder, so the page cannot read other files on disk
  // (documents and books reach it through the main process instead).
  ses.webRequest.onBeforeRequest({ urls: [...BLOCKED_RENDERER_URLS, 'file://*/*'] }, (details, callback) => {
    callback({ cancel: !(details.url.startsWith('file:') && isAppPageUrl(details.url)) });
  });
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    callback(details?.isMainFrame !== false && isPermissionAllowed(webContents, permission, details?.requestingUrl));
  });
  ses.setPermissionCheckHandler((webContents, permission, _requestingOrigin, details) => {
    return details?.isMainFrame !== false && isPermissionAllowed(webContents, permission, details?.requestingUrl);
  });
  // No USB, HID, serial or Bluetooth devices: refuse access and cancel every chooser.
  ses.setDevicePermissionHandler(() => false);
  ses.on('select-hid-device', (event, _details, callback) => { event.preventDefault(); callback(); });
  ses.on('select-usb-device', (event, _details, callback) => { event.preventDefault(); callback(); });
  ses.on('select-serial-port', (event, _portList, _webContents, callback) => { event.preventDefault(); callback(''); });
  if (!useNativeSpellChecker) {
    ses.setSpellCheckerEnabled(false);
    ses.setSpellCheckerLanguages([]);
  }
}

async function showAboutDialog(win) {
  const locale = win ? await closePromptLanguage(win) : 'ku';
  const copy = aboutCopy[locale] || aboutCopy.ku;
  const options = { type: 'info', title: copy.title, message: `Peyv ${APP_VERSION}`, detail: copy.detail, noLink: true };
  return win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options);
}

function installApplicationMenu() {
  const template = [
    { label: 'Peyv', submenu: [
      { label: 'Derbarê Peyv / About', click: () => showAboutDialog(mainWindow && !mainWindow.isDestroyed() ? mainWindow : null) },
      { type: 'separator' },
      { role: 'quit' }
    ] },
    { role: 'editMenu' },
    { label: 'Dîtin / View', submenu: [
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
      { type: 'separator' },
      { role: 'togglefullscreen' }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function configureNativeSpellChecker() {
  if (!useNativeSpellChecker) return [];
  const spellSession = session.defaultSession;
  const available = new Set(spellSession.availableSpellCheckerLanguages || []);
  const preferred = ['en-US', 'en-GB', 'de-DE', 'de', 'tr-TR', 'tr', 'ar', 'fa'];
  const selected = preferred.filter(language => available.has(language));
  if (selected.length) spellSession.setSpellCheckerLanguages(selected);
  return selected;
}

function installNativeTextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    if (!params.isEditable) return;
    const template = [];
    if (params.misspelledWord) {
      for (const suggestion of (params.dictionarySuggestions || []).slice(0, 8)) {
        template.push({ label: suggestion, click: () => win.webContents.replaceMisspelling(suggestion) });
      }
      if (template.length) template.push({ type: 'separator' });
      template.push({ label: params.misspelledWord, enabled: false });
      template.push({
        label: 'Sözlüğe ekle / Add to dictionary',
        click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord)
      });
      template.push({ type: 'separator' });
    }
    template.push(
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'selectAll' }
    );
    Menu.buildFromTemplate(template).popup({ window: win });
  });
}

function createWindow() {
  const icon = app.isPackaged
    ? path.join(__dirname, '..', 'dist', 'peyv-icon.png')
    : path.join(__dirname, '..', 'public', 'peyv-icon.png');
  const { width: workWidth, height: workHeight } = screen.getPrimaryDisplay().workAreaSize;
  const initialWidth = Math.min(1440, Math.max(720, Math.floor(workWidth * 0.94)));
  const initialHeight = Math.min(960, Math.max(520, Math.floor(workHeight * 0.92)));
  const win = new BrowserWindow({
    width: initialWidth,
    height: initialHeight,
    minWidth: Math.min(720, workWidth),
    minHeight: Math.min(520, workHeight),
    center: true,
    backgroundColor: '#f2f2ef',
    title: 'PEYV',
    icon,
    titleBarStyle: 'hiddenInset',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: useNativeSpellChecker
    }
  });
  mainWindow = win;
  installNativeTextMenu(win);
  documentDirty = false; allowWindowClose = false; closeAfterSave = false; closePromptActive = false;
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (!app.isPackaged && process.env.PEYV_ELECTRON_PREVIEW === '1') {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else if (!app.isPackaged) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternalAfterConfirm(win, url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    const current = win.webContents.getURL();
    if (url === current) return;
    event.preventDefault();
    openExternalAfterConfirm(win, url);
  });
  // The main frame is handled above. A subframe never leaves Peyv's own files and
  // never opens the system browser on its own.
  win.webContents.on('will-frame-navigate', details => {
    if (details.isMainFrame) return;
    if (!isAllowedSubframeUrl(details.url)) details.preventDefault();
  });
  win.webContents.on('will-attach-webview', event => event.preventDefault());
  win.webContents.on('select-bluetooth-device', (event, _devices, callback) => { event.preventDefault(); callback(''); });
  win.on('close', async event => {
    if (allowWindowClose || !documentDirty) return;
    event.preventDefault();
    if (closePromptActive) return;
    closePromptActive = true;
    const locale = await closePromptLanguage(win);
    const copy = closePromptCopy[locale] || closePromptCopy.tr;
    dialog.showMessageBox(win, {
      type: 'warning', title: 'PEYV', message: copy.message,
      detail: copy.detail,
      buttons: copy.buttons, defaultId: 0, cancelId: 2, noLink: true
    }).then(({ response }) => {
      closePromptActive = false;
      if (response === 0) { closeAfterSave = true; win.webContents.send('peyv-session:save-before-close'); }
      if (response === 1) win.webContents.send('peyv-session:flush-and-close');
    }).catch(() => { closePromptActive = false; });
  });
  win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
}

const singleInstance = process.env.PEYV_ELECTRON_PREVIEW === '1' || app.requestSingleInstanceLock();
if (!singleInstance) app.quit();
else {
  app.on('second-instance', (_event, argv) => {
    const filePath = nativePathFromArgs(argv);
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); }
    dispatchNativeFile(filePath);
  });
  app.on('open-file', (event, filePath) => { event.preventDefault(); pendingNativePath = filePath; if (mainWindow) { dispatchNativeFile(filePath); pendingNativePath = null; } });
  app.whenReady().then(() => {
    configureOfflineSession();
    installApplicationMenu();
    configureNativeSpellChecker();
    registerWindowsShellNew().catch(() => {});
    registerLinuxFileAssociations().catch(() => {});
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
