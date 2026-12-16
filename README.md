# Fluxo

App de finanças pessoais conectado ao banco via Pierre (Open Finance). Cada pessoa tem sua conta e liga a própria chave do Pierre.

## Stack
- Next.js 16 (App Router) no Vercel
- Supabase: login (e-mail e senha) e banco de dados com RLS
- Chaves do Pierre criptografadas com AES-256-GCM; só o servidor descriptografa

## Segurança
- `pierre_keys`: RLS ligado e **sem políticas**. O navegador não lê nem grava; só o servidor (service role) acessa, sempre filtrando pelo usuário validado em `auth.getUser()`.
- `user_settings`: cada usuário só lê e altera a própria linha (políticas por `auth.uid()`).
- APIs exigem login e recusam POST/DELETE vindos de outro site.
- Excluir a conta apaga chaves e configurações (`on delete cascade`).

## Configuração
1. Supabase > SQL Editor: rode `supabase/schema.sql`.
2. Supabase > Authentication > URL Configuration: Site URL = URL do Vercel; Redirect URLs = `https://SEU-SITE.vercel.app/auth/callback`.
3. Vercel > Settings > Environment Variables: as quatro de `.env.example`.
4. Deploy.
