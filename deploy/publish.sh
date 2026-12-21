#!/usr/bin/env bash
# Build the website and staff admin, and put them live on the droplet. Run it on your computer, in frontend.app:
#   deploy/publish.sh bakestreet@shop.example.com
# You log in with your usual SSH key; sudo on the droplet may ask for your password.
set -euo pipefail
cd "$(dirname "$0")/.."
target=${1:-}
[[ "$target" == *@* ]] || { echo "Usage: $0 user@droplet-address   (the login you use with ssh)" >&2; exit 1; }

echo "== Building"
yarn install --frozen-lockfile --silent
yarn build

echo "== Uploading"
rsync -az --delete --info=stats1 dist/ "$target:bakestreet-site/"

echo "== Going live"
# New files first, then the page that points at them. Old script files stay a day, for pages that are already open.
ssh -t "$target" 'set -e
  sudo rsync -a --exclude=index.html ~/bakestreet-site/ /srv/bakestreet/site/
  sudo install -m 644 ~/bakestreet-site/index.html /srv/bakestreet/site/index.html
  sudo find /srv/bakestreet/site/assets -type f -mmin +1440 -delete 2>/dev/null || true
  sudo chmod -R a+rX /srv/bakestreet/site'
echo "Live: https://${target#*@}"
