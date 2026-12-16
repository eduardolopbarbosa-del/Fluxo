-- Etapa 2: rode uma vez no Supabase (SQL Editor > New query > Run).
-- Cache dos dados do Pierre por usuário (para o app abrir rápido). Só o servidor acessa.
create table if not exists public.user_cache (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.user_cache enable row level security;
revoke all on public.user_cache from anon, authenticated;
