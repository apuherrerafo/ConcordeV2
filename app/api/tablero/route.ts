/**
 * /api/tablero — lee y cambia el tablero /tablero.
 *
 * Quién puede hacerlo lo decide app/_lib/acceso.ts: hace falta haber entrado (en local
 * sin Supabase no hay login). Quién hace cada cambio sale de la sesión, no de lo que
 * mande el navegador.
 *
 * Cada POST trae UN cambio (ver `Op` en app/tablero/tableroData.ts) y se guarda con
 * `cambiar` (libro.ts).
 */

import { hayAlmacen } from "@/app/api/almacen";
import { quienEntra } from "@/app/_lib/acceso";
import { aplicar, leerOp, type Persona } from "@/app/tablero/tableroData";
import { NoSeGuardo, POLISH, cambiar, leerTodo } from "./libro";

export const dynamic = "force-dynamic";

function mensaje(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** La persona que hace la petición, o la respuesta de rechazo que corresponde. */
async function identificar(): Promise<{ yo: Persona } | { rechazo: Response }> {
  const acceso = await quienEntra();
  if (acceso.tipo === "local" || acceso.tipo === "sesion") return { yo: acceso.yo };
  if (acceso.tipo === "sin-configurar") return { rechazo: Response.json({ ok: false, error: "el login no está configurado" }, { status: 503 }) };
  return { rechazo: Response.json({ ok: false, error: "hay que entrar de nuevo" }, { status: 401 }) };
}

export async function GET(): Promise<Response> {
  const quien = await identificar();
  if ("rechazo" in quien) return quien.rechazo;
  if (!hayAlmacen()) return Response.json({ ok: false, error: "no hay almacén conectado" }, { status: 503 });
  try {
    return Response.json({ ok: true, ...(await leerTodo()) });
  } catch (e) {
    return Response.json({ ok: false, error: mensaje(e) }, { status: 500 });
  }
}

export async function POST(req: Request): Promise<Response> {
  const quien = await identificar();
  if ("rechazo" in quien) return quien.rechazo;
  const op = leerOp(
    await req.json().catch(function sinCuerpo() {
      return null;
    }),
  );
  if (!op) return Response.json({ ok: false, error: "cambio no válido" }, { status: 400 });
  if (!hayAlmacen()) return Response.json({ ok: false, error: "no hay almacén conectado" }, { status: 503 });

  try {
    const ahora = new Date().toISOString();
    const todo = await cambiar((actual) => aplicar(actual, op, { polish: POLISH, yo: quien.yo, ahora }));
    return Response.json({ ok: true, ...todo });
  } catch (e) {
    return Response.json({ ok: false, error: mensaje(e) }, { status: e instanceof NoSeGuardo ? 409 : 500 });
  }
}
