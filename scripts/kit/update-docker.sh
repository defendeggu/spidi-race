# Spidi Kit | update 1.0.0 | sha256 b4dc8dcc6ab4b5eb6f10c88671bb904a8228405594866a8563093ba4d1745a51 | copy: change it in spidi-kit, or run "kit publish" afterwards
# Helfer für den Update-Knopf in den Credits (Docker). Läuft auf dem Host, nicht im Container.
# Gemeinsamer Teil aller Spidi-Spiele, eingelesen von scripts/update-docker.sh. Dort stehen die Werte des Spiels:
#
#   TITLE      Spidi Ski
#   NAME       spidi-ski: Repo, Container und Dienst in docker-compose.yml
#   IMAGE      Image in docker-compose.yml, ohne Tag
#   PULL       1: fertiges Image des Releases holen, nur wenn das nicht geht selber bauen
#   PORT       Port im Container
#   HOST_PORT  Variable in .env und üblicher Port auf dem Host, mit Leerzeichen getrennt
#   KEEP       Einstellungen des laufenden Containers, die nach .env übernommen werden
#   REQUEST    Datei, mit der der Container ein Update verlangt
#
# Der Container bekommt keinen Zugriff auf Docker. Er legt nur die leere Datei REQUEST an; was installiert wird,
# entscheidet dieses Skript: immer das neueste Release von GitHub, nie eine ältere Version.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REPO_URL="https://github.com/defendeggu/$NAME"
IMAGE="${IMAGE:-$NAME}"
REQUEST="${REQUEST:-data/update-request}"
STATUS_DIR="$ROOT/update"
ENV_FILE="$ROOT/.env"
UNIT="$NAME-update"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
HEALTH_TRIES="${HEALTH_TRIES:-60}"

version=''
tmp=''

# Meldung für die Seite; die Texte enthalten keine Anführungszeichen
report() {
  printf '{"state":"%s","version":"%s","text":"%s"}\n' "$1" "$version" "$2" > "$STATUS_DIR/status.json.tmp"
  mv -f "$STATUS_DIR/status.json.tmp" "$STATUS_DIR/status.json"
  echo "$1: $2"
}
fail() {
  report failed "$1"
  exit 1
}
cleanup() {
  if [ -n "$tmp" ]; then rm -rf -- "${tmp:?}/src" && rmdir -- "$tmp"; fi
}

published_port() {
  docker port "$NAME" "$PORT/tcp" 2>/dev/null | sed -n '1s/.*://p'
}
running_version() {
  local port
  port="$(published_port)" || return 0
  [ -n "$port" ] || return 0
  curl -fsS --max-time 5 "http://127.0.0.1:$port/api/update" 2>/dev/null | sed -n 's/.*"current":"\([0-9.]*\)".*/\1/p' || true
}
wait_for() {
  local i
  for ((i = 0; i < HEALTH_TRIES; i++)); do
    [ "$(running_version)" = "$1" ] && return 0
    sleep 1
  done
  return 1
}
compose() { # <Compose-Datei>: immer mit .env und data/ dieses Ordners
  docker compose --project-directory "$ROOT" -p "$NAME" -f "$1" up -d --no-build
}

run() {
  mkdir -p "$STATUS_DIR"
  exec 9> "$STATUS_DIR/lock"
  flock -n 9 || { echo 'Ein Update läuft bereits.'; exit 0; }
  trap cleanup EXIT
  report running 'Neueste Version wird gesucht'
  # zuerst weg damit, sonst startet systemd den Dienst gleich wieder (rm folgt keinem Link)
  rm -f -- "${ROOT:?}/${REQUEST:?}" || fail 'Die Anfrage lässt sich nicht entfernen'

  local target tag current
  target="$(curl -fsS --max-time 30 -o /dev/null -w '%{redirect_url}' "$REPO_URL/releases/latest")" || fail 'GitHub ist nicht erreichbar'
  tag="${target##*/}"
  [[ "$tag" =~ ^v[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$ ]] || fail 'Kein Release gefunden'
  version="${tag#v}"
  current="$(running_version)"
  if [ -n "$current" ] && [ "$(printf '%s\n%s\n' "$current" "$version" | sort -V | tail -n 1)" = "$current" ]; then
    version="$current"
    report done 'Der Server ist schon auf dem neuesten Stand'
    return
  fi

  report running 'Version wird heruntergeladen'
  tmp="$(mktemp -d)"
  # eigene Kopie: der Arbeitsordner mit eigenen Änderungen bleibt unberührt
  git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$tag" "$REPO_URL.git" "$tmp/src" || fail 'Herunterladen fehlgeschlagen'

  if [ -z "${PULL:-}" ] || ! docker pull --quiet "$IMAGE:$version" > /dev/null; then
    report running 'Version wird gebaut und getestet, das dauert einige Minuten'
    docker build --quiet -t "$IMAGE:$version" "$tmp/src" > /dev/null || fail 'Bauen fehlgeschlagen, der Server läuft unverändert weiter'
  fi

  report running 'Server wird neu gestartet'
  local rollback=''
  if docker image inspect "$IMAGE:latest" > /dev/null 2>&1; then
    docker tag "$IMAGE:latest" "$IMAGE:previous"
    rollback=1
  fi
  docker tag "$IMAGE:$version" "$IMAGE:latest"
  if compose "$tmp/src/docker-compose.yml" && wait_for "$version"; then
    report done 'Update fertig'
    return
  fi
  [ -n "$rollback" ] || fail 'Die neue Version startet nicht'
  docker tag "$IMAGE:previous" "$IMAGE:latest"
  compose "$ROOT/docker-compose.yml" || fail 'Die neue Version startet nicht, die alte auch nicht mehr'
  fail 'Die neue Version startet nicht, die alte läuft wieder'
}

# Wert in .env ergänzen, wenn er dort noch fehlt
env_default() {
  grep -q "^$1=" "$ENV_FILE" || printf '%s=%s\n' "$1" "$2" >> "$ENV_FILE"
}

install_unit() {
  command -v systemctl > /dev/null || { echo 'systemd fehlt. Ohne Dienst: "scripts/update-docker.sh run" von Hand starten.' >&2; exit 1; }
  case "$ROOT" in *[%\"\\]*) echo 'Der Pfad enthält Zeichen, die systemd nicht verträgt.' >&2; exit 1 ;; esac
  local port key value var usual
  read -r var usual <<< "$HOST_PORT"
  touch "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  # Einstellungen des laufenden Containers behalten, auch wenn sie nur beim Start angegeben waren
  port="$(published_port || true)"
  env_default "$var" "${port:-$usual}"
  while IFS='=' read -r key value; do
    [ -n "$key" ] || continue
    case " ${KEEP:-} " in *" $key "*) env_default "$key" "$value" ;; esac
  done < <(docker inspect "$NAME" --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null || true)
  env_default UPDATE_PASSWORD "$(od -An -N9 -tx1 /dev/urandom | tr -d ' \n')"

  mkdir -p "$UNIT_DIR" "$STATUS_DIR"
  cat > "$UNIT_DIR/$UNIT.service" << EOF
[Unit]
Description=$TITLE: Update auf das neueste Release

[Service]
Type=oneshot
ExecStart="$ROOT/scripts/update-docker.sh" run
TimeoutStartSec=45min
EOF
  cat > "$UNIT_DIR/$UNIT.path" << EOF
[Unit]
Description=$TITLE: wartet auf den Update-Knopf

[Path]
PathExists=$ROOT/$REQUEST

[Install]
WantedBy=default.target
EOF
  report ready 'Helfer eingerichtet'
  systemctl --user daemon-reload
  systemctl --user enable --now "$UNIT.path"
  echo
  echo "Passwort für den Update-Knopf: siehe UPDATE_PASSWORD in $ENV_FILE"
  echo 'Damit der Server es kennt, einmal: docker compose up -d'
  if [ "$(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null)" != yes ]; then
    echo 'Damit der Helfer auch ohne Anmeldung läuft: loginctl enable-linger'
  fi
}

uninstall_unit() {
  systemctl --user disable --now "$UNIT.path" || true
  rm -f -- "${UNIT_DIR:?}/${UNIT:?}.path" "${UNIT_DIR:?}/${UNIT:?}.service" "${STATUS_DIR:?}/status.json"
  systemctl --user daemon-reload
}

case "${1:-}" in
  run) run ;;
  install) install_unit ;;
  uninstall) uninstall_unit ;;
  *)
    cat >&2 << EOF
Update-Knopf von $TITLE (Docker)

  scripts/update-docker.sh install     einrichten: Passwort und Port in .env, systemd-Dienst des Benutzers
  scripts/update-docker.sh uninstall   Dienst wieder entfernen
  scripts/update-docker.sh run         jetzt auf das neueste Release aktualisieren (macht auch der Dienst)
EOF
    exit 2
    ;;
esac
