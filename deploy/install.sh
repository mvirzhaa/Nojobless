#!/bin/bash
# Debian / Ubuntu, fresh installation
set -euo pipefail
cd "$(dirname "$0")/.."
domain=${1:-}
proxy=${2:-}
[[ $EUID == 0 && $domain =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ && $proxy =~ ^(nginx|apache)$ ]] || { echo "sudo bash deploy/install.sh DOMAIN nginx|apache"; exit 2; }
for tool in node npm openssl curl psql createdb runuser systemctl certbot ss; do command -v "$tool" >/dev/null || { echo "Pasang $tool";exit 1; }; done
nodebin=$(command -v node)
[[ $nodebin == /usr/bin/node || $nodebin == /usr/local/bin/node ]] || { echo "Pasang Node.js 24 secara global.";exit 1; }
node -e 'if(+process.versions.node.split(".")[0]<24)process.exit(1)'
if [[ $proxy == nginx ]]; then nginx -t; else apache2ctl configtest; fi
for x in /opt/nojobless /etc/nojobless.env /etc/systemd/system/nojobless.service /etc/nginx/sites-{available,enabled}/nojobless /etc/apache2/sites-{available,enabled}/nojobless.conf; do
 if [[ -e $x || -L $x ]]; then echo "Sudah ada $x. Instalasi baru dibatalkan.";exit 1; fi
done
if id nojobless >/dev/null 2>&1 || ss -ltnH 'sport = :3187' | grep -q .; then echo "Pengguna atau port sudah terpakai.";exit 1;fi
pg(){ (cd / && runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -At -d postgres "$@"); }
existing=$(pg -c "SELECT rolname FROM pg_roles WHERE rolname='nojobless' UNION SELECT datname FROM pg_database WHERE datname='nojobless'")
[[ -z $existing ]] || { echo "Role atau database sudah ada.";exit 1; }
install -d -m 755 /opt/nojobless/server/public
install -m 644 server/{index.js,package.json,package-lock.json,schema.sql} /opt/nojobless/server/
install -m 644 server/public/index.html /opt/nojobless/server/public/
(cd /opt/nojobless/server && npm ci --omit=dev --ignore-scripts --no-fund)
useradd --system --user-group --no-create-home --shell /usr/sbin/nologin nojobless
password=$(openssl rand -hex 32)
invite=$(openssl rand -hex 8)
install -m 600 /dev/null /etc/nojobless.env
cat >/etc/nojobless.env <<ENV
DATABASE_URL=postgres://nojobless:$password@127.0.0.1:5432/nojobless
NODE_ENV=production
ONE_PROXY=1
PORT=3187
BIND=127.0.0.1
INVITE_CODE=$invite
ENV
pg <<SQL
CREATE ROLE nojobless LOGIN PASSWORD '$password';
CREATE DATABASE nojobless OWNER nojobless;
SQL
sed "s|/usr/bin/node|$nodebin|" deploy/nojobless.service >/etc/systemd/system/nojobless.service
systemctl daemon-reload
systemctl enable --now nojobless
curl --retry 8 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:3187/health
if [[ $proxy == nginx ]]; then
 sed "s/DOMAIN_HERE/$domain/g" deploy/nginx.conf >/etc/nginx/sites-available/nojobless
 ln -s /etc/nginx/sites-available/nojobless /etc/nginx/sites-enabled/nojobless
 nginx -t && systemctl reload nginx || exit 1
else
 a2enmod proxy proxy_http headers ssl
 sed "s/DOMAIN_HERE/$domain/g" deploy/apache.conf >/etc/apache2/sites-available/nojobless.conf
 a2ensite nojobless.conf
 apache2ctl configtest && systemctl reload apache2 || exit 1
fi
certbot "--$proxy" --redirect -d "$domain"
curl -fsS "https://$domain/health" | grep -F '"ok":true'
echo "Alamat APK dan web https://$domain"
echo 'Kode pendaftaran dapat dilihat dengan sudo grep ^INVITE_CODE /etc/nojobless.env'
