#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p runtime/socket
chmod 700 runtime/socket
file=runtime/agent.jar
hash=d94e9fc648cab37e540571352937acc06b8014182ddbd2d93a6c08641c84e48e
check() {
  if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | grep -q "^$hash "
}
if ! check "$file" 2>/dev/null; then
  curl -fsSL https://repo.maven.apache.org/maven2/io/opentelemetry/javaagent/opentelemetry-javaagent/2.20.1/opentelemetry-javaagent-2.20.1.jar -o "$file.tmp"
  check "$file.tmp"
  chmod 644 "$file.tmp"
  mv "$file.tmp" "$file"
fi
