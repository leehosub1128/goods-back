#!/usr/bin/env bash
# Run as ubuntu from the verified release checkout on the StoreFlow VM.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test -z "$(git status --porcelain --untracked-files=no)"
bash gradlew clean test bootJar --no-daemon --console=plain

jar=build/libs/StoreFlow_back-0.0.1-SNAPSHOT.jar
live=/opt/storeflow/app.jar
backup="/var/backups/storeflow/$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD)"
sudo install -d -m 700 "$backup"
sudo cp -p "$live" "$backup/app.jar"
sudo bash -c 'set -eu; umask 077; runuser -u postgres -- pg_dump -Fc storeflow > "$1/db.dump"; pg_restore --list "$1/db.dump" >/dev/null; tar -czf "$1/uploads.tgz" -C /var/lib/storeflow uploads; tar -tzf "$1/uploads.tgz" >/dev/null' _ "$backup"

ready() {
  for ((i=0; i<60; i++)); do
    if curl -fsS --max-time 3 http://127.0.0.1:8080/v3/api-docs 2>/dev/null |
      python3 -c 'import json,sys; p=json.load(sys.stdin)["paths"]; sys.exit(not all(k in p for k in sys.argv[1:]))' "$@" 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}
sudo install -m 644 "$jar" "$live.new"
sudo mv -f "$live.new" "$live"
if sudo systemctl restart storeflow && ready /member/signup/email/code /member/signup/email/confirm /member/password-reset/confirm /member/me/role; then
  sha256sum "$live"
  echo "DEPLOY_OK $(git rev-parse --short HEAD)"
else
  sudo install -m 644 "$backup/app.jar" "$live.new"
  sudo mv -f "$live.new" "$live"
  sudo systemctl restart storeflow
  ready /member/me/role
  echo "DEPLOY_FAILED_PREVIOUS_JAR_RESTORED" >&2
  exit 1
fi
