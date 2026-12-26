#!/usr/bin/env bash
# Creates the key that signs the Android app and stores it as secrets of the GitHub repo. To be run once.
#
#   scripts/android-key.sh            create the key (~/.config/spidi-race/android.p12) and store it at GitHub
#   scripts/android-key.sh upload     store the existing key at GitHub again
#
# Android installs a new version over the old one only if both are signed with the same key: keep a copy of the
# file and the password in a safe place. Neither of them belongs into the repo.
set -euo pipefail

REPO=defendeggu/spidi-race
KEY=${XDG_CONFIG_HOME:-$HOME/.config}/spidi-race/android.p12

die() { echo "Fehler: $*" >&2; exit 1; }

command -v openssl >/dev/null || die "openssl fehlt."
command -v gh >/dev/null || die "Die GitHub-CLI (gh) fehlt."
gh auth status >/dev/null 2>&1 || die "Zuerst bei GitHub anmelden: gh auth login"

upload() {
  # the values go through stdin, so they do not show up in the list of processes
  base64 -w0 "$KEY" | gh secret set ANDROID_KEYSTORE --repo "$REPO"
  printf %s "$SPIDI_PW" | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO"
  echo
  echo "Fertig. Ab dem nächsten Release liegt eine signierte APK bei."
  echo "Wichtig: $KEY und das Passwort zusätzlich an einem sicheren Ort aufbewahren (z. B. im Passwort-Manager)."
  echo "Ohne sie lassen sich spätere Versionen nicht mehr über die alte installieren."
}

case "${1:-create}" in
  create)
    [ ! -e "$KEY" ] || die "Es gibt schon einen Schlüssel: $KEY (nochmals hochladen: scripts/android-key.sh upload)"
    read -rsp "Neues Passwort für den Schlüssel (mindestens 12 Zeichen): " SPIDI_PW; echo
    [ "${#SPIDI_PW}" -ge 12 ] || die "Das Passwort ist zu kurz."
    read -rsp "Nochmals: " again; echo
    [ "$SPIDI_PW" = "$again" ] || die "Die Passwörter stimmen nicht überein."
    export SPIDI_PW
    umask 077
    mkdir -p "$(dirname "$KEY")"
    tmp=$(mktemp -d "$(dirname "$KEY")/.new-XXXXXX")
    trap 'rm -rf "$tmp"' EXIT
    # valid for 40 years; the name in the certificate is public, so it holds only the project
    openssl req -x509 -newkey rsa:4096 -sha256 -days 14600 -subj "/CN=Spidi Race" -passout env:SPIDI_PW -keyout "$tmp/key" -out "$tmp/cert" 2>/dev/null
    openssl pkcs12 -export -name spidi-race -inkey "$tmp/key" -in "$tmp/cert" -passin env:SPIDI_PW -passout env:SPIDI_PW -out "$tmp/p12"
    mv "$tmp/p12" "$KEY"
    upload
    ;;
  upload)
    [ -e "$KEY" ] || die "Es gibt noch keinen Schlüssel: scripts/android-key.sh"
    read -rsp "Passwort des Schlüssels: " SPIDI_PW; echo
    export SPIDI_PW
    openssl pkcs12 -in "$KEY" -passin env:SPIDI_PW -noout 2>/dev/null || die "Das Passwort stimmt nicht."
    upload
    ;;
  *) die "Unbekannter Befehl: $1 (create oder upload)" ;;
esac
