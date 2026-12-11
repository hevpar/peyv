const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { platform: process.platform, isDesktop: true });
// Hevpar build: the online language check of the original program is not part of this offline build.

// The main process asks for this before it hands a link to the system browser.
// Only real input counts: page scripts cannot create trusted events and cannot
// reach this isolated world.
let lastUserInput = -Infinity;
const markUserInput = event => { if (event.isTrusted) lastUserInput = performance.now(); };
for (const type of ['pointerdown', 'click', 'keydown']) window.addEventListener(type, markUserInput, true);
globalThis.peyvMsSinceUserInput = () => performance.now() - lastUserInput;
contextBridge.exposeInMainWorld('dokumanExport', {
  pdf: request => ipcRenderer.invoke('dokuman-export:pdf', request),
  docx: request => ipcRenderer.invoke('dokuman-export:docx', request)
});
contextBridge.exposeInMainWorld('peyvSession', {
  setDirty: dirty => ipcRenderer.invoke('peyv-session:set-dirty', dirty),
  updateRecovery: snapshot => ipcRenderer.invoke('peyv-recovery:update', snapshot),
  peekRecovery: () => ipcRenderer.invoke('peyv-recovery:peek'),
  consumeRecovery: () => ipcRenderer.invoke('peyv-recovery:consume'),
  clearRecovery: () => ipcRenderer.invoke('peyv-recovery:clear'),
  saveResult: saved => ipcRenderer.invoke('peyv-session:save-result', saved),
  discardAndClose: () => ipcRenderer.invoke('peyv-session:discard-and-close'),
  onSaveBeforeClose: callback => {
    const listener = () => callback();
    ipcRenderer.on('peyv-session:save-before-close', listener);
    return () => ipcRenderer.removeListener('peyv-session:save-before-close', listener);
  },
  onFlushAndClose: callback => {
    const listener = () => callback();
    ipcRenderer.on('peyv-session:flush-and-close', listener);
    return () => ipcRenderer.removeListener('peyv-session:flush-and-close', listener);
  }
});
contextBridge.exposeInMainWorld('peyvLibrary', {
  importBooks: () => ipcRenderer.invoke('peyv-reader:import'),
  readAsset: request => ipcRenderer.invoke('peyv-reader:read-asset', request)
});
contextBridge.exposeInMainWorld('peyvHejmar', {
  load: () => ipcRenderer.invoke('peyv-hejmar:load'),
  save: workbook => ipcRenderer.invoke('peyv-hejmar:save', workbook)
});
contextBridge.exposeInMainWorld('peyvHejmarFiles', {
  saveXlsx: request => ipcRenderer.invoke('peyv-hejmar-file:save-xlsx', request),
  clearPath: () => ipcRenderer.invoke('peyv-hejmar-file:clear-path')
});
contextBridge.exposeInMainWorld('peyvDocuments', {
  save: request => ipcRenderer.invoke('peyv-document:save', request),
  clearPath: () => ipcRenderer.invoke('peyv-document:clear-path')
});
contextBridge.exposeInMainWorld('peyvFiles', {
  consume: () => ipcRenderer.invoke('peyv-file:consume'),
  onOpen: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('peyv-file:open', listener);
    return () => ipcRenderer.removeListener('peyv-file:open', listener);
  }
});
