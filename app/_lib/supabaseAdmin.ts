/**
 * supabaseAdmin.ts — Supabase con la clave secreta. Solo servidor.
 *
 * Con esta clave se puede todo: leer y guardar la tabla del tablero (que está cerrada
 * para el navegador) y crear, cambiar o borrar usuarios. Por eso SUPABASE_SECRET_KEY no
 * lleva NEXT_PUBLIC_ y este archivo nunca debe importarse desde un componente cliente.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./supabaseConfig";

export function claveSecreta(): string {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
}

export function hayAdmin(): boolean {
  return Boolean(SUPABASE_URL && claveSecreta());
}

let cliente: SupabaseClient | null = null;

export function clienteAdmin(): SupabaseClient {
  // Sin sesión que guardar ni renovar: es el servidor hablando con su clave secreta.
  cliente ??= createClient(SUPABASE_URL, claveSecreta(), { auth: { persistSession: false, autoRefreshToken: false } });
  return cliente;
}
