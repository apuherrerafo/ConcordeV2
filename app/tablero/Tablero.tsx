"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, JSX, MouseEvent as ReactMouseEvent, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { MotionConfig, motion, type PanInfo } from "framer-motion";
import { salir } from "@/app/_lib/supabaseNavegador";
import { POLISH_COLUMNS, type PolishStatus, type PolishTicket } from "@/app/polish/polishData";
import Avatar from "./Avatar";
import Boton from "./Boton";
import Cuentas, { MiClave } from "./Cuentas";
import Dialogo, { Cabecera } from "./Dialogo";
import Ficha from "./Ficha";
import { ESTILOS } from "./tableroEstilos";
import {
  PESOS,
  TABLERO_VACIO,
  aplicar,
  diasHasta,
  fechaCorta,
  hoyIso,
  limpiarDatos,
  limpiarEstados,
  IMPACTOS,
  esQuickWin,
  nombreCorto,
  nuevoId,
  personaDe,
  type Op,
  type Pase,
  type Persona,
  type Peso,
  type Tarjeta,
  type Todo,
} from "./tableroData";

/**
 * Tablero — dos partes, una debajo de la otra:
 *
 *  1. Pedidos: lo que Growth le pide a dev y todavía no tiene pase, en tres columnas
 *     por TIPO (no por estado): Polish, Quick wins y Forward. Cada columna dice qué es
 *     y cómo se agrega una tarjeta ahí.
 *  2. Pases: lo que sale junto a producción, con fecha y una barra de avance.
 *
 * El estado (por hacer, en progreso…) es el color de la tarjeta, y la barra de cada
 * pase cuenta cuántas tarjetas hay en cada estado.
 *
 * Una tarjeta sale de un pase con la X de su esquina, y entra de tres formas: con "Agregar tarjetas" en el pase (un
 * clic por tarjeta), arrastrándola (mientras se arrastra aparece abajo una franja con
 * los pases, para no tener que desplazar la página), o abriéndola y eligiendo "Dónde
 * está". El orden dentro de una lista también se cambia arrastrando.
 *
 * Quién es quien usa el tablero llega del servidor (`yo`): su cuenta, o el usuario de
 * la computadora cuando en local no hay login. Todo se lee y se guarda por
 * /api/tablero; cada cambio se ve al instante y, si el servidor no lo acepta, se
 * vuelve a lo que él diga.
 */

type Cambios = Extract<Op, { op: "ajustar" }>["cambios"];

const CLAVE_AYUDA = "concorde-tablero-ayuda";
const EVENTO_LOCAL = "tablero:local";

const COLUMNA = new Map(POLISH_COLUMNS.map((c) => [c.status, c]));
/** En la barra, lo hecho a la izquierda: se lee como una barra que se va llenando. */
const ORDEN_BARRA: PolishStatus[] = ["corregido", "en-revision", "en-progreso", "bloqueado", "pendiente"];
/** La franja de arriba: de lo que frena a lo que ya está. Las ideas forward no cuentan. */
const RESUMEN: PolishStatus[] = ["bloqueado", "en-revision", "en-progreso", "pendiente", "corregido"];
/** Tarjetas a la vista por columna antes de "Ver más": los pases quedan cerca. */
const A_LA_VISTA = 4;
const TODO_VACIO: Todo = { datos: TABLERO_VACIO, estados: {} };

// ── Si ya leyó la ayuda: es de cada persona y vive en su navegador ──
function suscribirLocal(avisar: () => void): () => void {
  window.addEventListener("storage", avisar);
  window.addEventListener(EVENTO_LOCAL, avisar);
  return () => {
    window.removeEventListener("storage", avisar);
    window.removeEventListener(EVENTO_LOCAL, avisar);
  };
}

function leerAyuda(): string {
  try {
    return window.localStorage.getItem(CLAVE_AYUDA) ?? "";
  } catch {
    return "";
  }
}

function guardarAyuda(valor: string): void {
  try {
    window.localStorage.setItem(CLAVE_AYUDA, valor);
  } catch {
    // Almacenamiento bloqueado: la ayuda vuelve a salir al recargar.
  }
  window.dispatchEvent(new Event(EVENTO_LOCAL));
}

function vacio(): string {
  return "";
}

// ── Arrastrar solo con mouse o trackpad: en táctil el gesto es desplazar la página ──
const PUNTERO_FINO = "(pointer: fine)";

function suscribirPuntero(avisar: () => void): () => void {
  const consulta = window.matchMedia(PUNTERO_FINO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

function hayPunteroFino(): boolean {
  return window.matchMedia(PUNTERO_FINO).matches;
}

function sinPunteroFino(): boolean {
  return false;
}

const AL_ARRASTRAR = { scale: 1.03, rotate: 2, boxShadow: "0 16px 32px rgba(15,23,42,0.2)" };
const VIAJE = { type: "spring", stiffness: 420, damping: 36 } as const;
const REGRESO = { bounceStiffness: 520, bounceDamping: 40 };

function zonaDe(t: Tarjeta): string {
  if (t.pase) return `pase:${t.pase}`;
  return t.forward ? "forward" : "pedidos";
}

/** La lista en la que se pinta una tarjeta que está en `zona`. Polish y Quick wins
 *  comparten la zona "pedidos" pero cada uno tiene su columna. */
function listaEn(t: Tarjeta, zona: string): string {
  if (zona !== "pedidos") return zona;
  return t.esPolish ? "polish" : "quick";
}

/** Dónde caería la tarjeta arrastrada dentro de una lista. */
interface Hueco {
  lista: string;
  /** La tarjeta que quedaría justo después; sin ella, va al final de las que se ven. */
  antes?: string;
  /** La última tarjeta a la vista, cuando va al final. */
  ultima?: string;
}

function mismoHueco(a: Hueco | null, b: Hueco | null): boolean {
  return a?.lista === b?.lista && a?.antes === b?.antes && a?.ultima === b?.ultima;
}

function cuando(dias: number): string {
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  if (dias > 1) return `en ${dias} días`;
  if (dias === -1) return "ayer";
  return `hace ${-dias} días`;
}

function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Qué es la tarjeta, en una etiqueta: el área si es de polish, o su tipo. */
function tipoDe(t: Tarjeta): { label: string; tipo: "polish" | "quick" | "forward" } {
  if (t.forward) return { label: "Forward", tipo: "forward" };
  if (t.esPolish) return { label: t.area ?? "Polish", tipo: "polish" };
  return { label: "Pedido", tipo: "quick" };
}

function PesoBars({ peso }: { peso?: Peso }): JSX.Element {
  return (
    <span className="tb-bars" aria-hidden="true">
      {PESOS.map(function renderBar(p) {
        return <i key={p} data-on={peso !== undefined && p <= peso} />;
      })}
    </span>
  );
}

/**
 * Miniatura de la tarjeta, la misma de /polish: lo que se ve mal en producción.
 * next/image sirve una versión reducida y solo carga las que están a la vista;
 * width/height son la proporción de reserva, el CSS deja que la imagen quepa entera.
 */
function Miniatura({ src }: { src: string }): JSX.Element {
  return (
    <div className="tb-mini" aria-hidden="true">
      <Image
        src={src}
        alt=""
        width={640}
        height={400}
        sizes="(max-width: 720px) 80vw, 280px"
        draggable={false}
        onError={(e) => {
          // Si falta el archivo queda el fondo suave, no el ícono de imagen rota.
          e.currentTarget.style.display = "none";
        }}
      />
    </div>
  );
}

interface CardProps {
  t: Tarjeta;
  personas: Record<string, Persona>;
  bloqueado: boolean;
  puedeArrastrar: boolean;
  arrastrando: boolean;
  /** Mientras se arrastra otra: si caería justo antes o justo después de esta. */
  hueco?: "antes" | "despues";
  onAbrir: () => void;
  onTomar: () => void;
  onPeso: (peso: Peso | null) => void;
  /** Solo en tarjetas que están en un pase: la saca y vuelve a Pedidos. */
  onSacar?: () => void;
  onDragStart: () => void;
  onDrag: (evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
  onDragEnd: (evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
}

function TarjetaCard(props: CardProps): JSX.Element {
  const { t, personas, bloqueado, puedeArrastrar, arrastrando } = props;
  const [pesando, setPesando] = useState(false);
  /** El clic que sigue a un arrastre no debe abrir la tarjeta. */
  const huboArrastre = useRef(false);
  const columna = COLUMNA.get(t.status);
  const tipo = tipoDe(t);
  const gente = t.responsables.map((id) => personaDe(personas, id));
  const escritas = t.notas.filter((n) => n.texto !== undefined).length;

  function alHacerClic(e: ReactMouseEvent<HTMLElement>): void {
    if (huboArrastre.current) return;
    // Los controles de la tarjeta (peso, tomar) no la abren.
    if (e.target instanceof Element && e.target.closest("[data-act]")) return;
    props.onAbrir();
  }

  return (
    <motion.article
      layout
      layoutId={t.id}
      transition={VIAJE}
      className="tb-card"
      style={{ ["--tb-tone" as string]: columna?.tone }}
      data-card={t.id}
      data-hueco={props.hueco}
      data-status={t.status}
      data-draggable={puedeArrastrar}
      data-dragging={arrastrando}
      drag={puedeArrastrar}
      dragSnapToOrigin
      dragMomentum={false}
      dragTransition={REGRESO}
      whileDrag={AL_ARRASTRAR}
      onPointerDown={() => {
        huboArrastre.current = false;
      }}
      onDragStart={() => {
        huboArrastre.current = true;
        setPesando(false);
        props.onDragStart();
      }}
      onDrag={props.onDrag}
      onDragEnd={props.onDragEnd}
      onClick={alHacerClic}
      onMouseLeave={() => setPesando(false)}
    >
      {t.preview && <Miniatura src={t.preview} />}
      <div className="tb-card__top">
        <span className="tb-tipo" data-tipo={tipo.tipo}>
          {tipo.label}
        </span>
        <span className="tb-pesobox" data-act>
          {pesando ? (
            <span
              className="tb-pesar"
              role="group"
              aria-label="Peso"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setPesando(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setPesando(false);
              }}
            >
              {PESOS.map(function renderPeso(p, i) {
                return (
                  <button
                    key={p}
                    type="button"
                    autoFocus={i === 0}
                    aria-pressed={t.peso === p}
                    aria-label={`Peso ${p}`}
                    onClick={() => {
                      // Tocar el peso que ya tiene lo quita.
                      props.onPeso(t.peso === p ? null : p);
                      setPesando(false);
                    }}
                  >
                    {p}
                  </button>
                );
              })}
            </span>
          ) : (
            <button
              type="button"
              className="tb-peso"
              data-vacio={t.peso === undefined}
              disabled={bloqueado}
              title="Esfuerzo para dev, del 1 al 3"
              aria-label={t.peso === undefined ? "Sin peso. Poner peso" : `Peso ${t.peso}. Cambiar`}
              onClick={() => setPesando(true)}
            >
              {t.peso === undefined ? (
                "Poner peso"
              ) : (
                <>
                  <PesoBars peso={t.peso} />
                  Peso {t.peso}
                </>
              )}
            </button>
          )}
        </span>
        {props.onSacar && (
          <button type="button" className="tb-icon tb-sacar" data-act disabled={bloqueado} aria-label="Quitar del pase" title="Quitar del pase" onClick={props.onSacar}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      <button type="button" className="tb-card__title" draggable={false}>
        {t.titulo}
      </button>
      {(esQuickWin(t) || t.impacto !== undefined) && (
        <div className="tb-insignias">
          {esQuickWin(t) && <span className="tb-qw">Quick win</span>}
          {t.impacto !== undefined && <span className="tb-impacto" data-impacto={t.impacto}>Impacto {IMPACTOS[t.impacto - 1].label.toLowerCase()}</span>}
        </div>
      )}
      {t.status === "bloqueado" && (
        <p className="tb-linea tb-linea--motivo" title={t.motivo}>
          Bloqueada: {t.motivo ?? "falta el motivo"}
        </p>
      )}
      {t.porque && (
        <p className="tb-linea" title={t.porque}>
          {t.porque}
        </p>
      )}

      <div className="tb-card__foot">
        <span className="tb-estado">
          <i aria-hidden="true" />
          {columna?.label}
          {gente.length > 0 && ` · ${nombreCorto(gente[0].nombre)}${gente.length > 1 ? ` +${gente.length - 1}` : ""}`}
        </span>
        <span className="tb-card__lado">
          {escritas > 0 && (
            <span className="tb-nnotas" title={plural(escritas, "nota", "notas")} aria-label={plural(escritas, "nota", "notas")}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 5h16v11H9l-5 4V5z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              {escritas}
            </span>
          )}
          {gente.length > 0 ? (
            <span className="tb-pila" aria-label={`La ${gente.length === 1 ? "tiene" : "tienen"} ${gente.map((p) => p.nombre).join(", ")}`}>
              {gente.slice(0, 3).map(function renderPersona(p) {
                return <Avatar key={p.id} persona={p} />;
              })}
            </span>
          ) : (
            t.status !== "corregido" && (
              <Boton type="button" data-act disabled={bloqueado} onClick={props.onTomar}>
                La tomo
              </Boton>
            )
          )}
        </span>
      </div>
    </motion.article>
  );
}

/** Una columna de pedidos: qué es, cómo se agrega y sus tarjetas. */
function Columna({
  titulo,
  lista,
  hechas,
  zona,
  listaId,
  sobre,
  vacio: textoVacio,
  agregar,
  pie,
  bloqueado,
  renderTarjeta,
  onAbrir,
}: {
  titulo: string;
  lista: Tarjeta[];
  /** Ya terminadas y sin pase: se muestran plegadas al final. */
  hechas: Tarjeta[];
  zona: string;
  /** Nombre de la lista, para saber dónde cae una tarjeta al soltarla. */
  listaId: string;
  sobre: boolean;
  vacio: string;
  /** Si la columna permite crear tarjetas aquí mismo. */
  agregar?: { boton: string; placeholder: string; onCrear: (titulo: string) => void };
  /** Para las columnas que no crean aquí: cómo se crea. */
  pie?: ReactNode;
  bloqueado: boolean;
  renderTarjeta: (t: Tarjeta) => JSX.Element;
  onAbrir: (id: string) => void;
}): JSX.Element {
  const [agregando, setAgregando] = useState(false);
  const [todas, setTodas] = useState(false);
  const visibles = todas ? lista : lista.slice(0, A_LA_VISTA);
  const ocultas = lista.length - visibles.length;

  function alEnviar(e: FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    const campo = e.currentTarget.elements.namedItem("titulo");
    if (!(campo instanceof HTMLInputElement) || !agregar) return;
    const valor = campo.value.replace(/\s+/g, " ").trim();
    if (!valor) return;
    agregar.onCrear(valor);
    // El campo queda abierto y vacío: se pueden agregar varias seguidas.
    campo.value = "";
    campo.focus();
  }

  return (
    <section className="tb-col" data-zona={zona} data-over={sobre} aria-label={titulo}>
      <div className="tb-col__head">
        <h3 className="tb-col__name">{titulo}</h3>
        <span className="tb-col__count">{lista.length}</span>
      </div>

      {agregar &&
        (agregando ? (
          <form className="tb-nueva" onSubmit={alEnviar}>
            <input
              name="titulo"
              className="tb-input"
              placeholder={agregar.placeholder}
              maxLength={120}
              aria-label={agregar.boton}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") setAgregando(false);
              }}
            />
            <div className="tb-nueva__row">
              <Boton type="button" onClick={() => setAgregando(false)}>
                Cerrar
              </Boton>
              <Boton type="submit" variante="primary">
                Agregar
              </Boton>
            </div>
          </form>
        ) : (
          <Boton type="button" ancho disabled={bloqueado} onClick={() => setAgregando(true)}>
            + {agregar.boton}
          </Boton>
        ))}
      {pie && <p className="tb-col__pie">{pie}</p>}

      <div className="tb-list" data-lista={listaId} data-flow="list">
        {lista.length === 0 && <div className="tb-empty">{sobre ? "Suelta aquí" : textoVacio}</div>}
        {visibles.map(renderTarjeta)}
      </div>
      {(ocultas > 0 || (todas && lista.length > A_LA_VISTA)) && (
        <button type="button" className="tb-more" onClick={() => setTodas(!todas)}>
          {todas ? "Ver menos" : `Ver ${ocultas} más`}
        </button>
      )}

      {hechas.length > 0 && (
        <details className="tb-fold">
          <summary>
            {hechas.length} {hechas.length === 1 ? "ya hecha" : "ya hechas"}
          </summary>
          <div className="tb-rows">
            {hechas.map(function renderHecha(t) {
              return (
                <button key={t.id} type="button" className="tb-row" onClick={() => onAbrir(t.id)}>
                  <span className="tb-row__main">{t.titulo}</span>
                  {t.area && <span className="tb-row__meta">{t.area}</span>}
                </button>
              );
            })}
          </div>
        </details>
      )}
    </section>
  );
}

const AGREGAR_TITLE = "tb-agregar-title";

/** Lo que aún no tiene pase, para meterlo a uno con un clic por tarjeta. */
function AgregarAPase({
  pase,
  grupos,
  onElegir,
  onClose,
}: {
  pase: Pase;
  grupos: Array<{ titulo: string; lista: Tarjeta[] }>;
  onElegir: (t: Tarjeta) => void;
  onClose: () => void;
}): JSX.Element {
  const conAlgo = grupos.filter((g) => g.lista.length > 0);
  return (
    <Dialogo titleId={AGREGAR_TITLE} onClose={onClose}>
      <Cabecera id={AGREGAR_TITLE} titulo={`Agregar a ${pase.nombre}`} />
      {conAlgo.length === 0 && <p className="tb-field__hint">No queda nada sin pase.</p>}
      {conAlgo.map(function renderGrupo(g) {
        return (
          <div key={g.titulo} className="tb-field">
            <span className="tb-field__label">{g.titulo}</span>
            <div className="tb-rows" style={{ marginTop: 0 }}>
              {g.lista.map(function renderFila(t) {
                const columna = COLUMNA.get(t.status);
                return (
                  // Al elegirla pasa al pase y sale de esta lista; el diálogo sigue abierto para la siguiente.
                  <button key={t.id} type="button" className="tb-row tb-elegir" onClick={() => onElegir(t)}>
                    <span className="tb-row__main">{t.titulo}</span>
                    <span className="tb-estado" style={{ ["--tb-tone" as string]: columna?.tone }}>
                      <i aria-hidden="true" />
                      {columna?.label}
                    </span>
                    <span className="tb-elegir__mas" aria-hidden="true">
                      Agregar
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </Dialogo>
  );
}

function FechaPase({ pase, hoy, onChange }: { pase: Pase; hoy: Date; onChange: (fecha: string) => void }): JSX.Element {
  const dias = pase.fecha ? diasHasta(pase.fecha, hoy) : null;
  return (
    <>
      <span className="tb-fecha" data-vacia={!pase.fecha}>
        {pase.fecha ? `Sale ${fechaCorta(pase.fecha)}` : "Poner fecha de salida"}
        <input
          type="date"
          value={pase.fecha}
          aria-label={`Fecha del pase ${pase.nombre}`}
          onChange={(e) => onChange(e.currentTarget.value)}
          onClick={(e) => {
            // En escritorio el clic sobre el texto de un campo de fecha no abre el calendario.
            try {
              e.currentTarget.showPicker();
            } catch {
              // Navegador sin showPicker: queda el campo nativo.
            }
          }}
        />
      </span>
      {dias !== null && (
        <span className="tb-rel" data-tarde={dias < 0}>
          {dias < 0 ? `debió salir ${cuando(dias)}` : cuando(dias)}
        </span>
      )}
    </>
  );
}

interface Respuesta {
  ok?: boolean;
  error?: string;
  datos?: unknown;
  estados?: unknown;
}

export default function Tablero({
  tickets,
  yo,
  conLogin,
  admin,
}: {
  tickets: PolishTicket[];
  yo: Persona;
  /** Entró con su cuenta (si no, es local sin login). */
  conLogin: boolean;
  /** Puede crear y quitar cuentas. */
  admin: boolean;
}): JSX.Element {
  const [todo, setTodo] = useState<Todo>(TODO_VACIO);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [hueco, setHueco] = useState<Hueco | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [recienCreado, setRecienCreado] = useState<string | null>(null);
  /** Id del pase al que se le están agregando tarjetas con el diálogo. */
  const [agregandoA, setAgregandoA] = useState<string | null>(null);
  /** El diálogo de la cuenta que está abierto. */
  const [panel, setPanel] = useState<"cuentas" | "clave" | null>(null);
  const [hoy] = useState(() => new Date());

  const ayudaOculta = useSyncExternalStore(suscribirLocal, leerAyuda, vacio) !== "";
  const punteroFino = useSyncExternalStore(suscribirPuntero, hayPunteroFino, sinPunteroFino);

  const recargar = useRef<() => void>(() => {});
  /** Cambios que todavía se están guardando, y el número del último que se hizo. */
  const pendientes = useRef(0);
  const ultimo = useRef(0);

  /** Los tickets de polish que existen, con su estado de partida: lo que `aplicar` necesita. */
  const polish = useMemo(() => Object.fromEntries(tickets.map((t) => [t.slug, t.base])), [tickets]);

  // Al abrir y cada vez que se vuelve a la pestaña, para ver lo que movieron los demás.
  useEffect(() => {
    let vivo = true;
    let presentado = false;

    function usar(data: Respuesta): void {
      if (!vivo) return;
      setTodo({ datos: limpiarDatos(data.datos), estados: limpiarEstados(data.estados) });
      setCargado(true);
    }

    function cargar(): void {
      // Si mientras llega la respuesta alguien hace un cambio aquí, esta lectura ya es vieja:
      // pintarla borraría de la pantalla lo que se acaba de hacer.
      const alPedir = ultimo.current;
      const vigente = (): boolean => pendientes.current === 0 && alPedir === ultimo.current;
      fetch("/api/tablero", { cache: "no-store" })
        .then(async function leer(res) {
          const data = (await res.json()) as Respuesta;
          if (!res.ok || !data.ok) throw new Error(res.status === 401 ? "se cerró la sesión; recarga la página para entrar de nuevo" : (data.error ?? `error ${res.status}`));
          if (vigente()) usar(data);
          // Quien entra queda en la lista de personas, con su nombre al día.
          const actual = limpiarDatos(data.datos).personas[yo.id];
          if (presentado || (actual && actual.nombre === yo.nombre && actual.avatar === yo.avatar)) return;
          presentado = true;
          const res2 = await fetch("/api/tablero", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "presentarse" }) });
          const data2 = (await res2.json()) as Respuesta;
          if (res2.ok && data2.ok && vigente()) usar(data2);
        })
        .catch(function avisar(e: unknown) {
          if (vivo) setError(`No se pudo leer el tablero (${e instanceof Error ? e.message : String(e)}).`);
        });
    }

    recargar.current = cargar;
    cargar();
    window.addEventListener("focus", cargar);
    return () => {
      vivo = false;
      window.removeEventListener("focus", cargar);
    };
  }, [yo]);

  const bloqueado = !cargado;
  const { datos, estados } = todo;

  function despachar(op: Op): void {
    if (bloqueado) return;
    setError(null);
    const ahora = new Date().toISOString();
    setTodo((actual) => aplicar(actual, op, { polish, yo, ahora }));
    const numero = ++ultimo.current;
    pendientes.current++;
    fetch("/api/tablero", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(op) })
      .then(async function revisar(res) {
        const data = (await res.json()) as Respuesta;
        if (!res.ok || !data.ok) throw new Error(res.status === 401 ? "se cerró la sesión; recarga la página para entrar de nuevo" : (data.error ?? `error ${res.status}`));
        pendientes.current--;
        // Con todo guardado, la pantalla queda como el servidor: trae también lo de los demás.
        if (pendientes.current > 0) return;
        if (numero === ultimo.current) setTodo({ datos: limpiarDatos(data.datos), estados: limpiarEstados(data.estados) });
        else recargar.current();
      })
      .catch(function deshacer(e: unknown) {
        // No se guardó: se vuelve a lo que dice el servidor.
        pendientes.current--;
        setError(`No se guardó el último cambio (${e instanceof Error ? e.message : String(e)}).`);
        if (pendientes.current === 0) recargar.current();
      });
  }

  function ajustar(id: string, cambios: Cambios): void {
    despachar({ op: "ajustar", id, cambios });
  }

  // ── Tarjetas resueltas: tickets de polish + propias, con su ajuste encima ──
  const tarjetas: Tarjeta[] = (function resolver() {
    const pasesVivos = new Set(datos.pases.map((p) => p.id));
    function armar(id: string, base: Pick<Tarjeta, "titulo" | "area" | "esPolish" | "preview">, status: PolishStatus): Tarjeta {
      const a = datos.ajustes[id] ?? {};
      return {
        id,
        ...base,
        status,
        peso: a.peso,
        impacto: a.impacto,
        porque: a.porque,
        motivo: a.motivo,
        pase: a.pase && pasesVivos.has(a.pase) ? a.pase : undefined,
        forward: a.forward === true,
        responsables: a.responsables ?? [],
        notas: a.notas ?? [],
      };
    }
    const propias = datos.propias.map((p) =>
      armar(p.id, { titulo: p.titulo, esPolish: false }, datos.ajustes[p.id]?.status ?? "pendiente"),
    );
    const dePolish = tickets.map((t) =>
      armar(t.slug, { titulo: t.resumen, area: t.area, esPolish: true, preview: t.preview }, estados[t.slug] ?? t.base),
    );
    return [...propias, ...dePolish];
  })();

  // Cada tarjeta sin pase cae en la columna de su tipo; las ya hechas, aparte.
  const grupos = (function agrupar() {
    const porPase = new Map<string, Tarjeta[]>();
    const polishSinPase: Tarjeta[] = [];
    const quick: Tarjeta[] = [];
    const forward: Tarjeta[] = [];
    const hechas = { polish: [] as Tarjeta[], quick: [] as Tarjeta[], forward: [] as Tarjeta[] };
    for (const t of tarjetas) {
      if (t.pase) {
        porPase.set(t.pase, [...(porPase.get(t.pase) ?? []), t]);
        continue;
      }
      const tipo = tipoDe(t).tipo;
      const hecha = t.status === "corregido";
      if (tipo === "forward") (hecha ? hechas.forward : forward).push(t);
      else if (tipo === "polish") (hecha ? hechas.polish : polishSinPase).push(t);
      else (hecha ? hechas.quick : quick).push(t);
    }
    // Manda el orden que dejó la gente; lo que nadie movió queda al final, como llegó.
    const sitio = new Map(datos.orden.map((id, i) => [id, i]));
    const SIN_SITIO = 1e9;
    for (const lista of [...porPase.values(), polishSinPase, quick, forward]) {
      lista.sort((a, b) => (sitio.get(a.id) ?? SIN_SITIO) - (sitio.get(b.id) ?? SIN_SITIO));
    }
    return { porPase, polish: polishSinPase, quick, forward, hechas };
  })();

  // Con fecha primero, del más próximo al más lejano; sin fecha al final.
  const pasesActivos = datos.pases
    .filter((p) => !p.salio)
    .sort((a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999"));
  const pasesSalidos = datos.pases.filter((p) => p.salio);

  /** Quienes ya entraron, con uno mismo siempre incluido. */
  const personas: Record<string, Persona> = { ...datos.personas, [yo.id]: yo };

  /** La zona (un pase, pedidos o forward) que está bajo el cursor. */
  function zonaBajo(evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): string | null {
    const x = "clientX" in evento ? evento.clientX : info.point.x - window.scrollX;
    const y = "clientY" in evento ? evento.clientY : info.point.y - window.scrollY;
    // Las zonas se marcan con data-zona; se buscan al momento, no se guardan.
    for (const el of document.querySelectorAll<HTMLElement>("[data-zona]")) {
      const caja = el.getBoundingClientRect();
      if (x >= caja.left && x <= caja.right && y >= caja.top && y <= caja.bottom) return el.dataset.zona ?? null;
    }
    return null;
  }

  /** El pase de la franja de abajo (la que sale al arrastrar) que está bajo el cursor. */
  function muelleBajo(evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): string | null {
    const x = "clientX" in evento ? evento.clientX : info.point.x - window.scrollX;
    const y = "clientY" in evento ? evento.clientY : info.point.y - window.scrollY;
    for (const el of document.querySelectorAll<HTMLElement>("[data-muelle]")) {
      const caja = el.getBoundingClientRect();
      if (x >= caja.left && x <= caja.right && y >= caja.top && y <= caja.bottom) return el.dataset.muelle ?? null;
    }
    return null;
  }

  /** Las tarjetas de una lista, ya en su orden. */
  function tarjetasDe(lista: string): Tarjeta[] {
    if (lista === "polish") return grupos.polish;
    if (lista === "quick") return grupos.quick;
    if (lista === "forward") return grupos.forward;
    return grupos.porPase.get(lista.slice("pase:".length)) ?? [];
  }

  /** Dónde caería `t` si se suelta ahora: en qué lista y junto a qué tarjeta. */
  function huecoBajo(t: Tarjeta, zona: string | null, evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): Hueco | null {
    if (!zona) return null;
    const lista = listaEn(t, zona);
    const caja = document.querySelector<HTMLElement>(`[data-lista="${lista}"]`);
    if (!caja) return { lista };
    const x = "clientX" in evento ? evento.clientX : info.point.x - window.scrollX;
    const y = "clientY" in evento ? evento.clientY : info.point.y - window.scrollY;
    const enFilas = caja.dataset.flow === "grid";
    let ultima: string | undefined;
    for (const el of caja.querySelectorAll<HTMLElement>("[data-card]")) {
      const id = el.dataset.card;
      if (!id || id === t.id) continue;
      const r = el.getBoundingClientRect();
      // En filas se lee como un texto: antes si está más arriba, o en la misma fila y a la izquierda.
      const antes = enFilas ? y < r.top || (y <= r.bottom && x < r.left + r.width / 2) : y < r.top + r.height / 2;
      if (antes) return { lista, antes: id };
      ultima = id;
    }
    return { lista, ultima };
  }

  function soltar(t: Tarjeta, zona: string | null, destino: Hueco | null): void {
    if (!zona || !destino) return;
    const cambiaDeZona = zona !== zonaDe(t);
    const resto = tarjetasDe(destino.lista)
      .map((x) => x.id)
      .filter((id) => id !== t.id);
    // Sin tarjeta "antes" va tras la última a la vista (puede haber más plegadas detrás).
    let indice = resto.length;
    if (destino.antes) indice = Math.max(0, resto.indexOf(destino.antes));
    else if (destino.ultima) indice = resto.indexOf(destino.ultima) + 1;
    const ids = [...resto.slice(0, indice), t.id, ...resto.slice(indice)];
    const mismoOrden =
      !cambiaDeZona &&
      tarjetasDe(destino.lista)
        .map((x) => x.id)
        .join() === ids.join();
    if (mismoOrden) return;

    if (cambiaDeZona) {
      if (zona === "pedidos") ajustar(t.id, { pase: null, forward: false });
      else if (zona === "forward") ajustar(t.id, { forward: true });
      else ajustar(t.id, { pase: zona.slice("pase:".length) });
    }
    despachar({ op: "ordenar", ids });
  }

  /** Mete una tarjeta al final de un pase, sin arrastrar. */
  function ponerEnPase(t: Tarjeta, paseId: string): void {
    ajustar(t.id, { pase: paseId });
    despachar({ op: "ordenar", ids: [...tarjetasDe(`pase:${paseId}`).map((x) => x.id), t.id] });
  }

  function crearPase(): void {
    const pase: Pase = { id: nuevoId("pase"), nombre: "Pase nuevo", fecha: "", salio: false };
    despachar({ op: "crear-pase", pase });
    setRecienCreado(pase.id);
  }

  function marcarSalido(p: Pase, faltan: number): void {
    if (faltan > 0 && !window.confirm(`A "${p.nombre}" le ${faltan === 1 ? "queda 1 tarjeta" : `quedan ${faltan} tarjetas`} sin terminar. ¿Marcarlo como salido igual?`)) return;
    despachar({ op: "editar-pase", id: p.id, cambios: { salio: true, ...(p.fecha ? {} : { fecha: hoyIso(hoy) }) } });
  }

  function borrarPase(p: Pase, cuantas: number): void {
    const aviso = cuantas > 0 ? ` Sus ${cuantas === 1 ? "tarjeta vuelve" : `${cuantas} tarjetas vuelven`} a Pedidos.` : "";
    if (!window.confirm(`¿Borrar el pase "${p.nombre}"?${aviso}`)) return;
    despachar({ op: "borrar-pase", id: p.id });
  }

  function crearTarjeta(titulo: string, forward: boolean): void {
    despachar({ op: "crear-tarjeta", tarjeta: { id: nuevoId("t"), titulo, creada: hoyIso(hoy) }, forward });
  }

  const puedeArrastrar = punteroFino && !bloqueado;
  const tarjetaAbierta = tarjetas.find((t) => t.id === abierta);
  const paseAbierto = pasesActivos.find((p) => p.id === agregandoA);
  const arrastrada = tarjetas.find((t) => t.id === arrastrando);
  /** Los pases donde se puede soltar lo que se arrastra: todos menos el suyo. */
  const destinos = arrastrada ? pasesActivos.filter((p) => p.id !== arrastrada.pase) : [];

  function renderTarjeta(t: Tarjeta): JSX.Element {
    return (
      <TarjetaCard
        key={t.id}
        t={t}
        personas={personas}
        bloqueado={bloqueado}
        puedeArrastrar={puedeArrastrar}
        arrastrando={arrastrando === t.id}
        hueco={arrastrando && arrastrando !== t.id ? (hueco?.antes === t.id ? "antes" : hueco?.ultima === t.id ? "despues" : undefined) : undefined}
        onAbrir={() => setAbierta(t.id)}
        onTomar={() => despachar({ op: "responsables", id: t.id, accion: "tomar" })}
        onPeso={(peso) => ajustar(t.id, { peso })}
        onSacar={t.pase ? () => ajustar(t.id, { pase: null }) : undefined}
        onDragStart={() => setArrastrando(t.id)}
        onDrag={(evento, info) => {
          // La franja de abajo tapa parte de la página: si el cursor está sobre ella, manda ella.
          const muelle = muelleBajo(evento, info);
          const zona = muelle ?? zonaBajo(evento, info);
          // La zona se resalta solo si la tarjeta cambiaría de sitio; el hueco, siempre.
          setSobre(zona === zonaDe(t) ? null : zona);
          // Soltada en la franja va al final de ese pase: su lista puede no estar a la vista.
          const siguiente = muelle ? { lista: muelle } : huecoBajo(t, zona, evento, info);
          setHueco((actual) => (mismoHueco(actual, siguiente) ? actual : siguiente));
        }}
        onDragEnd={(evento, info) => {
          const muelle = muelleBajo(evento, info);
          const zona = muelle ?? zonaBajo(evento, info);
          const destino = muelle ? { lista: muelle } : huecoBajo(t, zona, evento, info);
          setArrastrando(null);
          setSobre(null);
          setHueco(null);
          soltar(t, zona, destino);
        }}
      />
    );
  }

  function renderPase(p: Pase): JSX.Element {
    const lista = grupos.porPase.get(p.id) ?? [];
    const faltan = lista.filter((t) => t.status !== "corregido").length;
    const todoListo = lista.length > 0 && faltan === 0;
    // Cuántas tarjetas hay en cada estado: eso es cada tramo de la barra. El peso no se suma.
    const tramos = ORDEN_BARRA.map((status) => ({ status, cuantas: lista.filter((t) => t.status === status).length }));
    const clave = `pase:${p.id}`;

    return (
      <section key={p.id} data-zona={clave} className="tb-pase" aria-label={`Pase ${p.nombre}`} data-over={sobre === clave}>
        <div className="tb-pase__head">
          <div className="tb-pase__id">
            <input
              key={p.nombre}
              className="tb-pase__name"
              defaultValue={p.nombre}
              maxLength={60}
              aria-label="Nombre del pase"
              autoFocus={recienCreado === p.id}
              onFocus={(e) => {
                if (recienCreado === p.id) e.currentTarget.select();
              }}
              onBlur={(e) => {
                const nombre = e.currentTarget.value.replace(/\s+/g, " ").trim();
                if (recienCreado === p.id) setRecienCreado(null);
                if (nombre && nombre !== p.nombre) despachar({ op: "editar-pase", id: p.id, cambios: { nombre } });
                else e.currentTarget.value = p.nombre;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            <div className="tb-pase__meta">
              <FechaPase pase={p} hoy={hoy} onChange={(fecha) => despachar({ op: "editar-pase", id: p.id, cambios: { fecha } })} />
              {todoListo && <span className="tb-chip-listo">Todo listo</span>}
            </div>
          </div>
          <div className="tb-pase__side">
            <Boton type="button" onClick={() => setAgregandoA(p.id)}>
              Agregar tarjetas
            </Boton>
            {lista.length > 0 && (
              <Boton type="button" variante={todoListo ? "primary" : "outline"} onClick={() => marcarSalido(p, faltan)}>
                Marcar como salido
              </Boton>
            )}
            <button type="button" className="tb-icon" aria-label={`Borrar el pase ${p.nombre}`} title="Borrar el pase" onClick={() => borrarPase(p, lista.length)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {lista.length > 0 && (
          <>
            <div className="tb-bar" role="img" aria-label={`${lista.length - faltan} de ${lista.length} listas`}>
              {tramos.map(function renderTramo(tramo) {
                if (tramo.cuantas === 0) return null;
                return <i key={tramo.status} style={{ flexGrow: tramo.cuantas, flexBasis: 0, ["--tb-tone" as string]: COLUMNA.get(tramo.status)?.tone }} />;
              })}
            </div>
            <ul className="tb-reparto">
              {tramos.map(function renderReparto(tramo) {
                return (
                  <li key={tramo.status} data-cero={tramo.cuantas === 0} style={{ ["--tb-tone" as string]: COLUMNA.get(tramo.status)?.tone }}>
                    <i aria-hidden="true" />
                    {COLUMNA.get(tramo.status)?.label} {tramo.cuantas}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="tb-tray" data-lista={clave} data-flow="grid" style={lista.length === 0 ? { marginTop: 16 } : undefined}>
          {lista.length === 0 && <div className="tb-empty">{sobre === clave ? "Suelta aquí" : "Sin tarjetas"}</div>}
          {lista.map(renderTarjeta)}
        </div>
      </section>
    );
  }

  return (
    <main style={{ flex: 1, width: "100%", maxWidth: 1240, margin: "0 auto", padding: "40px 24px 96px" }}>
      <style>{ESTILOS}</style>

      <div className="tb-top">
        <div>
          <h1 className="tb-h1">Tablero</h1>
          <p className="tb-sub">Lo que Growth le pide a dev y cuándo sale.</p>
        </div>
        <div className="tb-tools">
          {ayudaOculta && (
            <Boton type="button" onClick={() => guardarAyuda("")}>
              ¿Cómo funciona?
            </Boton>
          )}
          {conLogin ? (
            // <details> hace de menú: abre y cierra solo, con teclado incluido.
            <details className="tb-cuenta">
              <summary className="tb-yo">
                <Avatar persona={yo} />
                {yo.nombre}
              </summary>
              <div
                className="tb-cuenta__menu"
                onClick={(e) => {
                  // Elegir algo cierra el menú.
                  if (e.target instanceof HTMLButtonElement) e.currentTarget.closest("details")?.removeAttribute("open");
                }}
              >
                <p className="tb-cuenta__correo">{yo.id}</p>
                {admin && (
                  <button type="button" onClick={() => setPanel("cuentas")}>
                    Cuentas
                  </button>
                )}
                <button type="button" onClick={() => setPanel("clave")}>
                  Cambiar contraseña
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void salir().then(() => window.location.assign("/tablero"));
                  }}
                >
                  Salir
                </button>
              </div>
            </details>
          ) : (
            <span className="tb-yo" title="Sin login">
              <Avatar persona={yo} />
              {yo.nombre}
            </span>
          )}
        </div>
      </div>

      {!ayudaOculta && (
        <section className="tb-ayuda" aria-label="Cómo funciona">
          <ol className="tb-pasos">
            <li>
              <strong>Growth pide</strong>
              Un polish, un pedido o una idea, con su impacto y por qué.
            </li>
            <li>
              <strong>Dev pesa y toma</strong>
              Peso (esfuerzo) del 1 al 3. Impacto alto + peso 1 es quick win.
            </li>
            <li>
              <strong>Sale en un pase</strong>
              Dev arma el pase, le pone fecha y lo marca cuando sale.
            </li>
          </ol>
          <Boton type="button" onClick={() => guardarAyuda("oculta")}>
            Entendido
          </Boton>
        </section>
      )}

      {error && (
        <p className="tb-note tb-note--error" role="alert">
          {error}
        </p>
      )}

      {!bloqueado && (
        <ul className="tb-resumen" aria-label="Resumen">
          {RESUMEN.map(function renderCuenta(status) {
            const col = COLUMNA.get(status);
            const n = tarjetas.filter((t) => t.status === status && !t.forward).length;
            return (
              <li key={status} data-cero={n === 0} style={{ ["--tb-tone" as string]: col?.tone }}>
                <strong>{n}</strong>
                <span>
                  <i aria-hidden="true" />
                  {col?.label}
                </span>
              </li>
            );
          })}
          <li data-cero={tarjetas.filter((t) => esQuickWin(t) && t.status !== "corregido").length === 0} className="tb-resumen__qw">
            <strong>{tarjetas.filter((t) => esQuickWin(t) && t.status !== "corregido").length}</strong>
            <span>Quick wins por hacer</span>
          </li>
          <li data-cero={pasesSalidos.length === 0}>
            <strong>{pasesSalidos.length}</strong>
            <span>{pasesSalidos.length === 1 ? "Pase salió" : "Pases salieron"}</span>
          </li>
        </ul>
      )}

      <MotionConfig reducedMotion="user">
        <section className="tb-parte" aria-labelledby="tb-h-pases">
          <div className="tb-sec">
            <div>
              <h2 id="tb-h-pases" className="tb-h2">
                Pases
              </h2>
            </div>
          </div>

          {bloqueado ? (
            <div className="tb-skel" />
          ) : (
            <>
              {pasesActivos.map(renderPase)}
              <Boton type="button" tam="m" onClick={crearPase}>
                + Nuevo pase
              </Boton>
            </>
          )}

          {pasesSalidos.length > 0 && (
            <details className="tb-fold" open>
              <summary>
                {pasesSalidos.length} {pasesSalidos.length === 1 ? "pase ya salió" : "pases ya salieron"}
              </summary>
              <div className="tb-rows">
                {pasesSalidos.map(function renderSalido(p) {
                  const lista = grupos.porPase.get(p.id) ?? [];
                  return (
                    <div key={p.id} className="tb-row">
                      <span className="tb-row__main">{p.nombre}</span>
                      <span className="tb-row__meta">
                        {p.fecha ? `Salió ${fechaCorta(p.fecha)} · ` : ""}
                        {plural(lista.length, "tarjeta", "tarjetas")}
                      </span>
                      <Boton type="button" onClick={() => despachar({ op: "editar-pase", id: p.id, cambios: { salio: false } })}>
                        Reabrir
                      </Boton>
                    </div>
                  );
                })}
              </div>
            </details>
          )}
        </section>
        <section className="tb-parte" aria-labelledby="tb-h-pedidos">
          <div className="tb-sec">
            <div>
              <h2 id="tb-h-pedidos" className="tb-h2">
                Pedidos
              </h2>
            </div>
          </div>

          {bloqueado ? (
            <div className="tb-skel" />
          ) : (
            <div className="tb-cols">
              <Columna
                titulo="Polish"
                lista={grupos.polish}
                hechas={grupos.hechas.polish}
                zona="pedidos"
                listaId="polish"
                sobre={sobre === "pedidos"}
                vacio="Nada pendiente."
                pie={
                  <>
                    Se crean con <code>/polish</code>. El detalle está en <Link href="/polish">Polish</Link>.
                  </>
                }
                bloqueado={bloqueado}
                renderTarjeta={renderTarjeta}
                onAbrir={setAbierta}
              />
              <Columna
                titulo="Otros pedidos"
                lista={grupos.quick}
                hechas={grupos.hechas.quick}
                zona="pedidos"
                listaId="quick"
                sobre={sobre === "pedidos"}
                vacio="Nada pendiente."
                agregar={{
                  boton: "Agregar pedido",
                  placeholder: "Cambiar el texto del banner",
                  onCrear: (titulo) => crearTarjeta(titulo, false),
                }}
                bloqueado={bloqueado}
                renderTarjeta={renderTarjeta}
                onAbrir={setAbierta}
              />
              <Columna
                titulo="Forward"
                lista={grupos.forward}
                hechas={grupos.hechas.forward}
                zona="forward"
                listaId="forward"
                sobre={sobre === "forward"}
                vacio="Nada todavía."
                agregar={{
                  boton: "Agregar idea",
                  placeholder: "Automatizar el flujo de Prisma",
                  onCrear: (titulo) => crearTarjeta(titulo, true),
                }}
                bloqueado={bloqueado}
                renderTarjeta={renderTarjeta}
                onAbrir={setAbierta}
              />
            </div>
          )}
        </section>

      </MotionConfig>

      {tarjetaAbierta && (
        <Ficha
          key={tarjetaAbierta.id}
          tarjeta={tarjetaAbierta}
          tipo={tipoDe(tarjetaAbierta).label}
          pases={pasesActivos}
          personas={personas}
          yo={yo}
          bloqueado={bloqueado}
          onAjustar={(cambios) => ajustar(tarjetaAbierta.id, cambios)}
          onTomar={() => despachar({ op: "responsables", id: tarjetaAbierta.id, accion: "tomar" })}
          onSoltar={() => despachar({ op: "responsables", id: tarjetaAbierta.id, accion: "soltar" })}
          onPersona={(accion, a) => despachar({ op: "responsables", id: tarjetaAbierta.id, accion, a })}
          onNota={(texto) => despachar({ op: "nota", id: tarjetaAbierta.id, nota: { id: nuevoId("n"), texto } })}
          onBorrarNota={(nota) => despachar({ op: "borrar-nota", id: tarjetaAbierta.id, nota })}
          onTitulo={(titulo) => despachar({ op: "editar-tarjeta", id: tarjetaAbierta.id, titulo })}
          onBorrar={() => {
            despachar({ op: "borrar-tarjeta", id: tarjetaAbierta.id });
            setAbierta(null);
          }}
          onClose={() => setAbierta(null)}
        />
      )}
      {paseAbierto && (
        <AgregarAPase
          pase={paseAbierto}
          grupos={[
            { titulo: "Polish", lista: grupos.polish },
            { titulo: "Otros pedidos", lista: grupos.quick },
            { titulo: "Forward", lista: grupos.forward },
          ]}
          onElegir={(t) => ponerEnPase(t, paseAbierto.id)}
          onClose={() => setAgregandoA(null)}
        />
      )}
      {/* Mientras se arrastra: los pases como destinos fijos, para soltar sin desplazar la página. */}
      {arrastrada && destinos.length > 0 && (
        <div className="tb-muelle" aria-hidden="true">
          <span className="tb-muelle__rotulo">Soltar en</span>
          {destinos.map(function renderDestino(p) {
            const clave = `pase:${p.id}`;
            return (
              <span key={p.id} className="tb-muelle__pase" data-muelle={clave} data-over={sobre === clave}>
                {p.nombre}
              </span>
            );
          })}
        </div>
      )}
      {panel === "cuentas" && <Cuentas miCorreo={yo.id} onCambio={() => recargar.current()} onClose={() => setPanel(null)} />}
      {panel === "clave" && <MiClave onClose={() => setPanel(null)} />}
    </main>
  );
}
