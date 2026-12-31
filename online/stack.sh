#!/bin/bash
# For tests only: PostgreSQL 55432, sign-in server 9999, data server 3000, and fake.js on 8000 and 9100. The paths are from one test machine.
cd /tmp/sb; PG=/usr/lib/postgresql/16/bin; S=super-secret-jwt-token-for-local-tests-only-0123456789
if [ ! -d pg ]; then mkdir pg; chown postgres pg; su postgres -c "$PG/initdb -D /tmp/sb/pg -A trust -E UTF8 --locale=C.UTF-8 >/dev/null"; fi
chmod 755 /tmp/sb; su postgres -c "$PG/pg_ctl -D /tmp/sb/pg -o '-p 55432 -k /tmp' -l /tmp/sb/pg/log -w start" >/dev/null
P="psql -h /tmp -p 55432 -U postgres -v ON_ERROR_STOP=1 -q"
$P -tc "select 1 from pg_roles where rolname='anon'" | grep -q 1 || $P <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role supabase_auth_admin login createrole noinherit; create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create schema auth authorization supabase_auth_admin; grant usage on schema auth to anon, authenticated, service_role; grant all on schema auth to postgres;
grant create on database postgres to supabase_auth_admin; alter role supabase_auth_admin set search_path='auth';
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
SQL
cat > auth.env <<X
GOTRUE_JWT_SECRET=$S
GOTRUE_JWT_EXP=3600
GOTRUE_JWT_AUD=authenticated
GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_DB_DRIVER=postgres
DB_NAMESPACE=auth
DATABASE_URL=postgres://supabase_auth_admin@localhost:55432/postgres
API_EXTERNAL_URL=http://localhost:8000/auth/v1
GOTRUE_API_HOST=localhost
PORT=9999
GOTRUE_SITE_URL=http://localhost:8080/
GOTRUE_URI_ALLOW_LIST=http://localhost:8080/**
GOTRUE_MAILER_AUTOCONFIRM=true
GOTRUE_EXTERNAL_EMAIL_ENABLED=true
GOTRUE_EXTERNAL_GITHUB_ENABLED=true
GOTRUE_EXTERNAL_GITHUB_CLIENT_ID=x
GOTRUE_EXTERNAL_GITHUB_SECRET=y
GOTRUE_EXTERNAL_GITHUB_URL=http://localhost:9100
GOTRUE_EXTERNAL_GITHUB_REDIRECT_URI=http://localhost:8000/auth/v1/callback
GOTRUE_DB_MIGRATIONS_PATH=/tmp/sb/authsrc/migrations
GOTRUE_RATE_LIMIT_HEADER=
X
set -a; . ./auth.env; set +a
./gotrue migrate > migrate.log 2>&1 || tail -3 migrate.log
nohup node /home/user/blue-max/online/fake.js > fake.log 2>&1 &
nohup ./gotrue serve > auth.log 2>&1 &
PGRST_DB_URI="postgres://authenticator@localhost:55432/postgres" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$S PGRST_SERVER_PORT=3000 nohup /nix/store/00vf0*/bin/postgrest > rest.log 2>&1 &
sleep 2; $P -f /home/user/blue-max/online/setup.sql; tail -2 auth.log rest.log | cut -c1-250
