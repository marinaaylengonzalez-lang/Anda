#!/usr/bin/env bash
# Arma una base vacía con todas las migraciones y corre las pruebas. Uso: PGHOST=... PGPORT=... PGUSER=postgres bash supabase/pruebas/correr.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
psql -qc "drop database if exists rm_pruebas" -c "create database rm_pruebas" >/dev/null
export PGDATABASE=rm_pruebas PGOPTIONS="-c client_min_messages=warning"
psql -q -v ON_ERROR_STOP=1 -f supabase/pruebas/entorno.sql $(for f in supabase/migrations/0*.sql; do echo -f "$f"; done) >/dev/null
psql -q -v ON_ERROR_STOP=1 -c "insert into auth.users (id, email, raw_user_meta_data) values ('55555555-5555-5555-5555-555555555555', 'dueno@prueba.test', '{\"account_type\":\"alojamiento\",\"full_name\":\"Dueño\",\"establishment_name\":\"Cabañas El Manantial de Iguazu\"}')" -f supabase/datos/el-manantial.sql >/dev/null
PGOPTIONS= psql -qAt -o /dev/null -v ON_ERROR_STOP=1 -f supabase/pruebas/permisos.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  //'
