#!/bin/bash
# Выпуск версии: сначала поднять versionCode и versionName в AndroidManifest.xml, затем
#   ./release.sh "Що нового українською" "Что нового по-русски"
# После commit и push телефоны увидят обновление (GitHub кеширует файлы до 5 минут).
set -e; cd "$(dirname "$0")"
[ -f key.jks ] || { echo "Нужен key.jks: с другим ключом обновление не установится"; exit 1; }
[ $# = 2 ] || { echo "Нужны два описания: украинское и русское"; exit 1; }
./build.sh
python3 - "$1" "$2" <<'P'
import re,sys,json,hashlib,shutil,os
m=open('AndroidManifest.xml').read()
code=int(re.search(r'versionCode="(\d+)"',m)[1]); name=re.search(r'versionName="([^"]+)"',m)[1]
os.makedirs('releases',exist_ok=True); v='releases/version.json'
if os.path.exists(v) and json.load(open(v))['code']>=code: sys.exit('Поднимите versionCode в AndroidManifest.xml')
f=f'toplivomer-{name}.apk'; shutil.copy('toplivomer.apk','releases/'+f)
json.dump({'code':code,'name':name,'file':f,'sha256':hashlib.sha256(open('toplivomer.apk','rb').read()).hexdigest(),'notes':{'uk':sys.argv[1],'ru':sys.argv[2]}},open(v,'w'),ensure_ascii=False,indent=1)
print('Готово:',f)
P
