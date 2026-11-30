-- Donde guardan sus datos /tablero y /polish en producción.
-- Se corre UNA vez en el proyecto de Supabase: SQL Editor → pegar → Run.
--
-- Una fila por archivo:
--   polish/tablero.json   pases, pesos, responsables, notas, personas y tarjetas propias
--   polish/estados.json   el estado de cada ticket de polish
--
-- `version` sube en uno con cada guardado. El servidor solo escribe si la fila sigue
-- en la versión que leyó: así dos personas guardando a la vez no se pisan.

create table if not exists public.tablero_archivos (
  nombre      text primary key,
  contenido   jsonb not null,
  version     bigint not null default 1,
  actualizado timestamptz not null default now()
);

-- RLS activado y ninguna política: con la clave pública (la del navegador) no se puede
-- leer ni escribir esta tabla. Solo entra el servidor de Concorde, con la clave secreta.
alter table public.tablero_archivos enable row level security;
