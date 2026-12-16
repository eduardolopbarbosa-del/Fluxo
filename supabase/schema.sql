-- Fluxo: rode este arquivo inteiro uma vez no Supabase (SQL Editor > New query > Run).

-- 1) Chaves do Pierre (criptografadas). SEM políticas de acesso:
--    o navegador não lê nem grava nada aqui; só o servidor (service role) acessa.
create table if not exists public.pierre_keys (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  key_enc text not null,
  key_last4 text not null,
  bank text not null default 'Banco',
  created_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.pierre_keys enable row level security;
revoke all on public.pierre_keys from anon, authenticated;

-- 2) Configurações de cada pessoa (contas fixas, planejamento, regras, tema...).
--    Cada um só vê e altera a própria linha.
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;

drop policy if exists "dono le" on public.user_settings;
drop policy if exists "dono cria" on public.user_settings;
drop policy if exists "dono altera" on public.user_settings;
drop policy if exists "dono apaga" on public.user_settings;
create policy "dono le"     on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria"   on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga"  on public.user_settings for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) Cache dos dados do Pierre por usuário (para o app abrir rápido). Só o servidor acessa.
create table if not exists public.user_cache (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.user_cache enable row level security;
revoke all on public.user_cache from anon, authenticated;
