/**
 * proxy.ts — mantiene viva la sesión del tablero (antes este archivo se llamaba middleware.ts).
 *
 * El token de Supabase dura una hora. Un Server Component no puede escribir cookies,
 * así que el refresco se hace aquí, antes de que la página o la ruta se ejecuten:
 * `getClaims()` renueva el token si está por vencer y las cookies nuevas viajan en la
 * respuesta.
 *
 * Solo corre en las rutas del tablero, y no hace nada donde el login está apagado o
 * sin configurar.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_CLAVE, SUPABASE_URL, loginExigido } from "@/app/_lib/supabaseConfig";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (!loginExigido() || !SUPABASE_URL || !SUPABASE_CLAVE) return NextResponse.next({ request });

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CLAVE, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista, cabeceras) {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
        // Cache-Control y compañía: una respuesta que trae cookies de sesión no se guarda en caché.
        for (const [clave, valor] of Object.entries(cabeceras ?? {})) respuesta.headers.set(clave, valor);
      },
    },
  });
  await supabase.auth.getClaims();
  return respuesta;
}

export const config = {
  matcher: ["/tablero/:path*", "/api/tablero/:path*"],
};
