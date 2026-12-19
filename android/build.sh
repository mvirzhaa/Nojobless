#!/bin/bash
set -eu
cd "$(dirname "$0")"
: "${BT:?Android build-tools directory}" "${JAR:?android.jar}" "${KS:?keystore}" "${KSPASS:?password}"
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
mkdir "$d/assets" "$d/classes"
cp ../../Nojobless_Live.html "$d/assets/index.html"
"$BT/aapt2" compile --dir res -o "$d/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A "$d/assets" -o "$d/app.apk" "$d/res.zip"
javac -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$d/classes" Main.java ShareService.java
"$BT/d8" --lib "$JAR" --min-api 28 --output "$d" "$d"/classes/id/nojobless/live/*.class
(cd "$d" && zip -q app.apk classes.dex)
"$BT/zipalign" -f 4 "$d/app.apk" "$d/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass env:KSPASS --out ../../Nojobless_Live.apk "$d/aligned.apk"
"$BT/apksigner" verify --verbose ../../Nojobless_Live.apk
