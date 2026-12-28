#!/bin/sh
# End-to-end check of the Compose stack. Run from backend/ with a filled-in .env:
#   sh scripts/smoke.sh
# Builds the API image, starts the stack, and checks creation, redirects, deletion,
# a Redis outage and graceful shutdown. Containers are left running; stop them with
# `docker compose down` (add -v to also delete the volumes).
set -eu

BASE=${SMOKE_BASE_URL:-http://127.0.0.1:8000}
API=urlShortener

step() { printf '\n== %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }
json_field() { sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p"; }
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
expect_status() {
    want=$1; shift
    got=$(status "$@")
    [ "$got" = "$want" ] || fail "expected HTTP $want, got $got for: $*"
    echo "HTTP $got  $*"
}
post_json() { curl -s -X POST "$BASE$1" -H 'Content-Type: application/json' -d "$2"; }
db_hits() {
    docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT hit_count FROM urls WHERE short_code = '"'$1'"'"'
}

[ -f .env ] || fail "backend/.env is missing (cp .env.example .env and set DB_PASSWORD)"

step "Build and start the stack, waiting for health checks"
docker compose up -d --build --wait
docker compose ps

step "Health and readiness"
expect_status 200 "$BASE/health"
expect_status 200 "$BASE/ready"

step "Create links"
created=$(post_json /shorten '{"longUrl":"https://example.com/smoke"}')
code=$(printf '%s' "$created" | json_field shortCode)
token=$(printf '%s' "$created" | json_field managementToken)
[ -n "$code" ] && [ -n "$token" ] || fail "unexpected create response: $created"
echo "created $code"
custom="smoke$(date +%s)"
expect_status 201 -X POST "$BASE/custom" -H 'Content-Type: application/json' -d "{\"longUrl\":\"https://example.com/custom\",\"customCode\":\"$custom\"}"
expect_status 409 -X POST "$BASE/custom" -H 'Content-Type: application/json' -d "{\"longUrl\":\"https://example.com/custom\",\"customCode\":\"$custom\"}"
expect_status 400 -X POST "$BASE/custom" -H 'Content-Type: application/json' -d '{"longUrl":"https://example.com","customCode":"health"}'

step "Redirect on a cold and a warm cache"
expect_status 302 "$BASE/$code"
expect_status 302 "$BASE/$code"

step "Redirect while Redis is stopped"
docker compose stop redis
expect_status 302 "$BASE/$code"
curl -s "$BASE/ready"; echo
docker compose start redis
docker compose up -d --wait redis

step "Graceful shutdown flushes pending hits to PostgreSQL"
expect_status 302 "$BASE/$code"
docker compose stop "$API"
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$API")
docker compose logs --no-log-prefix "$API" | grep -q "Shutdown complete, exit code 0" || fail "no clean shutdown in the API logs"
[ "$exit_code" = "0" ] || fail "API exited with code $exit_code"
hits=$(db_hits "$code")
echo "exit code $exit_code, hit_count in PostgreSQL: $hits"
[ "$hits" -ge 4 ] || fail "expected at least 4 hits in PostgreSQL, got $hits"

step "Restart: migrations are already applied"
restarted_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
docker compose up -d --wait "$API"
docker compose logs --no-log-prefix --since "$restarted_at" "$API" | grep -q "Applying:" && fail "migrations were applied again"
echo "no migrations re-applied"

step "Deletion requires the management token"
expect_status 401 -X POST "$BASE/delete" -H 'Content-Type: application/json' -d "{\"shortCode\":\"$code\"}"
expect_status 403 -X POST "$BASE/delete" -H 'Content-Type: application/json' -H 'Authorization: Bearer wrong-token' -d "{\"shortCode\":\"$code\"}"
expect_status 200 -X POST "$BASE/delete" -H 'Content-Type: application/json' -H "Authorization: Bearer $token" -d "{\"shortCode\":\"$code\"}"
expect_status 404 "$BASE/$code"

step "PostgreSQL and Redis are not published on the host"
if docker compose port postgres 5432 >/dev/null 2>&1 || docker compose port redis 6379 >/dev/null 2>&1; then
    fail "a data store port is published"
fi
echo "no host ports for postgres or redis"

printf '\nSmoke test passed.\n'
