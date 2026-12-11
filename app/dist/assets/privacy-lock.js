const CONFIG_KEY = 'peyv.module-locks.v1';
const ITERATIONS = 310000;
const messages = {
  tr: {
    readerTitle: 'Kitap Okuma ve Araştırma', writerTitle: 'Kitap Yazma Stüdyosu', close: 'Kapat',
    protected: 'Bu bölüm gizlilik parolasıyla korunuyor.', password: 'Parola', unlock: 'Kilidi aç',
    sessionNote: 'Parola uygulama kapatıldığında unutulur ve bir sonraki açılışta yeniden istenir.',
    tooMany: wait => `Çok fazla hatalı deneme. ${wait} saniye sonra yeniden deneyin.`, wrong: 'Parola yanlış.',
    enabled: 'Kilit etkin', disabled: 'Kilit kapalı', current: 'Mevcut parola', next: 'Yeni parola',
    confirm: 'Yeni parola tekrar', minimum: 'En az 8 karakter', privacyTitle: 'Bölüm Gizliliği',
    intro: 'İki bölümü birbirinden bağımsız kilitleyebilirsiniz. İsterseniz yalnızca birini de kilitleyebilirsiniz.',
    warning: 'Parola unutulursa otomatik kurtarma yoktur. Parolanızı güvenli bir yerde saklayın.',
    save: 'Gizlilik ayarlarını kaydet', currentWrong: 'mevcut parola yanlış.',
    minimumError: 'parola en az 8 karakter olmalı.', mismatch: 'yeni parolalar eşleşmiyor.',
    saveFailed: 'Ayarlar kaydedilemedi.', privacy: 'Gizlilik', lockedCount: count => `${count} bölüm kilitli`,
    configure: 'Bölüm gizliliğini ayarla'
  },
  ku: {
    readerTitle: 'Pirtûkxane û Lêkolîn', writerTitle: 'Stûdyoya Nivîsandina Pirtûkan', close: 'Bigire',
    protected: 'Ev beş bi parolaya nepeniyê tê parastin.', password: 'Parola', unlock: 'Kilîtê veke',
    sessionNote: 'Dema sepan were girtin, parola tê jibîrkirin û di vekirina din de dîsa tê xwestin.',
    tooMany: wait => `Gelek ceribandinên şaş. Piştî ${wait} saniyeyan dîsa biceribîne.`, wrong: 'Parola şaş e.',
    enabled: 'Kilît çalak e', disabled: 'Kilît neçalak e', current: 'Parolaya heyî', next: 'Parolaya nû',
    confirm: 'Parolaya nû dîsa', minimum: 'Herî kêm 8 tîp', privacyTitle: 'Nepeniya Beşan',
    intro: 'Tu dikarî her du beşan ji hev cuda kilît bikî. Heke bixwazî, tu dikarî tenê yek ji wan jî kilît bikî.',
    warning: 'Heke parola were jibîrkirin, vegerandina xweber tune ye. Parolaya xwe li ciyek ewle biparêze.',
    save: 'Mîhengên nepeniyê tomar bike', currentWrong: 'parolaya heyî şaş e.',
    minimumError: 'divê parola herî kêm 8 tîp be.', mismatch: 'parolayên nû li hev nayên.',
    saveFailed: 'Mîheng nehatin tomarkirin.', privacy: 'Nepenî', lockedCount: count => `${count} beş kilîtkirî ne`,
    configure: 'Nepeniya beşan saz bike'
  },
  ar: {
    readerTitle: 'المكتبة والبحث', writerTitle: 'استوديو كتابة الكتب', close: 'إغلاق',
    protected: 'هذا القسم محمي بكلمة مرور للخصوصية.', password: 'كلمة المرور', unlock: 'فتح القفل',
    sessionNote: 'تُنسى كلمة المرور عند إغلاق التطبيق، وستُطلب مجدداً عند فتحه مرة أخرى.',
    tooMany: wait => `محاولات خاطئة كثيرة. أعد المحاولة بعد ${wait} ثانية.`, wrong: 'كلمة المرور غير صحيحة.',
    enabled: 'القفل مفعّل', disabled: 'القفل غير مفعّل', current: 'كلمة المرور الحالية', next: 'كلمة المرور الجديدة',
    confirm: 'تأكيد كلمة المرور الجديدة', minimum: '8 أحرف على الأقل', privacyTitle: 'خصوصية الأقسام',
    intro: 'يمكنك قفل القسمين بشكل مستقل. ويمكنك قفل قسم واحد فقط إذا أردت.',
    warning: 'لا توجد استعادة تلقائية إذا نسيت كلمة المرور. احتفظ بها في مكان آمن.',
    save: 'حفظ إعدادات الخصوصية', currentWrong: 'كلمة المرور الحالية غير صحيحة.',
    minimumError: 'يجب ألا تقل كلمة المرور عن 8 أحرف.', mismatch: 'كلمتا المرور الجديدتان غير متطابقتين.',
    saveFailed: 'تعذر حفظ الإعدادات.', privacy: 'الخصوصية',
    lockedCount: count => count === 1 ? 'قسم واحد مقفل' : 'قسمان مقفلان',
    configure: 'إعداد خصوصية الأقسام'
  },
  fa: {
    readerTitle: 'کتابخانه و پژوهش', writerTitle: 'استودیوی نگارش کتاب', close: 'بستن',
    protected: 'این بخش با گذرواژهٔ حریم خصوصی محافظت می‌شود.', password: 'گذرواژه', unlock: 'باز کردن قفل',
    sessionNote: 'با بسته شدن برنامه، گذرواژه فراموش می‌شود و در اجرای بعدی دوباره درخواست خواهد شد.',
    tooMany: wait => `تعداد تلاش‌های ناموفق زیاد است. ${wait} ثانیه دیگر دوباره تلاش کنید.`, wrong: 'گذرواژه نادرست است.',
    enabled: 'قفل فعال است', disabled: 'قفل غیرفعال است', current: 'گذرواژهٔ فعلی', next: 'گذرواژهٔ جدید',
    confirm: 'تکرار گذرواژهٔ جدید', minimum: 'حداقل ۸ نویسه', privacyTitle: 'حریم خصوصی بخش‌ها',
    intro: 'می‌توانید هر دو بخش را مستقل از یکدیگر قفل کنید. در صورت تمایل، می‌توانید فقط یکی از آن‌ها را قفل کنید.',
    warning: 'اگر گذرواژه را فراموش کنید، بازیابی خودکار وجود ندارد. آن را در مکانی امن نگه دارید.',
    save: 'ذخیرهٔ تنظیمات حریم خصوصی', currentWrong: 'گذرواژهٔ فعلی نادرست است.',
    minimumError: 'گذرواژه باید دست‌کم ۸ نویسه داشته باشد.', mismatch: 'گذرواژه‌های جدید یکسان نیستند.',
    saveFailed: 'تنظیمات ذخیره نشد.', privacy: 'حریم خصوصی',
    lockedCount: count => count === 1 ? 'یک بخش قفل است' : 'دو بخش قفل هستند',
    configure: 'تنظیم حریم خصوصی بخش‌ها'
  },
  en: {
    readerTitle: 'Library and Research', writerTitle: 'Book Writing Studio', close: 'Close',
    protected: 'This section is protected by a privacy password.', password: 'Password', unlock: 'Unlock',
    sessionNote: 'The password is forgotten when the application closes and will be requested again at the next launch.',
    tooMany: wait => `Too many incorrect attempts. Try again in ${wait} seconds.`, wrong: 'The password is incorrect.',
    enabled: 'Lock enabled', disabled: 'Lock disabled', current: 'Current password', next: 'New password',
    confirm: 'Repeat new password', minimum: 'At least 8 characters', privacyTitle: 'Section Privacy',
    intro: 'You can lock the two sections independently. You may also lock only one of them.',
    warning: 'There is no automatic recovery for a forgotten password. Keep it in a safe place.',
    save: 'Save privacy settings', currentWrong: 'the current password is incorrect.',
    minimumError: 'the password must contain at least 8 characters.', mismatch: 'the new passwords do not match.',
    saveFailed: 'The settings could not be saved.', privacy: 'Privacy',
    lockedCount: count => `${count} section${count === 1 ? '' : 's'} locked`, configure: 'Configure section privacy'
  },
  de: {
    readerTitle: 'Bibliothek und Recherche', writerTitle: 'Buchschreibstudio', close: 'Schließen',
    protected: 'Dieser Bereich ist durch ein Datenschutzpasswort geschützt.', password: 'Passwort', unlock: 'Entsperren',
    sessionNote: 'Das Passwort wird beim Schließen der Anwendung vergessen und beim nächsten Start erneut abgefragt.',
    tooMany: wait => `Zu viele Fehlversuche. Versuchen Sie es in ${wait} Sekunden erneut.`, wrong: 'Das Passwort ist falsch.',
    enabled: 'Sperre aktiv', disabled: 'Sperre inaktiv', current: 'Aktuelles Passwort', next: 'Neues Passwort',
    confirm: 'Neues Passwort wiederholen', minimum: 'Mindestens 8 Zeichen', privacyTitle: 'Bereichsdatenschutz',
    intro: 'Sie können beide Bereiche unabhängig voneinander sperren. Auf Wunsch kann auch nur ein Bereich geschützt werden.',
    warning: 'Für ein vergessenes Passwort gibt es keine automatische Wiederherstellung. Bewahren Sie es sicher auf.',
    save: 'Datenschutzeinstellungen speichern', currentWrong: 'das aktuelle Passwort ist falsch.',
    minimumError: 'das Passwort muss mindestens 8 Zeichen lang sein.', mismatch: 'die neuen Passwörter stimmen nicht überein.',
    saveFailed: 'Die Einstellungen konnten nicht gespeichert werden.', privacy: 'Datenschutz',
    lockedCount: count => `${count} Bereich${count === 1 ? '' : 'e'} gesperrt`, configure: 'Bereichsdatenschutz einrichten'
  }
};
function currentLocale() {
  const code = localStorage.getItem('dokuman.locale') || document.documentElement.lang || 'tr';
  const locale = code.toLowerCase().split('-')[0];
  return ['ku', 'tr', 'en', 'de', 'ar', 'fa'].includes(locale) ? locale : 'tr';
}
const copy = () => messages[currentLocale()];
const modules = {
  reader: {
    title: () => copy().readerTitle,
    matches: ['pirtûkxane û lêkolîn', 'kitaplık ve araştırma', 'bibliothek und recherche', 'library and research', 'المكتبة والبحث', 'کتابخانه و پژوهش']
  },
  writer: {
    title: () => copy().writerTitle,
    matches: ['stûdyoya pirtûkan', 'stûdyoya nivîsandina pirtûkan', 'kitap stüdyosu', 'kitap yazma stüdyosu', 'buchstudio', 'buchschreibstudio', 'book studio', 'استوديو الكتاب', 'استودیوی کتاب']
  }
};

const unlocked = new Set();
const attempts = new Map();
let bypassButton = null;

function readConfig() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') || {}; } catch { return {}; }
}
function writeConfig(value) { localStorage.setItem(CONFIG_KEY, JSON.stringify(value)); }
function bytesToBase64(bytes) { return btoa(String.fromCharCode(...bytes)); }
function base64ToBytes(value) { return Uint8Array.from(atob(value), char => char.charCodeAt(0)); }
async function passwordHash(password, salt, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256);
  return bytesToBase64(new Uint8Array(bits));
}
async function makeCredential(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { enabled: true, algorithm: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: bytesToBase64(salt), hash: await passwordHash(password, salt), updatedAt: new Date().toISOString() };
}
async function verifyPassword(password, credential) {
  if (!credential?.enabled || !credential.salt || !credential.hash) return false;
  const actual = await passwordHash(password, base64ToBytes(credential.salt), credential.iterations || ITERATIONS);
  if (actual.length !== credential.hash.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) difference |= actual.charCodeAt(index) ^ credential.hash.charCodeAt(index);
  return difference === 0;
}
function moduleFromButton(button) {
  const text = button?.textContent?.replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr') || '';
  return Object.keys(modules).find(key => modules[key].matches.some(label => text.includes(label))) || null;
}
function closeModal() { document.querySelector('.peyv-privacy-modal')?.remove(); }
function modalShell(title) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'peyv-privacy-modal';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${title}"><header><div><span class="peyv-lock-symbol">🔒</span><h2>${title}</h2></div><button type="button" class="peyv-modal-close" aria-label="${copy().close}">×</button></header><div class="peyv-modal-body"></div></section>`;
  overlay.querySelector('.peyv-modal-close').addEventListener('click', closeModal);
  overlay.addEventListener('mousedown', event => { if (event.target === overlay) closeModal(); });
  document.body.append(overlay);
  return overlay.querySelector('.peyv-modal-body');
}
function remainingLockout(key) {
  const state = attempts.get(key);
  return state?.blockedUntil && state.blockedUntil > Date.now() ? Math.ceil((state.blockedUntil - Date.now()) / 1000) : 0;
}
function recordFailure(key) {
  const previous = attempts.get(key) || { count: 0, blockedUntil: 0 };
  const count = previous.count + 1;
  attempts.set(key, count >= 5 ? { count: 0, blockedUntil: Date.now() + 30000 } : { count, blockedUntil: 0 });
}
function showUnlock(key, onSuccess) {
  const words = copy();
  const body = modalShell(modules[key].title());
  body.innerHTML = `<p>${words.protected}</p><label>${words.password}<input type="password" autocomplete="current-password" autofocus></label><p class="peyv-lock-error" role="alert"></p><button type="button" class="peyv-primary-lock">${words.unlock}</button><small>${words.sessionNote}</small>`;
  const input = body.querySelector('input');
  const error = body.querySelector('.peyv-lock-error');
  const submit = body.querySelector('.peyv-primary-lock');
  const run = async () => {
    const wait = remainingLockout(key);
    if (wait) { error.textContent = words.tooMany(wait); return; }
    submit.disabled = true;
    const valid = await verifyPassword(input.value, readConfig()[key]);
    input.value = '';
    submit.disabled = false;
    if (!valid) { recordFailure(key); error.textContent = words.wrong; input.focus(); return; }
    attempts.delete(key);
    unlocked.add(key);
    closeModal();
    onSuccess();
  };
  submit.addEventListener('click', run);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') run(); });
  setTimeout(() => input.focus(), 0);
}
function settingsCard(key, credential) {
  const words = copy();
  const article = document.createElement('article');
  article.className = 'peyv-lock-card';
  article.innerHTML = `<label class="peyv-lock-toggle"><input type="checkbox" ${credential?.enabled ? 'checked' : ''}><span><b>${modules[key].title()}</b><small>${credential?.enabled ? words.enabled : words.disabled}</small></span></label><div class="peyv-password-fields"><label class="current">${words.current}<input type="password" autocomplete="current-password"></label><label>${words.next}<input type="password" autocomplete="new-password" minlength="8" placeholder="${words.minimum}"></label><label>${words.confirm}<input type="password" autocomplete="new-password" minlength="8"></label></div>`;
  article.dataset.module = key;
  if (!credential?.enabled) article.querySelector('.current').style.display = 'none';
  return article;
}
function showSettings() {
  const words = copy();
  const config = readConfig();
  const body = modalShell(words.privacyTitle);
  const intro = document.createElement('p');
  intro.textContent = words.intro;
  const form = document.createElement('form');
  form.append(settingsCard('reader', config.reader), settingsCard('writer', config.writer));
  const warning = document.createElement('p');
  warning.className = 'peyv-lock-warning';
  warning.textContent = words.warning;
  const error = document.createElement('p');
  error.className = 'peyv-lock-error';
  error.setAttribute('role', 'alert');
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'peyv-primary-lock';
  save.textContent = words.save;
  form.append(warning, error, save);
  body.append(intro, form);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    error.textContent = '';
    save.disabled = true;
    try {
      const next = { ...config };
      for (const card of form.querySelectorAll('.peyv-lock-card')) {
        const key = card.dataset.module;
        const fields = card.querySelectorAll('input[type="password"]');
        const desired = card.querySelector('input[type="checkbox"]').checked;
        const currentPassword = fields[0].value;
        const newPassword = fields[1].value;
        const confirmation = fields[2].value;
        const old = config[key];
        if (old?.enabled && (!desired || newPassword)) {
          if (!await verifyPassword(currentPassword, old)) throw new Error(`${modules[key].title()}: ${words.currentWrong}`);
        }
        if (desired && (!old?.enabled || newPassword)) {
          if (newPassword.length < 8) throw new Error(`${modules[key].title()}: ${words.minimumError}`);
          if (newPassword !== confirmation) throw new Error(`${modules[key].title()}: ${words.mismatch}`);
          next[key] = await makeCredential(newPassword);
          unlocked.add(key);
        } else if (!desired) {
          next[key] = { enabled: false, updatedAt: new Date().toISOString() };
          unlocked.delete(key);
        }
      }
      writeConfig(next);
      closeModal();
      refreshPrivacyButton();
    } catch (failure) {
      error.textContent = failure.message || words.saveFailed;
    } finally { save.disabled = false; }
  });
}
function refreshPrivacyButton() {
  const button = document.querySelector('.peyv-privacy-button');
  if (!button) return;
  const words = copy();
  const count = Object.values(readConfig()).filter(item => item?.enabled).length;
  const content = count ? `🔒 ${words.privacy} (${count})` : `🔓 ${words.privacy}`;
  const title = count ? words.lockedCount(count) : words.configure;
  const signature = `${currentLocale()}:${count}`;
  if (button.dataset.peyvLocaleSignature === signature && button.textContent === content && button.title === title) return;
  button.dataset.peyvLocaleSignature = signature;
  button.textContent = content;
  button.title = title;
}
function installPrivacyButton() {
  const section = document.querySelector('.book-studio, .reader-center');
  const existing = document.querySelector('.peyv-privacy-button');
  if (!section) { existing?.remove(); return; }
  const header = section.querySelector('.book-head, .reader-head');
  if (!header) { existing?.remove(); return; }
  if (existing && header.contains(existing)) { refreshPrivacyButton(); return; }
  existing?.remove();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'peyv-privacy-button';
  button.addEventListener('click', showSettings);
  const pdfButton = [...header.querySelectorAll('button')].find(item => item.textContent?.trim() === 'PDF');
  if (pdfButton?.parentElement) pdfButton.before(button);
  else header.append(button);
  refreshPrivacyButton();
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button === bypassButton || button.closest('.peyv-privacy-modal')) {
    if (button === bypassButton) bypassButton = null;
    return;
  }
  const key = moduleFromButton(button);
  const credential = key && readConfig()[key];
  if (!key || !credential?.enabled || unlocked.has(key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  showUnlock(key, () => { bypassButton = button; button.click(); });
}, true);
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
new MutationObserver(installPrivacyButton).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang'] });
installPrivacyButton();
