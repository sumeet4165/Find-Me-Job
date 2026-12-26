#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -f .env ]; then
  (umask 077
   printf 'POSTGRES_PASSWORD=%s\nJWT_SECRET=%s\nGEMINI_API_KEY=\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > .env)
fi
if [ "$(uname)" = Darwin ] && [ -z "${JAVA_HOME:-}" ]; then
  JAVA_HOME=$(/usr/libexec/java_home -F -v 21 2>/dev/null || /usr/libexec/java_home -F -v 22)
  export JAVA_HOME
fi
node scripts/databases.mjs --keys-only
docker compose config -q
docker compose up -d --wait postgres
node scripts/databases.mjs
# Only the Maven application-context test needs these two variables.
POSTGRES_PASSWORD=$(sed -n 's/^POSTGRES_PASSWORD=//p' .env)
JWT_SECRET=$(sed -n 's/^JWT_SECRET=//p' .env)
POSTGRES_PASSWORD="$POSTGRES_PASSWORD" JWT_SECRET="$JWT_SECRET" mvn -B package
# The user-service context test can create users and users_seq as postgres.
node scripts/databases.mjs
(cd web && npm ci && npm run build)
docker compose build
docker compose up -d
echo 'Waiting for Eureka registration and gateway routes...'
for path in jobs companies metadata; do
  curl -fs --retry 45 --retry-delay 4 --retry-all-errors --max-time 12 "http://127.0.0.1:5173/api/$path" >/dev/null
done
echo 'Find Me Job is ready at http://localhost:5173'
