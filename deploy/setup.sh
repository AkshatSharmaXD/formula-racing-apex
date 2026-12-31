#!/usr/bin/env bash
# Runs on the VPS as root. Safe to repeat. Called by deploy.sh.
# Needs nginx and certbot. Other nginx sites are not edited.
set -euo pipefail
domain=$1
here=/opt/formula-apex/deploy
site=/etc/nginx/sites-available/racing-apex.conf
link=/etc/nginx/sites-enabled/racing-apex.conf

for tool in nginx certbot curl; do
  command -v "$tool" >/dev/null || { echo "Install $tool first." >&2; exit 1; }
done
nginx -t
if ! systemctl is-active -q formula-apex && ss -ltnH 'sport = :3100' | grep -q .; then
  echo "Port 3100 is used by another program." >&2
  exit 1
fi

# A private copy leaves any Node.js used by other sites alone.
if [ ! -x /opt/formula-apex-node/bin/node ]; then
  case $(uname -m) in x86_64) arch=x64 ;; aarch64) arch=arm64 ;; *) echo "Unsupported CPU" >&2; exit 1 ;; esac
  work=$(mktemp -d)
  cd "$work"
  curl -fsSLO https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt
  file=$(grep -o "node-v[0-9.]*-linux-$arch\.tar\.gz" SHASUMS256.txt)
  curl -fsSLO "https://nodejs.org/dist/latest-v24.x/$file"
  grep " $file\$" SHASUMS256.txt | sha256sum -c -
  mkdir -p /opt/formula-apex-node
  tar -xzf "$file" -C /opt/formula-apex-node --strip-components=1 --no-same-owner
  cd /
  rm -r "$work"
fi

cp $here/formula-apex.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable formula-apex
systemctl restart formula-apex
for _ in $(seq 20); do
  reply=$(curl -s -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:3100/api/apex/restore || true)
  [ "$reply" = '{}' ] && break
  sleep 0.5
done
if [ "$reply" != '{}' ]; then
  journalctl -u formula-apex -n 30 --no-pager >&2
  exit 1
fi

# Keep nginx running with its previous sites if the new one is invalid.
activate() {
  [ -f "$site" ] && cp "$site" "$site.previous"
  cat >"$site"
  ln -sfn "$site" "$link"
  if ! nginx -t; then
    if [ -f "$site.previous" ]; then mv "$site.previous" "$site"; else rm "$link" "$site"; fi
    exit 1
  fi
  rm -f "$site.previous"
  systemctl reload nginx
}
mkdir -p /var/www/apex-acme
if [ ! -f "/etc/letsencrypt/live/$domain/fullchain.pem" ]; then
  # Port 80 only, until the certificate exists.
  activate <<HTTP
server {
	listen 80;
	listen [::]:80;
	server_name $domain;
	root /var/www/apex-acme;
}
HTTP
  certbot certonly --webroot -w /var/www/apex-acme -d "$domain" \
    --non-interactive --deploy-hook "systemctl reload nginx"
fi
sed "s/APEX_DOMAIN/$domain/" $here/nginx.conf | activate
echo "Race API and site are running."
