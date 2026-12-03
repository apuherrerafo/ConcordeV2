/**
 * acceso.ts — quién está entrando al tablero. Solo servidor.
 *
 * El login es de correo y contraseña, con Supabase Auth. Las cuentas no se crean
 * solas: las crea alguien con rol de admin desde el propio tablero (o el primer admin,
 * con `node scripts/tablero-admin.mjs`). El registro abierto está apagado en el
 * proyecto, así que solo entra quien tiene cuenta.
 *
 *  - En Vercel el login es obligatorio. Sin las variables de Supabase el tablero no abre.
 *  - En local también se pide en cuanto `.env.local` tiene esas variables. Sin ellas, o
 *    con TABLERO_LOGIN=0, la persona es el usuario de la computadora.
 *
 * Solo /tablero y /api/tablero pasan por aquí. El resto de Concorde no pide login.
 *
 * De los tokens se encarga Supabase: al entrar deja en cookies un token de acceso que
 * dura una hora y otro de renovación; proxy.ts cambia el de acceso por uno nuevo antes
 * de que venza. Aquí se verifica con `getClaims()`, que comprueba la firma del token;
 * `getSession()` no sirve para decidir nada en el servidor porque lee la cookie sin
 * verificarla.
 *
 * El rol viaja en `app_metadata.rol`: esa parte del token solo la cambia el servidor
 * con la clave secreta, la persona no puede tocarla.
 */

import os from "node:os";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { leerPersona, type Persona } from "@/app/tablero/tableroData";
import { hayAdmin } from "./supabaseAdmin";
import { SUPABASE_CLAVE, SUPABASE_URL, loginExigido } from "./supabaseConfig";

export type Acceso =
  | { tipo: "local"; yo: Persona }
  | { tipo: "sesion"; yo: Persona; admin: boolean }
  | { tipo: "sin-sesion" }
  | { tipo: "sin-configurar" };

/** En Vercel hace falta también la clave secreta: sin ella los datos no irían a Supabase. */
export function loginConfigurado(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_CLAVE && (hayAdmin() || !process.env.VERCEL));
}

/** Cliente de Supabase para Server Components y Route Handlers. Uno por petición. */
export async function clienteServidor(): Promise<ReturnType<typeof createServerClient>> {
  const almacen = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_CLAVE, {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(lista) {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies: las renueva proxy.ts.
        }
      },
    },
  });
}

function personaLocal(): Persona {
  let usuario = "local";
  try {
    usuario = process.env.TABLERO_USUARIO || os.userInfo().username || "local";
  } catch {
    // Sin usuario del sistema: queda "local".
  }
  const id = usuario.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "local";
  return { id, nombre: usuario.charAt(0).toUpperCase() + usuario.slice(1).toLowerCase() };
}

function textoDe(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export async function quienEntra(): Promise<Acceso> {
  if (!loginExigido()) return { tipo: "local", yo: personaLocal() };
  if (!loginConfigurado()) return { tipo: "sin-configurar" };

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const correo = textoDe(claims?.email).toLowerCase();
  if (error || !claims || !correo) return { tipo: "sin-sesion" };

  const meta: Record<string, unknown> = claims.user_metadata ?? {};
  const app: Record<string, unknown> = claims.app_metadata ?? {};
  const yo = leerPersona({ id: correo, nombre: textoDe(meta.full_name) || correo.split("@")[0] });
  return yo ? { tipo: "sesion", yo, admin: app.rol === "admin" } : { tipo: "sin-sesion" };
}
