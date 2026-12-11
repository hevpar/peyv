function isTrustedHejmarSource(source, isPackaged, expectedSource = '') {
  const value = String(source || '');
  if (expectedSource) return value === String(expectedSource);
  if (isPackaged) return value.startsWith('file://');
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//u.test(value);
}

function assertTrustedHejmarSender(event, isPackaged, expectedSource = '') {
  const source = String(event?.senderFrame?.url || event?.sender?.getURL?.() || '');
  if (!isTrustedHejmarSource(source, isPackaged, expectedSource)) throw new Error('Yetkisiz HEJMAR kayıt isteği.');
  return source;
}

module.exports = { assertTrustedHejmarSender, isTrustedHejmarSource };
