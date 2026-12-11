#!/usr/bin/env bash
# Builds the Peyv packages for Linux (.deb, AppImage) and Windows (.zip).
# Usage: packaging/build.sh <download folder> <output folder>
# The download folder holds the official Electron archives, their SHASUMS256.txt
# and the AppImage type 2 runtime (see README.md).
set -euo pipefail

VERSION="0.10.4"
ELECTRON="45.7.0"
APPIMAGE_RUNTIME_SHA256="2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d"

[ $# -eq 2 ] || { echo "Usage: $0 <download folder> <output folder>" >&2; exit 2; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
DL="$(cd "$1" && pwd)"
mkdir -p "$2"
OUT="$(cd "$2" && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/peyv-build.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-1765368000}"   # 2025-12-10 12:00 UTC
export TZ=UTC LC_ALL=C

for f in "$OUT/peyv_${VERSION}-1_amd64.deb" "$OUT/Peyv-${VERSION}-x86_64.AppImage" "$OUT/Peyv-${VERSION}-windows-x64.zip"; do
  [ ! -e "$f" ] || { echo "Output exists already: $f" >&2; exit 1; }
done

# 1. Check the official Electron archives
LINUX_ZIP="electron-v${ELECTRON}-linux-x64.zip"
WIN_ZIP="electron-v${ELECTRON}-win32-x64.zip"
(cd "$DL" && grep -E " \*?(${LINUX_ZIP}|${WIN_ZIP})\$" SHASUMS256.txt | sed 's/ \*/  /' | sha256sum -c -)
echo "${APPIMAGE_RUNTIME_SHA256}  ${DL}/runtime-x86_64" | sha256sum -c -

normalize() {   # fixed permissions and times for reproducible archives
  find "$1" -type d -exec chmod 755 {} +
  find "$1" -type f -exec chmod 644 {} +
  for x in "${@:2}"; do chmod 755 "$x"; done
  find "$1" -exec touch -h -d "@${SOURCE_DATE_EPOCH}" {} +
}

put_app() {     # $1 = resources folder of the Electron runtime
  rm -f "$1/default_app.asar"
  cp -a "$SRC/app" "$1/app"
  cp "$SRC/app/dist/peyv-icon.png" "$SRC/app/dist/hejmar-icon.png" "$1/"
}

# 2. Linux program folder
LX="$WORK/linux/Peyv"
mkdir -p "$LX"
unzip -q "$DL/$LINUX_ZIP" -d "$LX"
mv "$LX/electron" "$LX/peyv"
put_app "$LX/resources"
python3 -I "$SRC/packaging/set-fuses.py" "$LX/peyv"
normalize "$LX" "$LX/peyv" "$LX/chrome_crashpad_handler" "$LX/chrome-sandbox"

# 3. Debian package
DEB="$WORK/deb"
mkdir -p "$DEB/DEBIAN" "$DEB/opt" "$DEB/usr/bin" "$DEB/usr/share/applications" \
         "$DEB/usr/share/mime/packages" "$DEB/usr/share/doc/peyv"
cp -a "$LX" "$DEB/opt/Peyv"
ln -s /opt/Peyv/peyv "$DEB/usr/bin/peyv"
cp "$SRC/packaging/org.hevpar.peyv.desktop" "$DEB/usr/share/applications/"
cp "$SRC/packaging/org.hevpar.peyv.xml" "$DEB/usr/share/mime/packages/"
for s in 512 256 128 64 48 32; do
  mkdir -p "$DEB/usr/share/icons/hicolor/${s}x${s}/apps"
  cp "$SRC/packaging/icons/peyv-${s}.png" "$DEB/usr/share/icons/hicolor/${s}x${s}/apps/org.hevpar.peyv.png"
done
cat > "$DEB/usr/share/doc/peyv/copyright" <<EOF
Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: Peyv
Source: https://hevpar.github.io

Files: *
Copyright: Merg, Hevpar
License: GPL-3.0-or-later
 The full text is in /usr/share/common-licenses/GPL-3 and /opt/Peyv/resources/app/LICENSE.
 Parts by others and their licenses: /opt/Peyv/resources/app/THIRD_PARTY_NOTICES.md
 and /opt/Peyv/resources/app/licenses/. Electron and Chromium: /opt/Peyv/LICENSE
 and /opt/Peyv/LICENSES.chromium.html.
EOF
normalize "$DEB/usr"
SIZE=$(du -sk --apparent-size --exclude=DEBIAN "$DEB" | cut -f1)   # file sizes, not disk blocks: reproducible
sed -e "s/@VERSION@/${VERSION}/" -e "s/@SIZE@/${SIZE}/" "$SRC/packaging/control.in" > "$DEB/DEBIAN/control"
cp "$SRC/packaging/postinst" "$SRC/packaging/postrm" "$DEB/DEBIAN/"
chmod 755 "$DEB/DEBIAN" "$DEB/DEBIAN/postinst" "$DEB/DEBIAN/postrm"
chmod 644 "$DEB/DEBIAN/control"
find "$DEB" -exec touch -h -d "@${SOURCE_DATE_EPOCH}" {} +
fakeroot dpkg-deb --root-owner-group -Zxz --build "$DEB" "$OUT/peyv_${VERSION}-1_amd64.deb" >/dev/null

# 4. AppImage
AD="$WORK/Peyv.AppDir"
mkdir -p "$AD/opt"
cp -a "$LX" "$AD/opt/Peyv"
cp "$SRC/packaging/AppRun" "$AD/AppRun"
cp "$SRC/packaging/org.hevpar.peyv.desktop" "$AD/org.hevpar.peyv.desktop"
cp "$SRC/packaging/icons/peyv-256.png" "$AD/org.hevpar.peyv.png"
cp "$SRC/packaging/icons/peyv-256.png" "$AD/.DirIcon"
chmod 755 "$AD" "$AD/AppRun" "$AD/opt"
chmod 644 "$AD/org.hevpar.peyv.desktop" "$AD/org.hevpar.peyv.png" "$AD/.DirIcon"
find "$AD" -exec touch -h -d "@${SOURCE_DATE_EPOCH}" {} +
mksquashfs "$AD" "$WORK/peyv.squashfs" -root-owned -noappend -comp zstd -Xcompression-level 19 -quiet >/dev/null   # times come from SOURCE_DATE_EPOCH
cat "$DL/runtime-x86_64" "$WORK/peyv.squashfs" > "$OUT/Peyv-${VERSION}-x86_64.AppImage"
chmod 755 "$OUT/Peyv-${VERSION}-x86_64.AppImage"

# 5. Windows (portable folder in a zip, unsigned)
WX="$WORK/windows/Peyv"
mkdir -p "$WX"
unzip -q "$DL/$WIN_ZIP" -d "$WX"
mv "$WX/electron.exe" "$WX/Peyv.exe"
put_app "$WX/resources"
cp "$SRC/packaging/README-Windows.txt" "$WX/README.txt"
if [ -n "${RCEDIT:-}" ]; then
  # Optional: program icon and version details of Peyv.exe (rcedit, e.g. through wine)
  $RCEDIT "$WX/Peyv.exe" --set-icon "$SRC/packaging/icons/peyv.ico" \
    --set-version-string ProductName Peyv --set-version-string FileDescription Peyv \
    --set-version-string CompanyName Hevpar --set-version-string LegalCopyright "Merg, Hevpar. GPL-3.0-or-later" \
    --set-version-string OriginalFilename Peyv.exe --set-version-string InternalName Peyv \
    --set-file-version "${VERSION}.0" --set-product-version "${VERSION}.0"
fi
python3 -I "$SRC/packaging/set-fuses.py" "$WX/Peyv.exe"
normalize "$WX"
(cd "$WORK/windows" && find Peyv -print0 | LC_ALL=C sort -z | xargs -0 zip -q -X -9 "$OUT/Peyv-${VERSION}-windows-x64.zip")

(cd "$OUT" && sha256sum "peyv_${VERSION}-1_amd64.deb" "Peyv-${VERSION}-x86_64.AppImage" "Peyv-${VERSION}-windows-x64.zip")
