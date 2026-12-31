#!/usr/bin/env bash
# Usage: deploy/deploy.sh root@SERVER_IP game.example.com
set -euo pipefail
[ $# = 2 ] && [[ $2 =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || {
  echo "Usage: $0 root@SERVER_IP game.example.com" >&2
  exit 1
}
cd "$(dirname "$0")/.."
npm test
npm run build
npm run build:server
# Accounts live in /var/lib/formula-apex and are never touched here.
rsync -rltzR --delete --chmod=D755,F644 dist dist-server package.json deploy \
  "$1:/opt/formula-apex/"
ssh "$1" bash /opt/formula-apex/deploy/setup.sh "$2"
echo "Open https://$2"
