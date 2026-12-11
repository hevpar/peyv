# Peyv for Android: third-party notices

Peyv is free software under the GNU General Public License, version 3 or (at
your option) any later version. See `LICENSE`. Peyv was developed by Merg, a
developer of Hevpar, and is published by Hevpar.

The app contains the following works by others. Their licenses stay in force
for those parts. No endorsement by the original authors is implied.

## Spell checking

| Part | Source | License |
|---|---|---|
| Hunspell 1.7.2 | https://github.com/hunspell/hunspell, sources in `app/src/main/cpp/hunspell/` | MPL-1.1 OR GPL-2.0-or-later OR LGPL-2.1-or-later; used under LGPL-2.1, see `app/src/main/cpp/hunspell/COPYING.LESSER` |
| Kurmanji dictionary | KurdishHunspell 0.1.1, Copyright 2020-2025 Sina Ahmadi, https://github.com/sinaahmadi/KurdishHunspell | CC BY-SA 4.0, `licenses/KurdishHunspell-CC-BY-SA-4.0.txt` |
| English dictionary | dictionary-en 4.0.0 (SCOWL/Hunspell en_US), https://github.com/wooorm/dictionaries | MIT AND BSD, `licenses/dictionary-en.txt` |
| German dictionary | dictionary-de 3.0.0, derived from igerman98 20161207, Copyright 1998-2016 Björn Jacke | GPL-3.0 (chosen from GPL-2.0 OR GPL-3.0), `licenses/dictionary-de.txt`; source in `../third-party-sources/` |

The files in `app/src/main/assets/dict/` are the same dictionary files that
Peyv 0.10.4 for the desktop embeds in `app/dist/assets/spellWorker-*.js`,
written out unchanged. `ku-typos.tsv`, `ku-extra.txt` and `ku-corpus.txt` are
the Kurmanji typo list, extra words and word list of Peyv 0.10.4 (GPL-3.0-or-later).

## Libraries

AndroidX (Activity, Core, Lifecycle, Compose UI, Foundation, Material 3,
Material Icons) and the Kotlin standard library and coroutines, by The Android
Open Source Project and JetBrains, under the Apache License 2.0,
`licenses/Apache-2.0.txt`. They are fetched from Google Maven and Maven Central
at build time.
