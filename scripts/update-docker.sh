#!/usr/bin/env bash
# Update-Knopf der Docker-Version: install, run oder uninstall. Der Ablauf ist in allen Spidi-Spielen gleich
# und kommt aus dem Spidi Kit (scripts/kit/update-docker.sh), hier stehen nur die Werte dieses Spiels.
set -euo pipefail

TITLE='Spidi Race'
NAME=spidi-race
PORT=8090
HOST_PORT='SPIDI_PORT 8090'
KEEP='LAN_ONLY'
# jedes Release bringt ein fertiges Image mit, auch für den Raspberry Pi
IMAGE=ghcr.io/defendeggu/spidi-race
PULL=1
export SPIDI_IMAGE="$IMAGE:latest"

. "$(dirname "${BASH_SOURCE[0]}")/kit/update-docker.sh"
