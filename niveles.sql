-- =========================================================
-- TELEACADEMY - APARTADOS UNIVERSITARIO / PREUNIVERSITARIO
-- Ejecutar UNA vez en Supabase > SQL Editor.
-- Todo lo que ya existe queda como 'universitario'.
-- =========================================================

alter table public.carreras
    add column if not exists nivel text not null default 'universitario';

alter table public.profesores
    add column if not exists nivel text not null default 'universitario';

alter table public.estudiantes
    add column if not exists nivel text not null default 'universitario';

-- Solo se permiten estos dos valores
alter table public.carreras    drop constraint if exists carreras_nivel_check;
alter table public.profesores  drop constraint if exists profesores_nivel_check;
alter table public.estudiantes drop constraint if exists estudiantes_nivel_check;

alter table public.carreras
    add constraint carreras_nivel_check check (nivel in ('universitario', 'preuniversitario'));
alter table public.profesores
    add constraint profesores_nivel_check check (nivel in ('universitario', 'preuniversitario'));
alter table public.estudiantes
    add constraint estudiantes_nivel_check check (nivel in ('universitario', 'preuniversitario'));

-- Refresca el caché de columnas de la API
notify pgrst, 'reload schema';
