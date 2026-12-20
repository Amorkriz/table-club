#!/usr/bin/env bash
# One manual backup and restore rehearsal for the bundled local PostgreSQL
# layout. Run as root on the database host. Only the throwaway DB is dropped.
set -euo pipefail
umask 077
cd /srv/table-club
[[ $EUID == 0 && -d postgres && -d admin && -d pgsql ]]
bin=$PWD/pgsql/lib/postgresql/16/bin
pg_tool() {
  runuser -u clubdb -- env "LD_LIBRARY_PATH=$PWD/pgsql/lib/x86_64-linux-gnu" \
    PGHOST=/run/table-club-pg PGPORT=5448 "$bin/$1" "${@:2}"
}
install -d -m 0700 admin/backups
out=$(mktemp -d "admin/backups/$(date -u +%Y%m%dT%H%M%SZ).XXXXXX")
pg_tool pg_dump -Fc --no-owner --no-privileges tableclub >"$out/tableclub.partial"
pg_tool pg_restore --list <"$out/tableclub.partial" >/dev/null
mv "$out/tableclub.partial" "$out/tableclub.dump"
(cd "$out" && sha256sum tableclub.dump > SHA256SUMS)
echo "Database archive saved in $out"
temp="tableclub_restore_$(date -u +%s)_$$"
pg_tool createdb -T template0 "$temp"
trap 'pg_tool dropdb "$temp"' EXIT
pg_tool pg_restore --exit-on-error --no-owner --no-privileges -d "$temp" <"$out/tableclub.dump"
pg_tool psql -d "$temp" -X -v ON_ERROR_STOP=1 <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM club_migrations) OR NOT EXISTS (SELECT FROM games)
     OR NOT EXISTS (SELECT FROM achievements) THEN
    RAISE EXCEPTION 'Incomplete restore';
  END IF;
END $$;
SELECT count(*) AS restored_tables FROM pg_tables WHERE schemaname='public';
SELECT count(*) AS restored_games FROM games;
SQL
echo 'Restore verified'
