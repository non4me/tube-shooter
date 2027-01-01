#!/bin/bash
# Publish the game to arcade.troyanenko.com: deploy/publish.sh <folder-with-index.html>
# Where to: DEPLOY_HOST and DEPLOY_DIR, from the environment or from ~/.config/arcade/target.env.
# A release is a new folder, swapped in by a rename of the `current` link; the last 5 are kept. Proved by reading it back.
set -euo pipefail
SRC="${1:?folder with index.html}"; [ -s "$SRC/index.html" ] || { echo "no index.html in $SRC" >&2; exit 2; }
SRC=$(cd "$SRC" && pwd); cd "$(dirname "$0")"; T=~/.config/arcade/target.env; [ -f "$T" ] && . "$T"; HOST="${DEPLOY_HOST:?ssh host}"; D="${DEPLOY_DIR:?folder on it}"; R=$(date -u +%Y%m%dT%H%M%SZ)
ssh "$HOST" "mkdir -p $D/conf $D/site/releases/$R"
scp -q docker-compose.yml "$HOST:$D/docker-compose.yml"; scp -q default.conf "$HOST:$D/conf/default.conf"
FILES=$(cd "$SRC" && find . -type f ! -path './evidence/*' ! -name '*.mjs' ! -name '*.md' ! -name '*.yaml' ! -name '.*' | sort)
printf '%s\n' "$FILES" | tar -C "$SRC" -cf - -T - | ssh "$HOST" "tar -C $D/site/releases/$R -xf -"
ssh "$HOST" "cd $D && chmod -R a+rX site conf && ln -sfn releases/$R site/next && mv -Tf site/next site/current && docker compose up -d --quiet-pull && docker exec arcade-web nginx -t && docker exec arcade-web nginx -s reload && ls -1d site/releases/* | head -n -5 | xargs -r rm -r"
sleep 3; n=0
for f in $FILES; do
  f=${f#./}; a=$(shasum -a 256 < "$SRC/$f"); b=$(curl -fsS "https://arcade.troyanenko.com/$f" | shasum -a 256)
  [ "$a" = "$b" ] && n=$((n+1)) || { echo "DIFFERS: $f" >&2; exit 1; }
done
echo "published $R: $n files read back identical"
