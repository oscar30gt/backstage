#!/bin/sh
# Builds the local database of the Docker setup (see compose.yaml), following README.md.
# Runs once, when the db volume is created, with database/src mounted at /sql and database/data at /data.
#
# Its own database (backstage), so PostGIS goes into the extensions schema as in Supabase.
# Only sisinf_dev is created, filled with the CSV files; the API connects as backstage_dev.

set -e

psql -v ON_ERROR_STOP=1 -U postgres -c "CREATE DATABASE backstage"

run() { psql -v ON_ERROR_STOP=1 -U postgres -d backstage "$@"; }

run -f /sql/init/roles.sql -c "ALTER ROLE backstage_dev PASSWORD 'backstage'" -f /sql/init/schemas.sql
cd /data # data.sql reads the CSV files from the current folder
run -c "SET search_path TO sisinf_dev, extensions" -f /sql/ddl.sql -f /sql/genre_affinity.sql -f /sql/data.sql
