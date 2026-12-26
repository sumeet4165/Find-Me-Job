#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p runtime/socket
chmod 700 runtime/socket
