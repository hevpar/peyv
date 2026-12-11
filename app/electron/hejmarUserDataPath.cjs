const path = require('path');
const fs = require('fs');

function isSafeDirectory(candidate, fileSystem = fs) {
  try {
    const stat = fileSystem.lstatSync(candidate);
    if (!stat.isDirectory() || stat.isSymbolicLink()) return false;
    if (process.platform === 'win32') return true;
    return path.resolve(fileSystem.realpathSync(candidate)) === path.resolve(candidate);
  } catch (error) {
    if (error?.code === 'ENOENT') return true;
    return false;
  }
}

function entryExists(candidate, fileSystem = fs) {
  try { fileSystem.lstatSync(candidate); return true; }
  catch (error) { if (error?.code === 'ENOENT') return false; throw error; }
}

function chooseUserDataPath({ appData, current, legacy, hasExplicitUserData, fileSystem = fs }) {
  if (hasExplicitUserData) return current;
  const canonical = path.join(appData, 'PEYV-UserData');
  if (isSafeDirectory(canonical, fileSystem)) return canonical;
  return current;
}

module.exports = { chooseUserDataPath, entryExists, isSafeDirectory };
