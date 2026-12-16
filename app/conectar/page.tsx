import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { keyMeta } from "@/lib/meta";
import ConectarForm from "./form";


export default function Conectar() {
  return <Suspense fallback={<main className="wrap" />}><Inner /></Suspense>;
}

async function Inner() {
  const user = await getUser();
  if (!user) redirect("/login");
  return <ConectarForm atual={await keyMeta(user.id)} />;
}
