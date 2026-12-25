#!/usr/bin/env bash
# Build the newest website and staff admin from GitHub and put them live. Run it on the droplet:
#   sudo /opt/bakestreet/frontend.app/deploy/update-site.sh
# (Or build on your computer and upload with deploy/publish.sh.)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo." >&2; exit 1; }
app=/opt/bakestreet/frontend.app
site=/srv/bakestreet/site

main() {
  cd "$app"
  git pull --ff-only

  # Vite needs Node 22; the first run installs it (and yarn).
  if ! node -v 2>/dev/null | grep -q '^v2[2-9]\.'; then
    echo "== Installing Node 22"
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -yq nodejs
  fi
  command -v yarn >/dev/null || npm install -g --silent yarn

  echo "== Building"
  yarn install --frozen-lockfile --silent
  yarn build

  echo "== Going live"
  # New files first, then the page that points at them. Old script files stay a day, for pages that are already open.
  install -d -m 755 "$site"
  rsync -a --exclude=index.html dist/ "$site/"
  install -m 644 dist/index.html "$site/index.html"
  find "$site/assets" -type f -mmin +1440 -delete 2>/dev/null || true
  chmod -R a+rX "$site"
  echo "Live: $(git log -1 --format='%h %s')"
}
main
exit   # a pull that changes this file can't disturb this run
