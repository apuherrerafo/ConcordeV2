/**
 * libro.ts — leer y cambiar lo que guarda el tablero. Lo usan /api/tablero y
 * /api/tablero/usuarios.
 *
 * Son dos documentos JSON (app/api/almacen.ts dice dónde viven):
 *  - `polish/tablero.json`: pases, pesos, responsables, notas, personas y tarjetas propias.
 *  - `polish/estados.json`: el estado de los tickets de polish, compartido con /polish.
 *
 * `cambiar` lee, aplica el cambio y escribe solo si nadie guardó en medio; si alguien
 * lo hizo, vuelve a leer y reintenta. Así dos personas moviendo cosas a la vez no se pisan.
 */

import { Conflicto, escribir, leer as leerArchivo } from "@/app/api/almacen";
import { REPORT_ENTRIES } from "@/app/reporte/reportData";
import type { PolishStatus } from "@/app/polish/polishData";
import { limpiarDatos, limpiarEstados, type Todo } from "@/app/tablero/tableroData";

const TABLERO = "polish/tablero.json";
const ESTADOS = "polish/estados.json";
const INTENTOS = 5;

/** Los tickets de polish que existen en el código, con su estado de partida. */
export const POLISH: Record<string, PolishStatus> = Object.fromEntries(
  REPORT_ENTRIES.map(function aPar(e) {
    return [e.slug, e.status];
  }),
);

interface Leido {
  todo: Todo;
  versionTablero?: string;
  versionEstados?: string;
}

async function leerConVersion(): Promise<Leido> {
  const [tablero, estados] = await Promise.all([leerArchivo(TABLERO), leerArchivo(ESTADOS)]);
  return {
    todo: {
      datos: limpiarDatos(tablero.texto ? JSON.parse(tablero.texto) : null),
      estados: limpiarEstados(estados.texto ? JSON.parse(estados.texto) : null),
    },
    versionTablero: tablero.version,
    versionEstados: estados.version,
  };
}

export async function leerTodo(): Promise<Todo> {
  return (await leerConVersion()).todo;
}

export class NoSeGuardo extends Error {
  constructor() {
    super("no se pudo guardar, intenta de nuevo");
  }
}

/** Aplica `mutar` sobre lo último guardado. Si devuelve el mismo objeto, no hay nada que escribir. */
export async function cambiar(mutar: (todo: Todo) => Todo): Promise<Todo> {
  for (let intento = 0; intento < INTENTOS; intento++) {
    const { todo, versionTablero, versionEstados } = await leerConVersion();
    const siguiente = mutar(todo);
    if (siguiente === todo) return todo;
    try {
      if (siguiente.estados !== todo.estados) await escribir(ESTADOS, JSON.stringify(siguiente.estados, null, 2), versionEstados);
      if (siguiente.datos !== todo.datos) await escribir(TABLERO, JSON.stringify(siguiente.datos, null, 2), versionTablero);
      return siguiente;
    } catch (e) {
      if (e instanceof Conflicto) continue;
      throw e;
    }
  }
  throw new NoSeGuardo();
}
