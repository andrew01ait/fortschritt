#!/bin/bash
# Test the launch flow on a local Android 16 framework with Robolectric.
set -euo pipefail
cd "$(dirname "$0")"
jars="${ROBOLECTRIC_JARS:?Pfad zu den JARs für Robolectric und JUnit fehlt}"
sdks="${ROBOLECTRIC_SDKS:?Pfad zu android-all fehlt}"
sdk="$sdks/android-all-16-robolectric-13921718.jar"
[[ -f "$sdk" && -f "$jars/robolectric-4.16.1.jar" ]] || { echo "Testabhängigkeiten fehlen." >&2; exit 1; }
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/com/android/tools"
cat > "$out/com/android/tools/test_config.properties" <<EOF
android_resource_apk=$PWD/../public/Fort.Schritt-Connect.apk
android_merged_manifest=$PWD/AndroidManifest.xml
android_custom_package=at.fortschritt.connect
EOF
cp="$(printf '%s:' "$jars"/*.jar)$sdk"
java -m jdk.compiler/com.sun.tools.javac.Main -cp "$cp" -encoding UTF-8 -d "$out" src/*.java tests/*.java
java -cp "$out:$cp" -Drobolectric.offline=true -Drobolectric.usePreinstrumentedJars=false \
  -Drobolectric.dependency.dir="$sdks" org.junit.runner.JUnitCore at.fortschritt.connect.ConnectTest
