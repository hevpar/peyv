# Peyv for Android

Peyv is a writing app with a spell checker centred on Kurmanji Kurdish. This
folder holds the Android app; the desktop program is in `../app`.

Peyv was developed by Merg, a developer of Hevpar, and is published by Hevpar
(https://hevpar.github.io).

## What it does

- Write text and see misspelled words underlined, with suggestions.
- Kurmanji, German and English. For Kurmanji it also finds the right word when
  you type without the letters ç, ê, î, ş and û, or with Turkish keyboard
  letters, the same way as Peyv for the desktop.
- Open and save plain text files, share text, and receive text shared from
  other apps.
- "Check with Peyv" in the text selection menu of every app: the corrected text
  goes back where it came from.
- A personal list of words for each language.
- Interface in Kurmanji, Turkish, English, German, Arabic and Persian, the same
  languages as Peyv for the desktop. Kurmanji is the default.
- The same welcome card as on the desktop when the app is opened from the
  launcher. It closes after a moment or on a tap.

## Privacy

The app has no internet permission and no other permission. It contains no
tracker, no analytics and no Google service. Your texts stay on the device.
Dictionaries are copied from the APK into the app's private storage on first
start. Cloud backup of the app's data is turned off.

## Building

You need JDK 17, the Android SDK (platform 35, build tools 35.0.0), the NDK
23.1.7779620 and CMake 3.22.1. Then:

    export ANDROID_HOME=/path/to/Android/Sdk
    ./gradlew assembleRelease

The unsigned APK is in `app/build/outputs/apk/release/`. To sign during the
build, point `PEYV_SIGNING_PROPERTIES` to a properties file with `storeFile`,
`storePassword`, `keyAlias` and `keyPassword`; otherwise sign the APK
afterwards with `apksigner`.

Spell checking runs in native code: Hunspell 1.7.2 is built from the sources in
`app/src/main/cpp/hunspell/` for arm64-v8a, armeabi-v7a and x86_64, with 16 KB
page alignment.

- Package: `org.hevpar.peyv`
- Minimum Android version: 8.0 (API 26), target API 35
- Tested on a Pixel 6a with GrapheneOS

## License

GPL-3.0-or-later, see `LICENSE`. Parts by others keep their own licenses, see
`THIRD_PARTY_NOTICES.md`.
