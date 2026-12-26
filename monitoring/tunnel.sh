#!/bin/sh
set -eu
host=azureuser@52.141.4.148
key="$HOME/.ssh/findmejob-azure"
control="$HOME/.ssh/fmj-eye-control"
sock=/home/azureuser/portal/monitoring/runtime/socket/eye.sock
case "${1:-start}" in
  stop) exec ssh -S "$control" -O exit "$host" ;;
  status) exec ssh -S "$control" -O check "$host" ;;
  start) ;;
  *) echo 'Use start, status or stop' >&2; exit 2 ;;
esac
curl -fsS http://127.0.0.1:8181/api/health
echo
if ssh -S "$control" -O check "$host" 2>/dev/null; then
  echo 'Tunnel already running'
  exit 0
fi
ssh -i "$key" "$host" "test -d /home/azureuser/portal/monitoring/runtime/socket && if test -S '$sock'; then unlink '$sock'; fi"
exec ssh -fNM -S "$control" -o ExitOnForwardFailure=yes -o ServerAliveInterval=20 -o ServerAliveCountMax=3 -i "$key" -R "$sock:127.0.0.1:4318" "$host"
