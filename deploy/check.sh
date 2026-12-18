#!/bin/bash
set -euo pipefail
base="https://${1:?Isi nama domain tanpa https://}"
curl -fsS --max-time 15 "$base/health" | grep -F '"ok":true'
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
curl -fsS --max-time 15 "$base/" > "$tmp"
grep -q '<title>Nojobless</title>' "$tmp"
status=$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$base/feed")
[[ $status == 401 ]] || { echo "Feed tanpa autentikasi seharusnya 401, menerima $status";exit 1; }
curl -fsS --max-time 15 -i -X OPTIONS -H 'Origin: https://app.nojobless.invalid' -H 'Access-Control-Request-Method: POST' "$base/login" | grep -i 'access-control-allow-origin: https://app.nojobless.invalid'
echo 'HTTPS, database, web, autentikasi dan izin akses APK terjangkau.'
