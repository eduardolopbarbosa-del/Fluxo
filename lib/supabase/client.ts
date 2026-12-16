import { createBrowserClient } from "@supabase/ssr";

// Cliente do navegador: usa só a chave pública (publishable/anon).
export const supabaseBrowser = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
