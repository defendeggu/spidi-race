#!/usr/bin/env bash
# Helper for the update button of the Docker version (credits screen). Runs on the host, not in the container.
#
#   scripts/docker-update.sh setup    choose the password and install the helper (systemd user service)
#   scripts/docker-update.sh run      one update: newest official image, restart, back to the old one on failure
#   scripts/docker-update.sh remove   switch the button off again
#
# The container only creates the empty file data/update/request after the right password. systemd notices it and
# starts `run`. Nothing is read from that folder here, because the container can write to it.
set -euo pipefail

cd "$(dirname "$(readlink -f "$0")")/.."
ROOT=$PWD
SERVICE=spidi-race
UNIT=${SPIDI_UPDATE_UNIT:-spidi-race-update}
UNITS=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user
BOX=$ROOT/data/update

die() { echo "Fehler: $*" >&2; exit 1; }

setup() {
  command -v systemctl >/dev/null || die "Der Helfer braucht systemd (Linux)."
  docker compose version >/dev/null || die "Docker Compose fehlt oder ist für diesen Benutzer nicht erlaubt."
  [ "$(id -u)" = 1000 ] || die "Bitte als Benutzer mit der ID 1000 ausführen: Der Container schreibt mit dieser ID nach data/."
  docker compose ps -q --status running "$SERVICE" | grep -q . || die "Spidi Race läuft nicht. Zuerst: docker compose up -d"

  local pw again
  read -rsp "Neues Update-Passwort (mindestens 8 Zeichen): " pw; echo
  [ "${#pw}" -ge 8 ] || die "Das Passwort ist zu kurz."
  read -rsp "Nochmals: " again; echo
  [ "$pw" = "$again" ] || die "Die Passwörter stimmen nicht überein."

  mkdir -p "$BOX"
  rm -f "$BOX/request"
  # the container has Node and writes the file itself: this also shows that it can write to the folder
  printf %s "$pw" | docker compose exec -T "$SERVICE" node -e '
    const { randomBytes, scryptSync } = require("node:crypto"), fs = require("node:fs");
    const salt = randomBytes(16), file = "/app/data/update/password";
    fs.rmSync(file, { force: true });
    fs.writeFileSync(file, salt.toString("hex") + ":" + scryptSync(fs.readFileSync(0, "utf8"), salt, 32).toString("hex") + "\n", { mode: 0o600 });
  ' || die "Der Container kann nicht nach data/update schreiben."

  mkdir -p "$UNITS"
  local path=${ROOT//%/%%}
  cat > "$UNITS/$UNIT.path" <<UNITFILE
[Unit]
Description=Spidi Race: wartet auf den Update-Knopf

[Path]
PathExists=$path/data/update/request

[Install]
WantedBy=default.target
UNITFILE
  cat > "$UNITS/$UNIT.service" <<UNITFILE
[Unit]
Description=Spidi Race: neueste Version holen und starten

[Service]
Type=oneshot
ExecStart=/usr/bin/env bash "$path/scripts/docker-update.sh" run
TimeoutStartSec=15min
UNITFILE
  systemctl --user daemon-reload
  systemctl --user enable "$UNIT.path"
  systemctl --user restart "$UNIT.path"
  echo "Fertig. Der Update-Knopf steht im Hauptmenü unter Credits."
  if [ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null)" != yes ]; then
    echo "Hinweis: Damit der Helfer auch ohne Anmeldung läuft, einmal ausführen: sudo loginctl enable-linger $USER"
  fi
}

run() {
  # first of all: the request must be gone, otherwise systemd starts again and again
  rm -f "$BOX/request"
  local id image old port
  id=$(docker compose ps -q "$SERVICE")
  [ -n "$id" ] || die "Spidi Race läuft nicht."
  old=$(docker inspect --format '{{.Image}}' "$id")
  image=$(docker compose config --images "$SERVICE")
  # keep a port given only on the command line at the first start
  port=$(docker compose port "$SERVICE" 8090) && export SPIDI_PORT=${port##*:}

  docker compose pull --quiet "$SERVICE"
  if [ "$(docker image inspect --format '{{.Id}}' "$image")" = "$old" ]; then
    echo "Die neueste Version läuft schon."
    return
  fi
  if docker compose up -d --no-build --wait --wait-timeout 120 "$SERVICE"; then
    echo "Neue Version läuft."
    # the replaced image is no longer needed (stays when something else uses it)
    docker image rm "$old" >/dev/null 2>&1 || true
    return
  fi
  echo "Die neue Version startet nicht, zurück zur bisherigen." >&2
  docker tag "$old" "$image"
  docker compose up -d --no-build --wait --wait-timeout 120 "$SERVICE"
  exit 1
}

remove() {
  systemctl --user disable --now "$UNIT.path" 2>/dev/null || true
  rm -f "$UNITS/$UNIT.path" "$UNITS/$UNIT.service" "$BOX/request" "$BOX/password"
  systemctl --user daemon-reload
  echo "Der Update-Knopf ist abgeschaltet."
}

case "${1:-}" in
  setup | run | remove) "$1" ;;
  *) sed -n '2,6s/^# \{0,1\}//p' "$0"; exit 2 ;;
esac
