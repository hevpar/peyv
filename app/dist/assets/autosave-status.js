const translations = {
  ku: { auto: 'Tomarkirina xweber', saving: 'Tê tomarkirin…', saved: 'Hat tomar kirin', failed: 'Tomarkirin bi ser neket' },
  tr: { auto: 'Otomatik kayıt', saving: 'Kaydediliyor…', saved: 'Kaydedildi', failed: 'Kayıt başarısız' },
  en: { auto: 'Auto-save', saving: 'Saving…', saved: 'Saved', failed: 'Save failed' },
  de: { auto: 'Automatisches Speichern', saving: 'Wird gespeichert…', saved: 'Gespeichert', failed: 'Speichern fehlgeschlagen' },
  ar: { auto: 'الحفظ التلقائي', saving: 'جارٍ الحفظ…', saved: 'تم الحفظ', failed: 'فشل الحفظ' },
  fa: { auto: 'ذخیرهٔ خودکار', saving: 'در حال ذخیره…', saved: 'ذخیره شد', failed: 'ذخیره ناموفق بود' }
};
const locale = () => {
  const value = (localStorage.getItem('dokuman.locale') || document.documentElement.lang || 'tr').toLowerCase().split('-')[0];
  return translations[value] ? value : 'tr';
};
let state = 'auto';
let lastHost = null;
let settleTimer = null;
function host() {
  return document.querySelector('.topbar .top-actions, .sicil-head .sicil-head-actions, .reader-head, .hejmar-topbar');
}
function render(next) {
  const target = host();
  const existing = document.querySelector('.peyv-global-save-status');
  if (!target) { existing?.remove(); return; }
  if (next) state = next;
  else if (target !== lastHost) state = 'auto';
  lastHost = target;
  const badge = existing || document.createElement('span');
  const className = `peyv-global-save-status is-${state}`;
  const text = translations[locale()][state] || translations[locale()].saved;
  if (badge.className !== className) badge.className = className;
  badge.setAttribute('role', 'status');
  badge.setAttribute('aria-live', 'polite');
  if (badge.textContent !== text) badge.textContent = text;
  if (!existing || !target.contains(existing)) {
    if (target.matches('.hejmar-topbar')) {
      const close = target.querySelector('.hejmar-close');
      close ? target.insertBefore(badge, close) : target.append(badge);
    } else target.prepend(badge);
  }
}
function activity(event) {
  if (event.target?.closest?.('.peyv-privacy-modal, .universal-translator, .universal-translation-menu')) return;
  const active = document.querySelector('.page[contenteditable="true"], .sicil-designer, .book-studio, .reader-center, .hejmar-shell');
  if (!active) return;
  render('saving');
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => render('saved'), 950);
}
window.addEventListener('peyv:autosave-status', event => render(event.detail?.state || 'saved'));
document.addEventListener('input', activity, true);
document.addEventListener('change', activity, true);
document.addEventListener('click', event => {
  if (event.target.closest('button') && document.querySelector('.page[contenteditable="true"], .sicil-designer, .book-studio, .reader-center, .hejmar-shell')) activity(event);
}, true);
new MutationObserver(() => render()).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang'] });
render();
