#!/bin/bash
set -euo pipefail
umask 077
cd /
install -d -m 700 /var/backups/nojobless
dest="/var/backups/nojobless/$(date -u +%Y%m%dT%H%M%SZ).dump"
runuser -u postgres -- pg_dump -Fc --exclude-table-data=presence --exclude-table-data=sessions nojobless >"$dest.tmp"
pg_restore --list "$dest.tmp" >/dev/null
mv "$dest.tmp" "$dest"
echo "$dest"
