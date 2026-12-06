-- Additive owner-only workspace. No live client activation or customer actions.
create table if not exists public.calvren_setup_plans (
 id uuid primary key,
 revision integer not null default 1 check (revision >= 1),
 scope jsonb not null check (jsonb_typeof(scope) = 'object' and octet_length(scope::text) <= 16000),
 completed jsonb not null default '[]'::jsonb check (jsonb_typeof(completed) = 'array' and octet_length(completed::text) <= 8000),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.calvren_setup_plans enable row level security;
revoke all on public.calvren_setup_plans from public, anon, authenticated;
grant select, insert, update on public.calvren_setup_plans to service_role;
create index if not exists calvren_setup_plans_active_updated_idx on public.calvren_setup_plans (updated_at desc) where archived = false;
