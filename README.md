# Peyv 0.10.4: source

Peyv is a document editor centred on Kurmanji Kurdish. It checks spelling for
Kurmanji, English, German, Turkish, Persian and Arabic on the device, opens and
writes DOCX, PDF and XLSX, has a reader for books and a small spreadsheet
(Hejmar). It works without an internet connection and sends nothing on its own.

Peyv was developed by Merg, a developer of Hevpar, and is published by Hevpar (https://hevpar.github.io).

## License

Peyv is free software: you can redistribute it and/or modify it under the terms
of the GNU General Public License as published by the Free Software Foundation,
either version 3 of the License, or (at your option) any later version. See
`app/LICENSE`. Parts by others keep their own licenses, see
`app/THIRD_PARTY_NOTICES.md` and `app/licenses/`.

## Contents

- `app/`: the program as it is packaged. `app/electron/` is the desktop part
  (main process and preload), `app/dist/` the user interface. For version
  0.10.4 the user interface is maintained in the form found in `app/dist/`.
- `packaging/`: files and the script to build the Linux and Windows packages.
- `third-party-sources/`: sources of third-party parts whose license asks for it.
- `android/`: Peyv for Android, a writing app with the same Kurmanji spell checking
  (Kotlin, Jetpack Compose, Hunspell). See `android/README.md`.

## Building

You need a Linux system with `unzip`, `zip`, `dpkg-deb`, `fakeroot`,
`mksquashfs` and `python3`, plus these downloads in one folder:

- `electron-v45.7.0-linux-x64.zip`, `electron-v45.7.0-win32-x64.zip` and
  `SHASUMS256.txt` from https://github.com/electron/electron/releases/tag/v45.7.0
- `runtime-x86_64` from https://github.com/AppImage/type2-runtime/releases/tag/20251108

Then run:

    packaging/build.sh <download folder> <output folder>

The script checks the Electron archives against `SHASUMS256.txt` and builds
`peyv_0.10.4-1_amd64.deb`, `Peyv-0.10.4-x86_64.AppImage` and
`Peyv-0.10.4-windows-x64.zip`.

Optional: set `RCEDIT` to a command that runs rcedit 2.0.0
(https://github.com/electron/rcedit, for example through Wine). Then `Peyv.exe`
gets the Peyv icon and version details instead of those of Electron.

`packaging/set-fuses.py` turns off three Electron fuses in both programs:
RunAsNode, EnableNodeOptionsEnvironmentVariable and EnableNodeCliInspectArguments.

## Privacy

The program blocks every network request of its window and has no online
functions. The online Kurmanji check of the original program is not included,
so Peyv stores no API key and sends no text. A link leaves Peyv only after you
click it and confirm the full address; links a page script opens on its own are
dropped.

The window can only load files of the program itself. Your documents and books
reach it only through the open and save dialogs. Peyv asks for no permission
except the clipboard (copy and paste); camera, microphone, location,
notifications, devices and all others are refused.
