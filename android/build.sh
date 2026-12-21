#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${KEYSTORE:?Pfad zum ursprünglichen Connect-Keystore fehlt}"
: "${STOREPASS:?Passwort zum Connect-Keystore fehlt}"
expected="$(tr -d '[:space:]' < signing-cert.sha256)"
[[ $expected =~ ^[0-9a-f]{64}$ ]] || { echo "Ungültiger Zertifikatsfingerabdruck." >&2; exit 1; }
sdk="${ANDROID_HOME:?Android SDK 34 erforderlich}"
tools="$sdk/build-tools/34.0.0"
lib="$sdk/platforms/android-34/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex}
"$tools/aapt2" compile --dir res -o "$tmp/res.zip"
"$tools/aapt2" link -I "$lib" --manifest AndroidManifest.xml -o "$tmp/connect.apk" "$tmp/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -parameters -source 8 -target 8 -bootclasspath "$lib:$tools/core-lambda-stubs.jar" -encoding UTF-8 -d "$tmp/classes" src/*.java
"$tools/d8" --min-api 34 --lib "$lib" --output "$tmp/dex" "$tmp"/classes/at/fortschritt/connect/*.class
zip -qj "$tmp/connect.apk" "$tmp/dex/classes.dex"
"$tools/zipalign" -f -p 4 "$tmp/connect.apk" "$tmp/aligned.apk"
dest=../public/Fort.Schritt-Connect.apk
# Verify in isolation, keeping a working download intact on signing errors.
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$tmp/signed.apk" "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$tmp/signed.apk" > "$tmp/verification"
actual="$(sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p' "$tmp/verification")"
if [[ "$actual" != "$expected" ]]; then
  echo "Das Zertifikat stimmt nicht mit der ursprünglichen APK überein. Download unverändert." >&2
  exit 1
fi
"$tools/aapt" dump permissions "$tmp/signed.apk"
install -m 0644 "$tmp/signed.apk" "$dest"
echo "Signatur und Zertifikat von fort.schritt Connect geprüft."
