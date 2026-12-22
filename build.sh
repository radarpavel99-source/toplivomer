#!/bin/bash
# Нужны key.jks и key.pass (пароль к нему); в репозиторий их не добавлять.
# Сборка APK: BT = папка build-tools, PLATFORM = папка platforms/android-35
set -e; cd "$(dirname "$0")"
BT=${BT:-/opt/asdk/android-15}; J=${PLATFORM:-/opt/asdk/android-35}/android.jar
rm -rf build; mkdir -p build/c
$BT/aapt2 compile --dir res -o build/r.zip
$BT/aapt2 link -o build/u.apk -I $J --manifest AndroidManifest.xml -A assets --java build/gen build/r.zip
javac -source 11 -target 11 -Xlint:-options -cp $J -d build/c $(find src build/gen -name '*.java')
$BT/d8 --release --min-api 26 --lib $J --output build $(find build/c -name '*.class')
(cd build && zip -qj u.apk classes.dex)
$BT/zipalign -f 4 build/u.apk build/a.apk
$BT/apksigner sign --ks key.jks --ks-pass file:key.pass --out toplivomer.apk build/a.apk
$BT/apksigner verify toplivomer.apk
