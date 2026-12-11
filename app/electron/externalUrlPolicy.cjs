function isAllowedExternalUrl(value) {
  try { return new Set(['https:', 'http:', 'mailto:']).has(new URL(String(value)).protocol); }
  catch { return false; }
}

module.exports = { isAllowedExternalUrl };
