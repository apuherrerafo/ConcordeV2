/**
 * /api/tablero/usuarios — las cuentas del tablero. Solo para quien tiene rol de admin.
 *
 *  GET     la lista de cuentas
 *  POST    crea una: { nombre, correo, admin } → devuelve su contraseña temporal
 *  PATCH   le pone una contraseña temporal nueva: { id }
 *  DELETE  la quita: { id }
 *
 * Las cuentas viven en Supabase Auth, en el mismo proyecto que los datos. No se manda
 * ningún correo: quien crea la cuenta ve la contraseña temporal una sola vez y se la
 * pasa a la persona, que puede cambiarla al entrar.
 *
 * Crear una cuenta también la agrega a las personas del tablero, así se le puede
 * asignar una tarjeta antes de que entre por primera vez.
 */

import { randomInt } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { quienEntra } from "@/app/_lib/acceso";
import { clienteAdmin, hayAdmin } from "@/app/_lib/supabaseAdmin";
import { leerPersona, type Persona } from "@/app/tablero/tableroData";
import { cambiar } from "../libro";

export const dynamic = "force-dynamic";

export interface Cuenta {
  id: string;
  correo: string;
  nombre: string;
  admin: boolean;
  /** Fecha y hora ISO de su última entrada; vacío si todavía no entró. */
  ultimaEntrada: string;
}

const CORREO = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,}$/;
/** Sin 0/O, 1/l/I: una contraseña temporal se dicta o se copia a mano. */
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";

function claveTemporal(): string {
  const grupo = (): string => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  return `${grupo()}-${grupo()}-${grupo()}`;
}

function aCuenta(u: User): Cuenta {
  const correo = (u.email ?? "").toLowerCase();
  const nombre = typeof u.user_metadata?.full_name === "string" ? u.user_metadata.full_name : correo.split("@")[0];
  return { id: u.id, correo, nombre, admin: u.app_metadata?.rol === "admin", ultimaEntrada: u.last_sign_in_at ?? "" };
}

function rechazo(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}

/** Quién pide, si es admin; si no, la respuesta de rechazo. */
async function soloAdmin(): Promise<{ yo: Persona } | { rechazo: Response }> {
  const acceso = await quienEntra();
  if (acceso.tipo !== "sesion") return { rechazo: rechazo(acceso.tipo === "local" ? "en local sin login no hay cuentas" : "hay que entrar de nuevo", 401) };
  if (!acceso.admin) return { rechazo: rechazo("solo un admin puede ver o cambiar las cuentas", 403) };
  if (!hayAdmin()) return { rechazo: rechazo("falta SUPABASE_SECRET_KEY en el servidor", 503) };
  return { yo: acceso.yo };
}

async function cuerpo(req: Request): Promise<Record<string, unknown>> {
  const v: unknown = await req.json().catch(() => null);
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}

export async function GET(): Promise<Response> {
  const quien = await soloAdmin();
  if ("rechazo" in quien) return quien.rechazo;
  const { data, error } = await clienteAdmin().auth.admin.listUsers({ page: 1, perPage: 200 });
  if (error) return rechazo(error.message, 500);
  const cuentas = data.users.map(aCuenta).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return Response.json({ ok: true, cuentas });
}

export async function POST(req: Request): Promise<Response> {
  const quien = await soloAdmin();
  if ("rechazo" in quien) return quien.rechazo;
  const datos = await cuerpo(req);
  const correo = typeof datos.correo === "string" ? datos.correo.trim().toLowerCase() : "";
  const persona = leerPersona({ id: correo, nombre: datos.nombre });
  if (!CORREO.test(correo) || !persona) return rechazo("falta el nombre o el correo no es válido", 400);

  const clave = claveTemporal();
  const { data, error } = await clienteAdmin().auth.admin.createUser({
    email: correo,
    password: clave,
    // Ya confirmado: no se manda correo de verificación.
    email_confirm: true,
    user_metadata: { full_name: persona.nombre },
    app_metadata: { rol: datos.admin === true ? "admin" : "miembro" },
  });
  if (error || !data.user) return rechazo(error?.code === "email_exists" ? "ya hay una cuenta con ese correo" : (error?.message ?? "no se pudo crear"), 400);

  // Queda entre las personas del tablero desde ya. Si esto falla, la cuenta igual existe
  // y la persona aparecerá sola la primera vez que entre.
  await cambiar((todo) => ({ ...todo, datos: { ...todo.datos, personas: { ...todo.datos.personas, [persona.id]: persona } } })).catch(() => null);
  return Response.json({ ok: true, cuenta: aCuenta(data.user), clave });
}

export async function PATCH(req: Request): Promise<Response> {
  const quien = await soloAdmin();
  if ("rechazo" in quien) return quien.rechazo;
  const { id } = await cuerpo(req);
  if (typeof id !== "string" || !id) return rechazo("falta la cuenta", 400);
  const clave = claveTemporal();
  const { error } = await clienteAdmin().auth.admin.updateUserById(id, { password: clave });
  if (error) return rechazo(error.message, 400);
  return Response.json({ ok: true, clave });
}

export async function DELETE(req: Request): Promise<Response> {
  const quien = await soloAdmin();
  if ("rechazo" in quien) return quien.rechazo;
  const { id } = await cuerpo(req);
  if (typeof id !== "string" || !id) return rechazo("falta la cuenta", 400);

  const admin = clienteAdmin().auth.admin;
  const { data, error: noEsta } = await admin.getUserById(id);
  if (noEsta || !data.user) return rechazo("esa cuenta ya no existe", 404);
  const correo = (data.user.email ?? "").toLowerCase();
  // Nadie se quita a sí mismo: el tablero no puede quedarse sin quien cree cuentas.
  if (correo === quien.yo.id) return rechazo("no puedes quitar tu propia cuenta", 400);

  const { error } = await admin.deleteUser(id);
  if (error) return rechazo(error.message, 400);
  // Sale de la lista de personas: ya no se le puede asignar nada. Lo que hizo queda en el historial.
  await cambiar((todo) => {
    if (!(correo in todo.datos.personas)) return todo;
    const { [correo]: _fuera, ...personas } = todo.datos.personas;
    void _fuera;
    return { ...todo, datos: { ...todo.datos, personas } };
  }).catch(() => null);
  return Response.json({ ok: true });
}
