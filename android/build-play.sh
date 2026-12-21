#!/usr/bin/env bash
# fort.schritt Connect – Android App Bundle für die Play Console
# Die Play-Paket-ID ist getrennt von der unveränderten Direktinstallation.
# JDK 21, Linux, Python 3, Android SDK 36, Build Tools 36.0.0, bundletool 1.18.2.
# Aufruf im Projektordner mit ausgepackter privater Sicherung außerhalb des Projekts
# ANDROID_HOME=/pfad/zum/sdk BUNDLETOOL=/pfad/bundletool-all-1.18.2.jar \
#   bash fort.schritt-Connect-Build-Play.sh ./android /privat/Play /privat/ausgabe 8 2
# Die letzten beiden Parameter sind der globale versionCode und die Play-Buildnummer.
# Für jeden weiteren Upload einen höheren versionCode wählen.
set -euo pipefail
umask 077
if [[ $# != 5 ]]; then
    echo "Aufruf $0 ANDROID_QUELLE PLAY_SCHLUESSELORDNER AUSGABE VERSION_CODE PLAY_NUMMER" >&2
    exit 2
fi
src=$(realpath "$1")
keys=$(realpath "$2")
mkdir -p "$3"
dest=$(realpath "$3")
code=$4
number=$5
: "${ANDROID_HOME:?Android SDK 36 erforderlich}"
: "${BUNDLETOOL:?Pfad zu bundletool-all-1.18.2.jar fehlt}"
tools="$ANDROID_HOME/build-tools/36.0.0"
lib="$ANDROID_HOME/platforms/android-36/android.jar"
ks="$keys/fort.schritt-Play-Upload.p12"
pass="$keys/keystore-password.txt"
alias_name=fortschritt-play-upload
expected=972b2f99f9d128fd567bd79a30c99182071cfb2885ad7c98d501b5d319dbea45
actual=$(keytool -exportcert -keystore "$ks" -storepass:file "$pass" -alias "$alias_name" | sha256sum | cut -d' ' -f1)
if [[ $actual != "$expected" ]]; then
    echo "Falscher Play-Upload-Schlüssel. Der Build wurde gestoppt." >&2
    exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex,src}
cp "$src"/src/*.java "$tmp/src/"
cp "$src/AndroidManifest.xml" "$tmp/"
# Die ursprünglichen Dateien und die öffentliche APK bleiben unverändert.
version=$(python3 - "$tmp" "$code" "$number" <<'PY'
from pathlib import Path
import xml.etree.ElementTree as ET
import re,sys
temp=Path(sys.argv[1])
code,number=sys.argv[2:]
if not all(re.fullmatch(r'[1-9][0-9]{0,9}',n) for n in (code,number)):
    raise SystemExit('Ungültige Versionsnummer')
manifest=temp/"AndroidManifest.xml"
ns='http://schemas.android.com/apk/res/android'
ET.register_namespace('android',ns)
def android(attr):
    return '{'+ns+'}'+attr
tree=ET.parse(manifest)
root=tree.getroot()
if root.get('package')!='at.fortschritt.connect':
    raise SystemExit('Falsches Paket')
if not int(root.get(android('versionCode'))) < int(code) <= 2100000000:
    raise SystemExit('versionCode muss über der bisherigen APK liegen und im Play-Bereich bleiben.')
base=root.get(android('versionName'))
if not re.fullmatch(r'[A-Za-z0-9_.-]+',base):
    raise SystemExit('Ungültiger Versionsname')
version=base+'-play.'+number
play_package='at.andrew.fortschritt.connect.play'
root.set('package',play_package)
root.set(android('versionCode'),code)
root.set(android('versionName'),version)
sdk=root.find('uses-sdk')
if sdk.get(android('minSdkVersion'))!='34' or int(sdk.get(android('targetSdkVersion'))) > 36:
    raise SystemExit('SDK geändert. Build-Konfiguration prüfen.')
sdk.set(android('targetSdkVersion'),'36')
app=root.find('application')
app.set(android('label'),'fort.schritt Connect Play')
if app.get(android('debuggable'),'false')!='false' or app.get(android('testOnly'),'false')!='false':
    raise SystemExit('Kein Release-Manifest')
permissions={node.get(android('name')) for node in root.findall('uses-permission')}
if permissions!={'android.permission.health.READ_STEPS','android.permission.health.READ_HEALTH_DATA_HISTORY'}:
    raise SystemExit('Health-Connect-Berechtigungen vor dem Play-Upload prüfen.')
tree.write(manifest,encoding='utf-8',xml_declaration=True)
for path in (temp/'src').glob('*.java'):
    text=path.read_text(encoding='utf-8')
    path.write_text(text.replace('at.fortschritt.connect',play_package),encoding='utf-8')
# Für API 36 den Bereich der Systemleisten und Kameraausschnitte freihalten.
# Niemals die bestehenden Innenabstände akkumulieren.
main=temp/'src/MainActivity.java'
source=main.read_text(encoding='utf-8')
anchor='scroll.setBackgroundColor(PAPER);'
if source.count(anchor)!=1 or 'OnApplyWindowInsetsListener' in source:
    raise SystemExit('Die Fensterlogik hat sich geändert. Android-16-Abstände prüfen.')
source=source.replace(anchor,"""getWindow().setDecorFitsSystemWindows(false);
  scroll.setOnApplyWindowInsetsListener((view, insets) -> {
   Insets bounds = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
   view.setPadding(bounds.left, bounds.top, bounds.right, bounds.bottom);
   return insets;
  });
  """+anchor)
if source.count('launch("health")')!=1:
    raise SystemExit('Einstieg zum Connect-Dialog geändert.')
source=source.replace('launch("health")','launch("health-play")')
main.write_text(source,encoding='utf-8')
print(version)
PY
)
output="$dest/fort.schritt-Connect-$version.aab"
if [[ -e "$output" ]]; then
    echo "Die Ausgabedatei existiert bereits." >&2
    exit 1
fi
"$tools/aapt2" compile --dir "$src/res" -o "$tmp/res.zip"
"$tools/aapt2" link -I "$lib" --proto-format --manifest "$tmp/AndroidManifest.xml" -o "$tmp/compiled.zip" "$tmp/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -parameters -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$lib:$tools/core-lambda-stubs.jar" -encoding UTF-8 -d "$tmp/classes" "$tmp"/src/*.java
"$tools/d8" --release --min-api 34 --lib "$lib" --output "$tmp/dex" "$tmp"/classes/at/andrew/fortschritt/connect/play/*.class
python3 - "$tmp" <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
build=Path(sys.argv[1])
with ZipFile(build/'compiled.zip') as data, ZipFile(build/'base.zip','x',ZIP_DEFLATED) as module:
    for name in data.namelist():
        target='manifest/AndroidManifest.xml' if name=='AndroidManifest.xml' else name
        module.writestr(target,data.read(name))
    for dex in sorted((build/'dex').glob('classes*.dex')):
        module.write(dex,'dex/'+dex.name)
    if not {'dex/classes.dex','manifest/AndroidManifest.xml','resources.pb'}.issubset(module.namelist()):
        raise SystemExit('Unvollständiges Basismodul')
PY
java -jar "$BUNDLETOOL" build-bundle --modules="$tmp/base.zip" --output="$tmp/unsigned.aab"
jar_signer=(java -m jdk.jartool/sun.security.tools.jarsigner.Main)
"${jar_signer[@]}" -storetype PKCS12 -keystore "$ks" -storepass:file "$pass" -keypass:file "$pass" \
    -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$tmp/signed.aab" "$tmp/unsigned.aab" "$alias_name"
"${jar_signer[@]}" -verify -strict -storetype PKCS12 -keystore "$ks" -storepass:file "$pass" "$tmp/signed.aab" "$alias_name"
java -jar "$BUNDLETOOL" validate --bundle="$tmp/signed.aab"
signer=$(keytool -printcert -rfc -jarfile "$tmp/signed.aab" | openssl x509 -outform DER | sha256sum | cut -d' ' -f1)
[[ $signer == "$expected" ]] || { echo "Upload-Zertifikat stimmt nicht überein." >&2; exit 1; }
package=$(java -jar "$BUNDLETOOL" dump manifest --bundle="$tmp/signed.aab" --xpath=/manifest/@package)
[[ "$package" == 'at.andrew.fortschritt.connect.play' ]] || { echo "Falsche Play-Paket-ID." >&2; exit 1; }
install -m 0600 "$tmp/signed.aab" "$output"
sha256sum "$output"

