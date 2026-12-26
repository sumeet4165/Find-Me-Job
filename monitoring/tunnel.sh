#!/bin/sh
set -eu
: "${EYE_REMOTE_DIR:?Set EYE_REMOTE_DIR to the absolute FindMeJob deployment directory on Azure}"
case "$EYE_REMOTE_DIR" in /*) ;; *) exit 1;; esac
case "$EYE_REMOTE_DIR" in *[!a-zA-Z0-9_./-]*) exit 1;; esac
curl -fsS http://127.0.0.1:8181/api/health
sock="$EYE_REMOTE_DIR/monitoring/runtime/socket/eye.sock"
host=azureuser@findmejob-4165.koreacentral.cloudapp.azure.com
key="$HOME/.ssh/findmejob-azure"
ssh -i "$key" "$host" "test -d '$EYE_REMOTE_DIR/monitoring/runtime/socket' && if test -S '$sock'; then unlink '$sock'; fi"
exec ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=20 -o ServerAliveCountMax=3 -i "$key" -R "$sock:127.0.0.1:4318" "$host"
