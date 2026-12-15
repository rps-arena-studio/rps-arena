#!/usr/bin/env bash
# Teste les migrations SQL (supabase/migrations) sur un Postgres local jetable :
# imitation de Supabase (supabase/tests/setup.sql), migrations, puis supabase/tests/*.test.sql.
# Usage : npm run test:db   (il faut Postgres installé : présent sur les machines de la CI GitHub)
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "Postgres introuvable (PG_BIN)"; exit 1; }
DIR="$(mktemp -d)"
PORT="${PG_PORT:-54329}"
RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(su postgres -s /bin/bash -c); fi
run() { if [ ${#RUN[@]} -gt 0 ]; then "${RUN[@]}" "$*"; else bash -c "$*"; fi; }
cleanup() { run "'$BIN/pg_ctl' -D '$DIR/data' -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT
run "'$BIN/initdb' -D '$DIR/data' -U postgres -A trust --locale=C.UTF-8 -E UTF8" >/dev/null
run "'$BIN/pg_ctl' -D '$DIR/data' -o '-p $PORT -k $DIR -c listen_addresses=' -l '$DIR/log' -w start" >/dev/null
PSQL=(psql -h "$DIR" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
PGOPTIONS="-c client_min_messages=error" "${PSQL[@]}" -f supabase/tests/setup.sql
for f in supabase/migrations/*.sql; do echo "migration $f"; "${PSQL[@]}" -f "$f"; done
for f in supabase/tests/*.test.sql; do echo "tests $f"; "${PSQL[@]}" -o /dev/null -f "$f"; done
echo "Base de données : tous les tests passent."
