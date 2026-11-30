/**
 * supabaseConfig.ts — las dos variables del proyecto de Supabase, en un módulo plano
 * que pueden importar el servidor, el navegador y proxy.ts.
 *
 * Son públicas (NEXT_PUBLIC_): la clave "publishable" está pensada para ir en el
 * navegador. Se acepta también el nombre viejo, ANON_KEY, de proyectos anteriores.
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Si /tablero pide entrar con correo y contraseña. En Vercel, siempre. En local, en
 * cuanto `.env.local` tenga las dos variables de Supabase; TABLERO_LOGIN=0 lo apaga y
 * TABLERO_LOGIN=1 lo fuerza. Lo usan acceso.ts y proxy.ts.
 */
export function loginExigido(): boolean {
  if (process.env.VERCEL) return true;
  if (process.env.TABLERO_LOGIN === "0") return false;
  return process.env.TABLERO_LOGIN === "1" || Boolean(SUPABASE_URL && SUPABASE_CLAVE);
}
