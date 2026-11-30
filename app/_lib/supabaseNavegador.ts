"use client";

/**
 * supabaseNavegador.ts — entrar, salir y cambiar la contraseña desde el navegador.
 *
 * El cliente de @supabase/ssr guarda la sesión en cookies, así el servidor la ve en la
 * siguiente petición. Cada función devuelve `null` si salió bien o el motivo si no.
 */

import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_CLAVE, SUPABASE_URL } from "./supabaseConfig";

function cliente(): ReturnType<typeof createBrowserClient> {
  return createBrowserClient(SUPABASE_URL, SUPABASE_CLAVE);
}

export async function entrar(correo: string, clave: string): Promise<string | null> {
  const { error } = await cliente().auth.signInWithPassword({ email: correo, password: clave });
  if (!error) return null;
  // Supabase no dice si falló el correo o la contraseña, y así debe ser.
  return error.code === "invalid_credentials" ? "Correo o contraseña incorrectos." : `No se pudo entrar (${error.message}).`;
}

export async function salir(): Promise<void> {
  await cliente().auth.signOut();
}

export async function cambiarClave(nueva: string): Promise<string | null> {
  const { error } = await cliente().auth.updateUser({ password: nueva });
  return error ? error.message : null;
}
