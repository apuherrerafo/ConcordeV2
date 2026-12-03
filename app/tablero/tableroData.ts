/**
 * tableroData.ts — el modelo del tablero /tablero y la única función que lo cambia.
 *
 * Módulo plano (sin "use client"): lo usan la página, el tablero (cliente) y la ruta
 * /api/tablero. El cliente y el servidor aplican el MISMO cambio con `aplicar`, así lo
 * que se ve al instante es lo que queda guardado.
 *
 * Qué hay en el tablero:
 *  - Pases: lo que sale junto a producción, con fecha.
 *  - Tarjetas: los tickets de /polish (vienen de app/reporte/reportData.ts) y las
 *    tarjetas propias que se crean aquí: quick wins e ideas forward.
 *  - De cada tarjeta se guarda un ajuste: peso, en qué pase va, sus responsables y
 *    sus notas (lo que la gente escribe y lo que pasó: quién la tomó, a quién se la
 *    pasaron, cuándo cambió de estado).
 *  - Personas: quienes ya entraron al tablero. Solo a ellas se les puede asignar algo.
 *
 * El estado de un ticket de polish NO vive en el ajuste: sigue en `estados`, el mismo
 * archivo que usa /polish, para que los dos tableros digan siempre lo mismo.
 */

import { isPolishStatus, type PolishStatus } from "@/app/polish/polishData";

/** Esfuerzo que le cuesta a dev: 1 es poco, 3 es mucho. */
export type Peso = 1 | 2 | 3;
export const PESOS: Peso[] = [1, 2, 3];

/** Lo que le importa al negocio: 1 bajo, 3 alto. Va aparte del peso (esfuerzo). */
export type Impacto = 1 | 2 | 3;
export const IMPACTOS: Array<{ valor: Impacto; label: string }> = [
  { valor: 1, label: "Bajo" },
  { valor: 2, label: "Medio" },
  { valor: 3, label: "Alto" },
];

/** Quick win de verdad: impacto alto y poco esfuerzo. */
export function esQuickWin(t: { impacto?: Impacto; peso?: Peso }): boolean {
  return t.impacto === 3 && t.peso === 1;
}

/** Alguien del equipo. El id es su correo (con login) o un nombre corto (en local). */
export interface Persona {
  id: string;
  nombre: string;
  /** Foto de su cuenta de Google. */
  avatar?: string;
}

export interface Pase {
  id: string;
  nombre: string;
  /** Día en que sale, AAAA-MM-DD. Vacío si todavía no tiene fecha. */
  fecha: string;
  /** Ya salió a producción. */
  salio: boolean;
}

/** Algo que le pasó a una tarjeta. Lo escribe `aplicar`, no la gente. */
export type Evento =
  | { tipo: "creo" }
  | { tipo: "tomo" }
  | { tipo: "solto" }
  | { tipo: "agrego"; a: string }
  | { tipo: "quito"; a: string }
  | { tipo: "paso"; a: string }
  | { tipo: "estado"; estado: PolishStatus };

/** Una línea del historial de una tarjeta: una nota escrita o un evento. */
export interface Nota {
  id: string;
  /** Id de la persona que la escribió o que hizo el cambio. */
  autor: string;
  /** Fecha y hora ISO. */
  fecha: string;
  texto?: string;
  evento?: Evento;
}

export interface Ajuste {
  peso?: Peso;
  impacto?: Impacto;
  /** Por qué importa, en una línea. Se ve en la tarjeta sin abrirla. */
  porque?: string;
  /** Qué la tiene bloqueada. Se ve mientras el estado sea "bloqueado". */
  motivo?: string;
  /** Id del pase en el que va. Sin pase y sin forward, está entre los pedidos. */
  pase?: string;
  /** Idea para más adelante, sin fecha. */
  forward?: boolean;
  /** Ids de las personas que la tienen. */
  responsables?: string[];
  /** Solo en tarjetas propias (ver el comentario de arriba). */
  status?: PolishStatus;
  notas?: Nota[];
}

/** Tarjeta creada en el tablero, no en el código. */
export interface Propia {
  id: string;
  titulo: string;
  /** AAAA-MM-DD */
  creada: string;
}

export interface TableroDatos {
  pases: Pase[];
  ajustes: Record<string, Ajuste>;
  propias: Propia[];
  /** Ids de tarjetas en el orden en que la gente las dejó. Dentro de una lista (un pase
   *  o una columna) manda este orden; una tarjeta que nadie movió va al final. */
  orden: string[];
  personas: Record<string, Persona>;
}

export type Estados = Record<string, PolishStatus>;

/** Todo lo que guarda el tablero: sus datos y el estado de los tickets de polish. */
export interface Todo {
  datos: TableroDatos;
  estados: Estados;
}

export const TABLERO_VACIO: TableroDatos = { pases: [], ajustes: {}, propias: [], orden: [], personas: {} };

/** Lo que `aplicar` necesita saber además del cambio. */
export interface Contexto {
  /** Los tickets de polish que existen en el código, con su estado de partida. */
  polish: Readonly<Record<string, PolishStatus>>;
  /** Quién hace el cambio. Sin persona no se puede tomar, asignar ni anotar. */
  yo: Persona | null;
  /** Fecha y hora ISO del cambio. */
  ahora: string;
}

export type Op =
  | {
      op: "ajustar";
      id: string;
      cambios: {
        peso?: Peso | null;
        impacto?: Impacto | null;
        porque?: string | null;
        motivo?: string | null;
        pase?: string | null;
        forward?: boolean;
        status?: PolishStatus;
      };
    }
  /** tomar/soltar son sobre uno mismo; agregar/quitar/pasar llevan a quién. */
  | { op: "responsables"; id: string; accion: "tomar" | "soltar" }
  | { op: "responsables"; id: string; accion: "agregar" | "quitar" | "pasar"; a: string }
  | { op: "nota"; id: string; nota: { id: string; texto: string } }
  | { op: "borrar-nota"; id: string; nota: string }
  /** Quien entra queda en la lista de personas, con su nombre y foto al día. */
  | { op: "presentarse" }
  | { op: "crear-pase"; pase: Pase }
  | { op: "editar-pase"; id: string; cambios: { nombre?: string; fecha?: string; salio?: boolean } }
  | { op: "borrar-pase"; id: string }
  | { op: "crear-tarjeta"; tarjeta: Propia; forward: boolean }
  | { op: "editar-tarjeta"; id: string; titulo: string }
  | { op: "borrar-tarjeta"; id: string }
  /** Las tarjetas de UNA lista, en su orden nuevo. */
  | { op: "ordenar"; ids: string[] };

const MAX_TITULO = 120;
const MAX_LINEA = 140;
const MAX_NOMBRE = 60;
const MAX_PERSONA = 60;
const MAX_NOTA = 1000;
const MAX_NOTAS = 80;
const MAX_ORDEN = 400;
const ID = /^[a-z0-9][a-z0-9-]{2,39}$/;
const ID_PERSONA = /^[a-z0-9][a-z0-9._%+@-]{0,79}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

export function nuevoId(prefijo: "pase" | "t" | "n"): string {
  return `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function texto(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const limpio = v.replace(/\s+/g, " ").trim().slice(0, max);
  return limpio ? limpio : null;
}

/** Como `texto`, pero respeta los saltos de línea: una nota puede tener varios párrafos. */
function parrafos(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const limpio = v
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
  return limpio ? limpio : null;
}

function esId(v: unknown): v is string {
  return typeof v === "string" && ID.test(v);
}

export function esIdPersona(v: unknown): v is string {
  return typeof v === "string" && ID_PERSONA.test(v);
}

function esPeso(v: unknown): v is Peso {
  return v === 1 || v === 2 || v === 3;
}

function fecha(v: unknown): string | null {
  if (v === "") return "";
  return typeof v === "string" && FECHA.test(v) ? v : null;
}

function leerPase(v: unknown): Pase | null {
  if (!esObjeto(v) || !esId(v.id)) return null;
  const nombre = texto(v.nombre, MAX_NOMBRE);
  if (!nombre) return null;
  return { id: v.id, nombre, fecha: fecha(v.fecha) ?? "", salio: v.salio === true };
}

function leerPropia(v: unknown): Propia | null {
  if (!esObjeto(v) || !esId(v.id)) return null;
  const titulo = texto(v.titulo, MAX_TITULO);
  if (!titulo) return null;
  return { id: v.id, titulo, creada: fecha(v.creada) || "" };
}

export function leerPersona(v: unknown): Persona | null {
  if (!esObjeto(v) || !esIdPersona(v.id)) return null;
  const nombre = texto(v.nombre, MAX_PERSONA);
  if (!nombre) return null;
  const avatar = typeof v.avatar === "string" && /^https:\/\/[^\s"'<>]{1,400}$/.test(v.avatar) ? v.avatar : undefined;
  return { id: v.id, nombre, ...(avatar ? { avatar } : {}) };
}

function leerEvento(v: unknown): Evento | null {
  if (!esObjeto(v)) return null;
  switch (v.tipo) {
    case "creo":
    case "tomo":
    case "solto":
      return { tipo: v.tipo };
    case "agrego":
    case "quito":
    case "paso":
      return esIdPersona(v.a) ? { tipo: v.tipo, a: v.a } : null;
    case "estado":
      return isPolishStatus(v.estado) ? { tipo: "estado", estado: v.estado } : null;
    default:
      return null;
  }
}

function leerNota(v: unknown): Nota | null {
  if (!esObjeto(v) || !esId(v.id) || !esIdPersona(v.autor)) return null;
  if (typeof v.fecha !== "string" || !FECHA_HORA.test(v.fecha)) return null;
  const base = { id: v.id, autor: v.autor, fecha: v.fecha };
  const escrito = parrafos(v.texto, MAX_NOTA);
  if (escrito) return { ...base, texto: escrito };
  const evento = leerEvento(v.evento);
  return evento ? { ...base, evento } : null;
}

function leerAjuste(v: unknown): Ajuste {
  const ajuste: Ajuste = {};
  if (!esObjeto(v)) return ajuste;
  if (esPeso(v.peso)) ajuste.peso = v.peso;
  if (esPeso(v.impacto)) ajuste.impacto = v.impacto;
  const porque = texto(v.porque, MAX_LINEA);
  if (porque) ajuste.porque = porque;
  const motivo = texto(v.motivo, MAX_LINEA);
  if (motivo) ajuste.motivo = motivo;
  if (esId(v.pase)) ajuste.pase = v.pase;
  if (v.forward === true) ajuste.forward = true;
  if (Array.isArray(v.responsables)) {
    const responsables = [...new Set(v.responsables.filter(esIdPersona))];
    if (responsables.length > 0) ajuste.responsables = responsables;
  }
  if (isPolishStatus(v.status)) ajuste.status = v.status;
  if (Array.isArray(v.notas)) {
    const notas = v.notas.map(leerNota).filter((n): n is Nota => n !== null);
    if (notas.length > 0) ajuste.notas = notas.slice(-MAX_NOTAS);
  }
  return ajuste;
}

/** Lo que llega del almacén: se queda solo lo que tiene forma válida. */
export function limpiarDatos(crudo: unknown): TableroDatos {
  const datos: TableroDatos = { pases: [], ajustes: {}, propias: [], orden: [], personas: {} };
  if (!esObjeto(crudo)) return datos;
  if (Array.isArray(crudo.orden)) datos.orden = [...new Set(crudo.orden.filter(esId))].slice(0, MAX_ORDEN);
  if (Array.isArray(crudo.pases)) {
    for (const p of crudo.pases) {
      const pase = leerPase(p);
      if (pase) datos.pases.push(pase);
    }
  }
  if (Array.isArray(crudo.propias)) {
    for (const t of crudo.propias) {
      const propia = leerPropia(t);
      if (propia) datos.propias.push(propia);
    }
  }
  if (esObjeto(crudo.ajustes)) {
    for (const [id, a] of Object.entries(crudo.ajustes)) {
      if (!esId(id)) continue;
      const ajuste = leerAjuste(a);
      if (Object.keys(ajuste).length > 0) datos.ajustes[id] = ajuste;
    }
  }
  if (esObjeto(crudo.personas)) {
    for (const p of Object.values(crudo.personas)) {
      const persona = leerPersona(p);
      if (persona) datos.personas[persona.id] = persona;
    }
  }
  return datos;
}

export function limpiarEstados(crudo: unknown): Estados {
  const estados: Estados = {};
  if (!esObjeto(crudo)) return estados;
  for (const [slug, status] of Object.entries(crudo)) {
    if (isPolishStatus(status)) estados[slug] = status;
  }
  return estados;
}

/** Valida un cambio que llega por la red. `null` si no tiene forma de cambio. */
export function leerOp(crudo: unknown): Op | null {
  if (!esObjeto(crudo)) return null;
  switch (crudo.op) {
    case "ajustar": {
      if (!esId(crudo.id) || !esObjeto(crudo.cambios)) return null;
      const c = crudo.cambios;
      const cambios: Extract<Op, { op: "ajustar" }>["cambios"] = {};
      if (c.peso === null || esPeso(c.peso)) cambios.peso = c.peso;
      if (c.impacto === null || esPeso(c.impacto)) cambios.impacto = c.impacto;
      // Texto vacío es borrarlo.
      if (c.porque === null || typeof c.porque === "string") cambios.porque = texto(c.porque, MAX_LINEA);
      if (c.motivo === null || typeof c.motivo === "string") cambios.motivo = texto(c.motivo, MAX_LINEA);
      if (c.pase === null || esId(c.pase)) cambios.pase = c.pase;
      if (typeof c.forward === "boolean") cambios.forward = c.forward;
      if (isPolishStatus(c.status)) cambios.status = c.status;
      return Object.keys(cambios).length > 0 ? { op: "ajustar", id: crudo.id, cambios } : null;
    }
    case "responsables": {
      if (!esId(crudo.id)) return null;
      if (crudo.accion === "tomar" || crudo.accion === "soltar") return { op: "responsables", id: crudo.id, accion: crudo.accion };
      if ((crudo.accion === "agregar" || crudo.accion === "quitar" || crudo.accion === "pasar") && esIdPersona(crudo.a)) {
        return { op: "responsables", id: crudo.id, accion: crudo.accion, a: crudo.a };
      }
      return null;
    }
    case "nota": {
      if (!esId(crudo.id) || !esObjeto(crudo.nota) || !esId(crudo.nota.id)) return null;
      const escrito = parrafos(crudo.nota.texto, MAX_NOTA);
      return escrito ? { op: "nota", id: crudo.id, nota: { id: crudo.nota.id, texto: escrito } } : null;
    }
    case "borrar-nota":
      return esId(crudo.id) && esId(crudo.nota) ? { op: "borrar-nota", id: crudo.id, nota: crudo.nota } : null;
    case "presentarse":
      return { op: "presentarse" };
    case "crear-pase": {
      const pase = leerPase(crudo.pase);
      return pase ? { op: "crear-pase", pase: { ...pase, salio: false } } : null;
    }
    case "editar-pase": {
      if (!esId(crudo.id) || !esObjeto(crudo.cambios)) return null;
      const c = crudo.cambios;
      const cambios: Extract<Op, { op: "editar-pase" }>["cambios"] = {};
      const nombre = texto(c.nombre, MAX_NOMBRE);
      if (nombre) cambios.nombre = nombre;
      const dia = fecha(c.fecha);
      if (dia !== null) cambios.fecha = dia;
      if (typeof c.salio === "boolean") cambios.salio = c.salio;
      return Object.keys(cambios).length > 0 ? { op: "editar-pase", id: crudo.id, cambios } : null;
    }
    case "borrar-pase":
      return esId(crudo.id) ? { op: "borrar-pase", id: crudo.id } : null;
    case "crear-tarjeta": {
      const tarjeta = leerPropia(crudo.tarjeta);
      return tarjeta ? { op: "crear-tarjeta", tarjeta, forward: crudo.forward === true } : null;
    }
    case "editar-tarjeta": {
      const titulo = texto(crudo.titulo, MAX_TITULO);
      return esId(crudo.id) && titulo ? { op: "editar-tarjeta", id: crudo.id, titulo } : null;
    }
    case "borrar-tarjeta":
      return esId(crudo.id) ? { op: "borrar-tarjeta", id: crudo.id } : null;
    case "ordenar": {
      if (!Array.isArray(crudo.ids) || crudo.ids.length === 0 || crudo.ids.length > MAX_ORDEN) return null;
      const ids = [...new Set(crudo.ids.filter(esId))];
      return ids.length === crudo.ids.length ? { op: "ordenar", ids } : null;
    }
    default:
      return null;
  }
}

/**
 * Aplica un cambio y devuelve el tablero nuevo (no modifica el que recibe).
 * Un cambio que no aplica (tarjeta o pase que ya no existe, persona que no está en la
 * lista, nadie identificado) devuelve el MISMO objeto: así quien llama sabe que no hay
 * nada que guardar.
 */
export function aplicar(todo: Todo, op: Op, ctx: Contexto): Todo {
  const { datos, estados } = todo;
  const esPolish = (id: string): boolean => id in ctx.polish;
  const esPropia = (id: string): boolean => datos.propias.some((t) => t.id === id);
  const existe = (id: string): boolean => esPolish(id) || esPropia(id);
  const hayPase = (id: string): boolean => datos.pases.some((p) => p.id === id);
  const estadoDe = (id: string): PolishStatus => (esPolish(id) ? (estados[id] ?? ctx.polish[id]) : (datos.ajustes[id]?.status ?? "pendiente"));

  /** El ajuste de una tarjeta con algo más en su historial. */
  function anotado(ajuste: Ajuste, ...lineas: Array<Pick<Nota, "id" | "texto" | "evento">>): Ajuste {
    if (!ctx.yo || lineas.length === 0) return ajuste;
    const autor = ctx.yo.id;
    const nuevas = lineas.map((l) => ({ ...l, autor, fecha: ctx.ahora }));
    return { ...ajuste, notas: [...(ajuste.notas ?? []), ...nuevas].slice(-MAX_NOTAS) };
  }
  /** Id de un evento: sale de la hora del cambio, para que no dependa del azar. */
  const idEvento = (n = 0): string => `e-${Date.parse(ctx.ahora).toString(36)}${n}`;
  const conAjuste = (id: string, ajuste: Ajuste): TableroDatos => ({ ...datos, ajustes: { ...datos.ajustes, [id]: ajuste } });

  /** Cambia el estado de una tarjeta, donde le toque guardarse. `callado`: sin dejarlo en el historial. */
  function conEstado(id: string, ajuste: Ajuste, status: PolishStatus, callado = false): { ajuste: Ajuste; estados: Estados } {
    const hecho = callado ? ajuste : anotado(ajuste, { id: idEvento(9), evento: { tipo: "estado", estado: status } });
    if (esPolish(id)) return { ajuste: hecho, estados: { ...estados, [id]: status } };
    return { ajuste: { ...hecho, status }, estados };
  }

  switch (op.op) {
    case "ajustar": {
      if (!existe(op.id)) return todo;
      let ajuste: Ajuste = { ...datos.ajustes[op.id] };
      let siguientes = estados;
      const c = op.cambios;
      if (c.peso === null) delete ajuste.peso;
      else if (c.peso !== undefined) ajuste.peso = c.peso;
      if (c.impacto === null) delete ajuste.impacto;
      else if (c.impacto !== undefined) ajuste.impacto = c.impacto;
      if (c.porque === null) delete ajuste.porque;
      else if (c.porque !== undefined) ajuste.porque = c.porque;
      if (c.motivo === null) delete ajuste.motivo;
      else if (c.motivo !== undefined) ajuste.motivo = c.motivo;
      // Una tarjeta está en UN sitio: un pase, forward o los pedidos sin pase.
      if (c.pase === null) delete ajuste.pase;
      else if (c.pase !== undefined && hayPase(c.pase)) {
        ajuste.pase = c.pase;
        delete ajuste.forward;
      }
      if (c.forward === false) delete ajuste.forward;
      else if (c.forward === true) {
        ajuste.forward = true;
        delete ajuste.pase;
      }
      if (c.status !== undefined && c.status !== estadoDe(op.id)) {
        const cambio = conEstado(op.id, ajuste, c.status);
        ajuste = cambio.ajuste;
        siguientes = cambio.estados;
      }
      return { datos: conAjuste(op.id, ajuste), estados: siguientes };
    }
    case "responsables": {
      if (!existe(op.id) || !ctx.yo) return todo;
      const yo = ctx.yo.id;
      const previo = datos.ajustes[op.id] ?? {};
      const antes = previo.responsables ?? [];
      // Agregarse o quitarse a uno mismo es tomar o soltar.
      const accion = "a" in op && op.a === yo ? (op.accion === "quitar" ? "soltar" : op.accion === "agregar" ? "tomar" : op.accion) : op.accion;
      const otra = "a" in op ? op.a : yo;
      if (accion !== "tomar" && accion !== "soltar" && accion !== "quitar" && !(otra in datos.personas)) return todo;

      let despues = antes;
      let evento: Evento;
      if (accion === "tomar") {
        if (antes.includes(yo)) return todo;
        despues = [...antes, yo];
        evento = { tipo: "tomo" };
      } else if (accion === "soltar") {
        if (!antes.includes(yo)) return todo;
        despues = antes.filter((p) => p !== yo);
        evento = { tipo: "solto" };
      } else if (accion === "agregar") {
        if (antes.includes(otra)) return todo;
        despues = [...antes, otra];
        evento = { tipo: "agrego", a: otra };
      } else if (accion === "quitar") {
        if (!antes.includes(otra)) return todo;
        despues = antes.filter((p) => p !== otra);
        evento = { tipo: "quito", a: otra };
      } else {
        // Pasar: quien la pasa sale y entra la otra persona.
        if (otra === yo) return todo;
        despues = [...antes.filter((p) => p !== yo && p !== otra), otra];
        evento = { tipo: "paso", a: otra };
      }

      let ajuste: Ajuste = { ...previo };
      if (despues.length > 0) ajuste.responsables = despues;
      else delete ajuste.responsables;
      ajuste = anotado(ajuste, { id: idEvento(), evento });
      // Tomar algo que estaba por hacer lo pone en progreso. No se anota aparte: "la tomó" ya lo dice.
      if (accion === "tomar" && estadoDe(op.id) === "pendiente") {
        const cambio = conEstado(op.id, ajuste, "en-progreso", true);
        return { datos: conAjuste(op.id, cambio.ajuste), estados: cambio.estados };
      }
      return { datos: conAjuste(op.id, ajuste), estados };
    }
    case "nota": {
      if (!existe(op.id) || !ctx.yo) return todo;
      const previo = datos.ajustes[op.id] ?? {};
      if (previo.notas?.some((n) => n.id === op.nota.id)) return todo;
      return { datos: conAjuste(op.id, anotado(previo, { id: op.nota.id, texto: op.nota.texto })), estados };
    }
    case "borrar-nota": {
      const previo = datos.ajustes[op.id];
      const nota = previo?.notas?.find((n) => n.id === op.nota);
      // Cada quien borra lo que escribió; lo que pasó (los eventos) no se borra.
      if (!previo || !nota || !ctx.yo || nota.autor !== ctx.yo.id || nota.texto === undefined) return todo;
      return { datos: conAjuste(op.id, { ...previo, notas: previo.notas?.filter((n) => n.id !== op.nota) }), estados };
    }
    case "presentarse": {
      if (!ctx.yo) return todo;
      const actual = datos.personas[ctx.yo.id];
      if (actual && actual.nombre === ctx.yo.nombre && actual.avatar === ctx.yo.avatar) return todo;
      return { datos: { ...datos, personas: { ...datos.personas, [ctx.yo.id]: ctx.yo } }, estados };
    }
    case "crear-pase":
      if (hayPase(op.pase.id)) return todo;
      return { datos: { ...datos, pases: [...datos.pases, op.pase] }, estados };
    case "editar-pase":
      if (!hayPase(op.id)) return todo;
      return { datos: { ...datos, pases: datos.pases.map((p) => (p.id === op.id ? { ...p, ...op.cambios } : p)) }, estados };
    case "borrar-pase": {
      if (!hayPase(op.id)) return todo;
      // Lo que iba en el pase vuelve a los pedidos.
      const ajustes: Record<string, Ajuste> = {};
      for (const [id, a] of Object.entries(datos.ajustes)) {
        if (a.pase !== op.id) ajustes[id] = a;
        else {
          const { pase: _fuera, ...resto } = a;
          void _fuera;
          ajustes[id] = resto;
        }
      }
      return { datos: { ...datos, pases: datos.pases.filter((p) => p.id !== op.id), ajustes }, estados };
    }
    case "crear-tarjeta": {
      const id = op.tarjeta.id;
      if (existe(id)) return todo;
      const ajuste = anotado(op.forward ? { forward: true } : {}, { id: idEvento(), evento: { tipo: "creo" } });
      return { datos: { ...datos, propias: [op.tarjeta, ...datos.propias], ajustes: { ...datos.ajustes, [id]: ajuste } }, estados };
    }
    case "editar-tarjeta":
      if (!esPropia(op.id)) return todo;
      return { datos: { ...datos, propias: datos.propias.map((t) => (t.id === op.id ? { ...t, titulo: op.titulo } : t)) }, estados };
    case "borrar-tarjeta": {
      if (!esPropia(op.id)) return todo;
      const { [op.id]: _fuera, ...ajustes } = datos.ajustes;
      void _fuera;
      return {
        datos: { ...datos, propias: datos.propias.filter((t) => t.id !== op.id), ajustes, orden: datos.orden.filter((id) => id !== op.id) },
        estados,
      };
    }
    case "ordenar": {
      // Solo importa el orden entre las tarjetas de esa lista: van juntas al final, ya ordenadas.
      const ids = op.ids.filter(existe);
      if (ids.length === 0) return todo;
      return { datos: { ...datos, orden: [...datos.orden.filter((id) => !ids.includes(id)), ...ids] }, estados };
    }
  }
}

/** Una tarjeta ya resuelta para pintar: ticket de polish o propia, con su ajuste encima. */
export interface Tarjeta {
  id: string;
  titulo: string;
  /** Pantalla o componente (solo tickets de polish). */
  area?: string;
  esPolish: boolean;
  preview?: string;
  status: PolishStatus;
  peso?: Peso;
  impacto?: Impacto;
  porque?: string;
  motivo?: string;
  pase?: string;
  forward: boolean;
  responsables: string[];
  notas: Nota[];
}

/** La persona con ese id; si ya no está en la lista, se muestra el id tal cual. */
export function personaDe(personas: Record<string, Persona>, id: string): Persona {
  return personas[id] ?? { id, nombre: id.split("@")[0] };
}

/** El primer nombre: en una tarjeta no cabe el nombre completo. */
export function nombreCorto(nombre: string): string {
  return nombre.trim().split(/\s+/)[0];
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  const letras = partes.length > 1 ? partes[0][0] + partes[1][0] : nombre.trim().slice(0, 2);
  return letras.toUpperCase();
}

/** "2026-12-04" → "vie 4 dic". Se arma a mano para que no dependa de la zona horaria. */
export function fechaCorta(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const fechaLocal = new Date(a, m - 1, d);
  return `${dias[fechaLocal.getDay()]} ${d} ${meses[m - 1]}`;
}

/** Días que faltan para `dia` contando desde hoy (negativo si ya pasó). */
export function diasHasta(dia: string, hoy: Date): number {
  const [a, m, d] = dia.split("-").map(Number);
  const destino = new Date(a, m - 1, d).getTime();
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  return Math.round((destino - base) / 86_400_000);
}

export function hoyIso(hoy: Date): string {
  const dosCifras = (n: number): string => String(n).padStart(2, "0");
  return `${hoy.getFullYear()}-${dosCifras(hoy.getMonth() + 1)}-${dosCifras(hoy.getDate())}`;
}

/** Hace cuánto fue `iso`, en corto: "ahora", "hace 5 min", "hace 3 h", "ayer", "12 nov". */
export function haceCuanto(iso: string, ahora: Date): string {
  const cuando = new Date(iso);
  const minutos = Math.round((ahora.getTime() - cuando.getTime()) / 60_000);
  if (minutos < 1) return "ahora";
  if (minutos < 60) return `hace ${minutos} min`;
  if (minutos < 60 * 24 && cuando.getDate() === ahora.getDate()) return `hace ${Math.round(minutos / 60)} h`;
  const dias = diasHasta(hoyIso(cuando), ahora);
  if (dias === -1) return "ayer";
  return fechaCorta(hoyIso(cuando)).split(" ").slice(1).join(" ");
}
