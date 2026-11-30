/**
 * almacen.ts — dónde guardan sus JSON los tableros (/api/polish y /api/tablero).
 *
 *  - En Vercel: Supabase, en la tabla `tablero_archivos` (una fila por archivo, el
 *    contenido en una columna jsonb). La tabla se crea con supabase/tablero.sql.
 *  - En Vercel sin Supabase conectado: Vercel Blob, como antes. Es lo que sigue usando
 *    /polish hasta que se conecte Supabase.
 *  - En local (`npm run dev`): un archivo en `.datos-locales/` dentro del proyecto,
 *    ignorado por git. Así lo que se prueba en la laptop nunca toca producción.
 *    Para probar contra Supabase desde local: TABLERO_DATOS=supabase.
 *
 * La tabla tiene RLS activado y ninguna política: solo entra este servidor, con la
 * clave secreta (SUPABASE_SECRET_KEY). Esa clave nunca va al navegador. Quién puede
 * leer o cambiar algo lo decide cada ruta antes de llegar aquí.
 *
 * `version` sirve para no pisar otro cambio: se escribe solo si nadie guardó desde que
 * se leyó; si alguien lo hizo, `escribir` lanza `Conflicto` y quien llama vuelve a leer.
 * En Supabase es un contador de la fila; en Blob, su etag; en local, el propio
 * contenido leído (y lecturas y escrituras van de una en una).
 *
 * Mudanza desde Blob: si un archivo todavía no está en Supabase pero sí en Blob, se lee
 * de Blob, y la primera vez que se guarde quedará en Supabase. No hay que copiar nada a mano.
 */

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { clienteAdmin, hayAdmin } from "@/app/_lib/supabaseAdmin";

const TABLA = "tablero_archivos";
const ACCESO = "private" as const;
// turbopackIgnore: la carpeta solo existe en local; sin esto el build rastrea todo el proyecto.
const CARPETA_LOCAL = path.join(/* turbopackIgnore: true */ process.cwd(), ".datos-locales");
/** En local, cuando el archivo todavía no existe. */
const SIN_ARCHIVO = "(sin archivo)";
/** Código de Postgres cuando ya existe una fila con esa clave. */
const YA_EXISTE = "23505";

export class Conflicto extends Error {
  constructor() {
    super("alguien guardó al mismo tiempo");
  }
}

type Fondo = "local" | "supabase" | "blob" | "ninguno";

function hayBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function fondo(): Fondo {
  const haySupabase = hayAdmin();
  if (!process.env.VERCEL) return haySupabase && process.env.TABLERO_DATOS === "supabase" ? "supabase" : "local";
  if (haySupabase) return "supabase";
  return hayBlob() ? "blob" : "ninguno";
}

/** En local siempre se puede guardar; en Vercel hace falta Supabase o el Blob. */
export function hayAlmacen(): boolean {
  return fondo() !== "ninguno";
}

// ── Local: un archivo por nombre ──

/** Cola del archivo local: cada lectura o escritura espera a que termine la anterior.
 *  En Windows no se puede reemplazar un archivo mientras otro lo está leyendo. */
let turno: Promise<unknown> = Promise.resolve();

function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
  const resultado = turno.then(tarea);
  // Un fallo de esta tarea no debe trabar a las que vienen detrás.
  turno = resultado.catch(function seguir() {});
  return resultado;
}

function rutaLocal(nombre: string): string {
  return path.join(/* turbopackIgnore: true */ CARPETA_LOCAL, ...nombre.split("/"));
}

async function leerLocal(nombre: string): Promise<string | null> {
  try {
    return await readFile(rutaLocal(nombre), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

// ── Blob: lo que había antes de Supabase ──

async function leerBlob(nombre: string): Promise<{ texto: string | null; version?: string }> {
  // Sin pasar por la caché del CDN: siempre lo último que se guardó.
  const resultado = await get(nombre, { access: ACCESO, useCache: false });
  if (!resultado || resultado.statusCode !== 200) return { texto: null };
  return { texto: await new Response(resultado.stream).text(), version: resultado.blob.etag };
}

// ── Supabase: una fila por archivo ──

const supabase = clienteAdmin;

async function leerFila(nombre: string): Promise<{ texto: string | null; version?: string }> {
  const { data, error } = await supabase().from(TABLA).select("contenido, version").eq("nombre", nombre).maybeSingle();
  if (error) throw new Error(`Supabase no pudo leer ${nombre}: ${error.message}`);
  if (data) return { texto: JSON.stringify(data.contenido), version: String(data.version) };
  // Todavía no está en Supabase: si quedó en Blob, se toma de ahí. Sin versión, así
  // la próxima escritura crea la fila.
  if (hayBlob()) return { texto: (await leerBlob(nombre)).texto };
  return { texto: null };
}

async function escribirFila(nombre: string, texto: string, version?: string): Promise<void> {
  const contenido: unknown = JSON.parse(texto);
  const actualizado = new Date().toISOString();
  if (version === undefined) {
    const { error } = await supabase().from(TABLA).insert({ nombre, contenido, version: 1, actualizado });
    // Otra petición creó la fila en medio.
    if (error?.code === YA_EXISTE) throw new Conflicto();
    if (error) throw new Error(`Supabase no pudo crear ${nombre}: ${error.message}`);
    return;
  }
  const anterior = Number(version);
  // Solo cambia la fila si sigue en la versión que se leyó.
  const { data, error } = await supabase()
    .from(TABLA)
    .update({ contenido, version: anterior + 1, actualizado })
    .eq("nombre", nombre)
    .eq("version", anterior)
    .select("version");
  if (error) throw new Error(`Supabase no pudo guardar ${nombre}: ${error.message}`);
  if (!data || data.length === 0) throw new Conflicto();
}

// ── Lo que usan las rutas ──

/** El contenido guardado, o `null` si todavía no existe. */
export async function leer(nombre: string): Promise<{ texto: string | null; version?: string }> {
  switch (fondo()) {
    case "local": {
      const texto = await enTurno(() => leerLocal(nombre));
      return { texto, version: texto ?? SIN_ARCHIVO };
    }
    case "supabase":
      return leerFila(nombre);
    case "blob":
      return leerBlob(nombre);
    case "ninguno":
      throw new Error("no hay almacén conectado");
  }
}

export async function escribir(nombre: string, texto: string, version?: string): Promise<void> {
  switch (fondo()) {
    case "local":
      return enTurno(async function escribirLocal() {
        const actual = (await leerLocal(nombre)) ?? SIN_ARCHIVO;
        if (version !== undefined && actual !== version) throw new Conflicto();
        const ruta = rutaLocal(nombre);
        await mkdir(path.dirname(ruta), { recursive: true });
        // Primero a un temporal y luego se renombra: un corte a medias no deja el JSON roto.
        await writeFile(`${ruta}.tmp`, texto, "utf8");
        await rename(`${ruta}.tmp`, ruta);
      });
    case "supabase":
      return escribirFila(nombre, texto, version);
    case "blob":
      try {
        await put(nombre, texto, {
          access: ACCESO,
          contentType: "application/json",
          addRandomSuffix: false,
          ...(version ? { allowOverwrite: true, ifMatch: version } : {}),
        });
      } catch (e) {
        // Sin versión el archivo no existía: si falla es porque alguien lo creó a la vez.
        if (e instanceof BlobPreconditionFailedError || !version) throw new Conflicto();
        throw e;
      }
      return;
    case "ninguno":
      throw new Error("no hay almacén conectado");
  }
}
