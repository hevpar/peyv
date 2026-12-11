const activeLocale = () => {
  const code = localStorage.getItem('dokuman.locale') || document.documentElement.lang || '';
  return code.toLowerCase().split('-')[0];
};
const isKurmanci = () => activeLocale() === 'ku';
const isEnglish = () => activeLocale() === 'en';
const isGerman = () => activeLocale() === 'de';
const isArabic = () => activeLocale() === 'ar';
const isPersian = () => activeLocale() === 'fa';

const exact = new Map([
  ['Çevir', 'Wergerîne'],
  ['Önce metni seçin', 'Pêşî nivîsê hilbijêre'],
  ['PEYV Çeviri', 'Wergera PEYV'],
  ['Çevrimdışı motor hazır', 'Motora bêînternet amade ye'],
  ['Çeviri motoru bekleniyor', 'Li benda motora wergerê ye'],
  ['Kaynak metin', 'Nivîsa çavkaniyê'],
  ['Çeviri', 'Werger'],
  ['Çevriliyor…', 'Tê wergerandin…'],
  ['Çeviri hazır', 'Werger amade ye'],
  ['Kopyala', 'Ji ber bigire'],
  ['Seçili alana uygula', 'Li cihê hilbijartî bi kar bîne'],
  ['Nesne silindi', 'Tişt hat jêbirin'],
  ['E-posta', 'E-name'],
  ['Navnîşana e-postaya wergir', 'Navnîşana e-nameya wergir'],
  ['Telegram Bot Token', 'Tokena Bota Telegramê'],
  ['Telegram Chat ID', 'Nasnameya Axaftina Telegramê']
]);

const exactArabic = new Map([
  ['Çevir', 'ترجم'],
  ['Önce metni seçin', 'حدد النص أولاً'],
  ['PEYV Çeviri', 'ترجمة PEYV'],
  ['Çevrimdışı motor hazır', 'محرك الترجمة دون اتصال جاهز'],
  ['Çeviri motoru bekleniyor', 'في انتظار محرك الترجمة'],
  ['Kaynak metin', 'النص المصدر'],
  ['Çeviri', 'الترجمة'],
  ['Çevriliyor…', 'جارٍ الترجمة…'],
  ['Çeviri hazır', 'الترجمة جاهزة'],
  ['Kopyala', 'نسخ'],
  ['Seçili alana uygula', 'تطبيق على الجزء المحدد'],
  ['Nesne silindi', 'تم حذف العنصر'],
  ['E-posta', 'البريد الإلكتروني'],
  ['Navnîşana e-postaya wergir', 'عنوان البريد الإلكتروني للمستلم'],
  ['Telegram Bot Token', 'رمز روبوت Telegram'],
  ['Telegram Chat ID', 'معرّف محادثة Telegram']
]);

const exactPersian = new Map([
  ['Çevir', 'ترجمه'],
  ['Önce metni seçin', 'ابتدا متن را انتخاب کنید'],
  ['PEYV Çeviri', 'ترجمهٔ PEYV'],
  ['Çevrimdışı motor hazır', 'موتور آفلاین آماده است'],
  ['Çeviri motoru bekleniyor', 'در انتظار موتور ترجمه'],
  ['Kaynak metin', 'متن مبدأ'],
  ['Çeviri', 'ترجمه'],
  ['Çevriliyor…', 'در حال ترجمه…'],
  ['Çeviri hazır', 'ترجمه آماده است'],
  ['Kopyala', 'کپی'],
  ['Seçili alana uygula', 'اعمال در بخش انتخاب‌شده'],
  ['Nesne silindi', 'مورد حذف شد'],
  ['E-posta', 'رایانامه'],
  ['Navnîşana e-postaya wergir', 'نشانی رایانامهٔ گیرنده'],
  ['Telegram Bot Token', 'توکن ربات Telegram'],
  ['Telegram Chat ID', 'شناسهٔ گفت‌وگوی Telegram']
]);

const exactEnglish = new Map([
  ['Çevir', 'Translate'], ['Önce metni seçin', 'Select text first'], ['PEYV Çeviri', 'PEYV Translation'],
  ['Çevrimdışı motor hazır', 'Offline engine ready'], ['Çeviri motoru bekleniyor', 'Waiting for translation engine'],
  ['Kaynak metin', 'Source text'], ['Çeviri', 'Translation'], ['Çevriliyor…', 'Translating…'],
  ['Çeviri hazır', 'Translation ready'], ['Kopyala', 'Copy'], ['Seçili alana uygula', 'Apply to selection'],
  ['Nesne silindi', 'Object deleted'], ['E-posta', 'Email'], ['Navnîşana e-postaya wergir', 'Recipient email address'],
  ['Telegram Bot Token', 'Telegram Bot Token'], ['Telegram Chat ID', 'Telegram Chat ID'], ['nesne seçili', 'objects selected'],
  ['Açı', 'Angle'], ['Saydamlık', 'Opacity'], ['Dolgu', 'Fill'], ['Çizgi', 'Line'], ['Tipografi', 'Typography'],
  ['Yazı tipi', 'Font'], ['Boyut', 'Size'], ['Kalınlık', 'Weight'], ['Normal', 'Normal'], ['Yarı kalın', 'Semibold'],
  ['Kalın', 'Bold'], ['Hizalama', 'Alignment'], ['Sol', 'Left'], ['Orta', 'Center'], ['Sağ', 'Right'],
  ['İki yana', 'Justify'], ['Fotoğraf', 'Photo'], ['Yerleşim', 'Fit'], ['Çerçeveyi doldur', 'Fill frame'],
  ['Görüntüyü sığdır', 'Fit image'], ['Esnet', 'Stretch'], ['Kadraj yatay', 'Horizontal crop'],
  ['Kadraj dikey', 'Vertical crop'], ['Parlaklık', 'Brightness'], ['Kontrast', 'Contrast'], ['Doygunluk', 'Saturation'],
  ['Yatay çevir', 'Flip horizontally'], ['Dikey çevir', 'Flip vertically'], ['Tablo', 'Table'], ['Satır', 'Row'],
  ['Sütun', 'Column'], ['Sağa birleştir', 'Merge right'], ['Alta birleştir', 'Merge down'], ['Hücreyi böl', 'Split cell'],
  ['Hizalama ve grup', 'Alignment and grouping'], ['Grupla', 'Group'], ['Ayır', 'Ungroup']
]);

const exactGerman = new Map([
  ['Çevir', 'Übersetzen'],
  ['Önce metni seçin', 'Wählen Sie zuerst Text aus'],
  ['PEYV Çeviri', 'PEYV Übersetzung'],
  ['Çevrimdışı motor hazır', 'Offline-Engine bereit'],
  ['Çeviri motoru bekleniyor', 'Warten auf Übersetzungs-Engine'],
  ['Kaynak metin', 'Ausgangstext'],
  ['Çeviri', 'Übersetzung'],
  ['Çevriliyor…', 'Wird übersetzt…'],
  ['Çeviri hazır', 'Übersetzung bereit'],
  ['Kopyala', 'Kopieren'],
  ['Seçili alana uygula', 'Auf Auswahl anwenden'],
  ['Nesne silindi', 'Objekt gelöscht'],
  ['E-posta', 'E-Mail'],
  ['Navnîşana e-postaya wergir', 'E-Mail-Adresse des Empfängers'],
  ['Telegram Bot Token', 'Telegram-Bot-Token'],
  ['Telegram Chat ID', 'Telegram-Chat-ID'],
  ['nesne seçili', 'Objekte ausgewählt'],
  ['Açı', 'Winkel'],
  ['Saydamlık', 'Deckkraft'],
  ['Dolgu', 'Füllung'],
  ['Çizgi', 'Linie'],
  ['Tipografi', 'Typografie'],
  ['Yazı tipi', 'Schriftart'],
  ['Boyut', 'Größe'],
  ['Kalınlık', 'Schriftschnitt'],
  ['Normal', 'Normal'],
  ['Yarı kalın', 'Halbfett'],
  ['Kalın', 'Fett'],
  ['Hizalama', 'Ausrichtung'],
  ['Sol', 'Links'],
  ['Orta', 'Zentriert'],
  ['Sağ', 'Rechts'],
  ['İki yana', 'Blocksatz'],
  ['Fotoğraf', 'Foto'],
  ['Yerleşim', 'Anpassung'],
  ['Çerçeveyi doldur', 'Rahmen ausfüllen'],
  ['Görüntüyü sığdır', 'Bild einpassen'],
  ['Esnet', 'Strecken'],
  ['Kadraj yatay', 'Horizontaler Bildausschnitt'],
  ['Kadraj dikey', 'Vertikaler Bildausschnitt'],
  ['Parlaklık', 'Helligkeit'],
  ['Kontrast', 'Kontrast'],
  ['Doygunluk', 'Sättigung'],
  ['Yatay çevir', 'Horizontal spiegeln'],
  ['Dikey çevir', 'Vertikal spiegeln'],
  ['Tablo', 'Tabelle'],
  ['Satır', 'Zeile'],
  ['Sütun', 'Spalte'],
  ['Sağa birleştir', 'Nach rechts verbinden'],
  ['Alta birleştir', 'Nach unten verbinden'],
  ['Hücreyi böl', 'Zelle teilen'],
  ['Hizalama ve grup', 'Ausrichtung und Gruppe'],
  ['Grupla', 'Gruppieren'],
  ['Ayır', 'Gruppierung aufheben']
]);

const monthNames = new Map([
  ['Oca', 'rbn'], ['Şub', 'sbt'], ['Mar', 'adr'], ['Nis', 'nsn'], ['May', 'gln'], ['Haz', 'hzr'],
  ['Tem', 'trm'], ['Ağu', 'tbx'], ['Eyl', 'îln'], ['Eki', 'cot'], ['Kas', 'mjd'], ['Ara', 'brf']
]);

function translated(value) {
  const clean = String(value || '').trim();
  const dictionary = isEnglish() ? exactEnglish : isGerman() ? exactGerman : isArabic() ? exactArabic : isPersian() ? exactPersian : exact;
  if (dictionary.has(clean)) return dictionary.get(clean);
  const warning = clean.match(/^(\d+) kalite uyarısı$/);
  if (warning) return isEnglish() ? `${warning[1]} quality warning` : isGerman() ? `${warning[1]} Qualitätswarnung` : isArabic() ? `${warning[1]} تحذير جودة` : isPersian() ? `${warning[1]} هشدار کیفیت` : `${warning[1]} hişyariya kalîteyê`;
  if (clean.startsWith('Çeviri başarısız:')) {
    return isEnglish()
      ? `Translation failed:${clean.slice('Çeviri başarısız:'.length)}`
      : isGerman()
      ? `Übersetzung fehlgeschlagen:${clean.slice('Çeviri başarısız:'.length)}`
      : isArabic()
      ? `فشلت الترجمة:${clean.slice('Çeviri başarısız:'.length)}`
      : isPersian()
        ? `ترجمه ناموفق بود:${clean.slice('Çeviri başarısız:'.length)}`
        : `Werger bi ser neket:${clean.slice('Çeviri başarısız:'.length)}`;
  }
  return null;
}

function localizeTranslator(root = document) {
  if (!isKurmanci() && !isEnglish() && !isGerman() && !isArabic() && !isPersian()) return;
  const hosts = [];
  if (root instanceof Element && root.matches('.universal-translation-menu,.universal-translator')) hosts.push(root);
  if (root.querySelectorAll) hosts.push(...root.querySelectorAll('.universal-translation-menu,.universal-translator'));
  for (const host of hosts) {
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const replacement = translated(node.nodeValue);
      if (replacement && node.nodeValue.trim() !== replacement) node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), replacement);
    }
    if (host.getAttribute('aria-label') === 'PEYV çeviri') host.setAttribute('aria-label', isEnglish() ? 'PEYV Translation' : isGerman() ? 'PEYV Übersetzung' : isArabic() ? 'ترجمة PEYV' : isPersian() ? 'ترجمهٔ PEYV' : 'Wergera PEYV');
    for (const element of host.querySelectorAll('[aria-label],[title]')) {
      if (element.getAttribute('aria-label') === 'Kapat') element.setAttribute('aria-label', isEnglish() ? 'Close' : isGerman() ? 'Schließen' : isArabic() ? 'إغلاق' : isPersian() ? 'بستن' : 'Bigire');
      if (element.getAttribute('title') === 'Dilleri değiştir') element.setAttribute('title', isEnglish() ? 'Swap languages' : isGerman() ? 'Sprachen tauschen' : isArabic() ? 'تبديل اللغات' : isPersian() ? 'جابه‌جایی زبان‌ها' : 'Zimanan biguherîne');
    }
  }
}

function localizeShell() {
  if (!isKurmanci() && !isEnglish() && !isGerman() && !isArabic() && !isPersian()) return;
  if (isEnglish()) {
    for (const button of document.querySelectorAll('.font-size-toggle')) {
      if (button.getAttribute('aria-label')?.endsWith(' seçenekleri')) button.setAttribute('aria-label', 'Font size options');
    }
    for (const host of document.querySelectorAll('.sicil-tools,.sicil-inspector,.sicil-status')) {
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const clean = node.nodeValue.trim();
        let replacement = exactEnglish.get(clean);
        const selection = clean.match(/^(\d+) nesne seçili$/);
        if (!replacement && selection) replacement = `${selection[1]} objects selected`;
        if (replacement && replacement !== clean) node.nodeValue = node.nodeValue.replace(clean, replacement);
      }
      for (const element of host.querySelectorAll('[aria-label]')) {
        if (element.getAttribute('aria-label') === 'Boyutlandır') element.setAttribute('aria-label', 'Resize');
      }
    }
  }
  if (isGerman()) {
    for (const button of document.querySelectorAll('.font-size-toggle')) {
      if (button.getAttribute('aria-label')?.endsWith(' seçenekleri')) button.setAttribute('aria-label', 'Schriftgrößenoptionen');
    }
    for (const host of document.querySelectorAll('.sicil-tools,.sicil-inspector,.sicil-status')) {
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const clean = node.nodeValue.trim();
        let replacement = exactGerman.get(clean);
        if (!replacement) {
          const selection = clean.match(/^(\d+) nesne seçili$/);
          if (selection) replacement = `${selection[1]} Objekte ausgewählt`;
        }
        if (replacement && replacement !== clean) node.nodeValue = node.nodeValue.replace(clean, replacement);
      }
      for (const element of host.querySelectorAll('[aria-label]')) {
        if (element.getAttribute('aria-label') === 'Boyutlandır') element.setAttribute('aria-label', 'Größe ändern');
      }
    }
  }
  if (isArabic()) {
    for (const button of document.querySelectorAll('.font-size-toggle')) {
      if (button.getAttribute('aria-label')?.endsWith(' seçenekleri')) button.setAttribute('aria-label', 'خيارات حجم الخط');
    }
  }
  if (isPersian()) {
    for (const button of document.querySelectorAll('.font-size-toggle')) {
      if (button.getAttribute('aria-label')?.endsWith(' seçenekleri')) button.setAttribute('aria-label', 'گزینه‌های اندازهٔ قلم');
    }
  }
  if (isKurmanci()) {
    for (const button of document.querySelectorAll('.font-size-toggle')) {
      if (button.getAttribute('aria-label')?.endsWith(' seçenekleri')) button.setAttribute('aria-label', 'Vebijêrkên mezinahiya nivîsê');
    }
    for (const label of document.querySelectorAll('.templates .side-label')) {
      if (label.textContent.trim().toLocaleLowerCase('tr') === 'şablon') label.textContent = 'Qalib';
    }
    for (const button of document.querySelectorAll('.templates button')) {
      for (const node of button.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim() === 'Şablona sicilê') node.nodeValue = node.nodeValue.replace('Şablona sicilê', 'Qalibê sicilê');
      }
    }
    for (const date of document.querySelectorAll('.document-item .doc-meta small')) {
      const next = date.textContent.replace(/\b(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\b/g, month => monthNames.get(month) || month);
      if (next !== date.textContent) date.textContent = next;
    }
  }
  for (const host of document.querySelectorAll('.feedback-dialog,.toast')) {
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const replacement = translated(node.nodeValue);
      if (replacement && node.nodeValue.trim() !== replacement) node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), replacement);
    }
  }
  for (const input of document.querySelectorAll('.feedback-dialog input[placeholder="ornek@eposta.com"]')) {
    input.placeholder = isEnglish() ? 'example@email.com' : isGerman() ? 'beispiel@email.de' : isArabic() ? 'example@email.com' : isPersian() ? 'example@email.com' : 'mînak@e-name.com';
  }
}

function localizeKurmanciUi(root = document) {
  localizeTranslator(root);
  localizeShell();
}

let queued = false;
function schedule(root = document) {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    localizeKurmanciUi(root);
  });
}

new MutationObserver(() => {
  if (!isKurmanci() && !isEnglish() && !isGerman() && !isArabic() && !isPersian()) return;
  schedule(document);
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

window.addEventListener('storage', () => schedule(document));
schedule(document);
