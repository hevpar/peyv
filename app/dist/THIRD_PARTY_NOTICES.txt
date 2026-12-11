# Peyv: third-party notices

Peyv is free software under the GNU General Public License, version 3 or (at
your option) any later version. See `LICENSE`. Peyv was developed by Merg and
is published by Hevpar.

Peyv contains the following works by others. Their licenses stay in force for
those parts. Full license texts are in the folder `licenses/`. No endorsement by
the original authors is implied.

## Spell checking dictionaries

All dictionaries are embedded unchanged in `dist/assets/spellWorker-*.js`.
Document text is checked on the device and never sent to an online service.

| Language | Source | License |
|---|---|---|
| Kurmanji Kurdish | KurdishHunspell 0.1.1, Copyright 2020-2025 Sina Ahmadi, https://github.com/sinaahmadi/KurdishHunspell | CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ |
| English | dictionary-en 4.0.0 (SCOWL/Hunspell en_US), https://github.com/wooorm/dictionaries | MIT AND BSD, `licenses/dictionary-en.txt` |
| German | dictionary-de 3.0.0, derived from igerman98 20161207, Copyright 1998-2016 Björn Jacke | GPL-3.0 (chosen from GPL-2.0 OR GPL-3.0), `LICENSE` and `licenses/dictionary-de.txt` |
| Turkish | dictionary-tr 2.0.0, Copyright 2014 Harun Reşit Zafer | MIT, `licenses/dictionary-tr.txt` |
| Persian | dictionary-fa 2.0.0 (Lilak), Copyright 2015 Mostafa Sedaghat Joo | Apache-2.0, `licenses/Apache-2.0.txt` |
| Arabic | ar-ooe-2 as collected by elastic/hunspell, https://github.com/elastic/hunspell/tree/master/dicts/ar-ooe-2 | tri-licensed GPL-2.0 / LGPL-2.1 / MPL-1.1; used under LGPL-2.1, `licenses/LGPL-2.1.txt` |

The source of the German dictionary (igerman98 20161207 and the npm package
dictionary-de 3.0.0) is included in the Peyv source archive in
`third-party-sources/`.

## Libraries in the user interface

| Library | Version | License |
|---|---|---|
| React, React DOM, scheduler | 19.3.1, 0.28.0 | MIT |
| lucide-react | 1.77.0 | ISC |
| docx | 9.16.0 | MIT |
| JSZip | 3.10.2 | MIT (chosen from MIT OR GPL-3.0-or-later) |
| pako | 1.0.11 | MIT AND Zlib |
| mammoth | 1.13.0 | BSD-2-Clause |
| lop, option, dingbat-to-unicode | 0.4.2, 0.2.4, 1.0.2 | BSD-2-Clause |
| duck | 0.1.12 | BSD-2-Clause |
| bluebird | 3.7.2 | MIT |
| underscore | 1.13.8 | MIT |
| xmlbuilder | 10.1.1 | MIT |
| @xmldom/xmldom | 0.8.15 | MIT |
| base64-js | 1.5.1 | MIT |
| readable-stream, string_decoder, safe-buffer, process-nextick-args, isarray, core-util-is, util-deprecate | 2.3.8 and others | MIT |
| inherits | 2.0.4 | ISC |
| lie, immediate, setimmediate | 3.3.0, 3.0.6, 1.0.5 | MIT |
| fflate | 0.8.3 | MIT |
| nanoid | 6.0.2 | MIT |
| PDF.js (pdfjs-dist) | 5.4.624 | Apache-2.0 |
| SheetJS Community Edition (xlsx) | 0.20.3 | Apache-2.0 |
| xlsx-js-style (contains SheetJS 0.18.5) | 1.2.0 | Apache-2.0 |
| JsBarcode | 3.12.3 | MIT |
| nspell | 2.1.5 | MIT |
| is-buffer | 2.0.5 | MIT |

## Font

- DM Sans, Copyright 2014 The DM Sans Project Authors, https://github.com/googlefonts/dm-fonts.
  SIL Open Font License 1.1, `licenses/DMSans-OFL.txt`. Shipped as
  `dist/assets/fonts/DMSans-Variable.ttf` so that no font is loaded from the internet.

## Runtime

- Electron 45.7.0, Copyright Electron contributors and GitHub Inc., MIT License.
  Official build from https://github.com/electron/electron/releases/tag/v45.7.0,
  checked against the published SHA256SUMS. Source: https://github.com/electron/electron/tree/v45.7.0
- Chromium and its components: see `LICENSES.chromium.html` next to the program.
- The Linux AppImage starts with the AppImage type 2 runtime (release 20251108),
  https://github.com/AppImage/type2-runtime, MIT License.

## No online functions

This build of Peyv has no function that uses the internet. The online Kurmanji
check of the original program is not included: Peyv stores no API key and sends
no text anywhere.
