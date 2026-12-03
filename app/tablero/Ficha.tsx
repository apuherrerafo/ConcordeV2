"use client";

import { useEffect, useRef, useState } from "react";
import type { FocusEvent, FormEvent, JSX } from "react";
import Image from "next/image";
import { POLISH_COLUMNS } from "@/app/polish/polishData";
import { Combobox } from "@/src/components/Combobox";
import Avatar from "./Avatar";
import Boton from "./Boton";
import { IMPACTOS, PESOS, esQuickWin, fechaCorta, haceCuanto, nombreCorto, personaDe, type Nota, type Op, type Pase, type Persona, type Tarjeta } from "./tableroData";

/**
 * Ficha — una tarjeta abierta sobre el tablero. A la izquierda lo que se decide de ella
 * (estado, peso, dónde va, responsables); a la derecha sus notas, mezcladas con lo que
 * le fue pasando: quién la tomó, a quién se la pasaron, cuándo cambió de estado.
 *
 * Cada control guarda al tocarlo, no hay botón "Guardar". Es también la forma de mover
 * una tarjeta sin arrastrar (teclado y pantallas táctiles).
 *
 * Usa <dialog>: el navegador atrapa el foco, cierra con Esc y devuelve el foco.
 */

type Cambios = Extract<Op, { op: "ajustar" }>["cambios"];
type AccionSobreOtra = "agregar" | "quitar" | "pasar";

const TITLE = "tb-ficha-title";
const EN_PEDIDOS = "En Pedidos, sin pase";
const EN_FORWARD = "En Forward, para más adelante";

/** Un texto que todavía no es clave del mapa: si ya está (dos pases con el mismo nombre), se le suma un número. */
function sinRepetir(mapa: Map<string, string>, texto: string): string {
  let unico = texto;
  for (let n = 2; mapa.has(unico); n++) unico = `${texto} (${n})`;
  return unico;
}
const ESTADO = new Map(POLISH_COLUMNS.map((c) => [c.status, c.label]));

/** Lo que pasó, dicho en una línea. */
function textoEvento(nota: Nota, personas: Record<string, Persona>): string {
  const quien = nombreCorto(personaDe(personas, nota.autor).nombre);
  const e = nota.evento;
  if (!e) return "";
  const otra = "a" in e ? nombreCorto(personaDe(personas, e.a).nombre) : "";
  switch (e.tipo) {
    case "creo":
      return `${quien} la creó`;
    case "tomo":
      return `${quien} la tomó`;
    case "solto":
      return `${quien} la soltó`;
    case "agrego":
      return `${quien} agregó a ${otra}`;
    case "quito":
      return `${quien} quitó a ${otra}`;
    case "paso":
      return `${quien} se la pasó a ${otra}`;
    case "estado":
      return `${quien} cambió el estado a ${ESTADO.get(e.estado) ?? e.estado}`;
  }
}

export default function Ficha({
  tarjeta,
  tipo,
  pases,
  personas,
  yo,
  bloqueado,
  onAjustar,
  onTomar,
  onSoltar,
  onPersona,
  onNota,
  onBorrarNota,
  onTitulo,
  onBorrar,
  onClose,
}: {
  tarjeta: Tarjeta;
  /** Qué es: el área si es de polish, "Quick win" o "Forward". */
  tipo: string;
  /** Pases que aún no salieron. */
  pases: Pase[];
  /** Quienes ya entraron al tablero. */
  personas: Record<string, Persona>;
  yo: Persona;
  bloqueado: boolean;
  onAjustar: (cambios: Cambios) => void;
  onTomar: () => void;
  onSoltar: () => void;
  onPersona: (accion: AccionSobreOtra, a: string) => void;
  onNota: (texto: string) => void;
  onBorrarNota: (id: string) => void;
  onTitulo: (titulo: string) => void;
  onBorrar: () => void;
  onClose: () => void;
}): JSX.Element {
  const t = tarjeta;
  const ref = useRef<HTMLDialogElement>(null);
  const hilo = useRef<HTMLDivElement>(null);
  const [ahora] = useState(() => new Date());

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const previo = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previo;
    };
  }, []);

  // Al abrir y con cada nota nueva, se ve la última.
  useEffect(() => {
    const el = hilo.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [t.notas.length]);

  const laTengo = t.responsables.includes(yo.id);

  // El Combobox del design system trabaja con textos: aquí se guarda qué hay detrás de cada uno.
  // Los sitios son los mismos de la página: las columnas de Pedidos y cada pase.
  const sitios = new Map<string, string>([
    [EN_PEDIDOS, "pedidos"],
    [EN_FORWARD, "forward"],
  ]);
  for (const p of pases) sitios.set(sinRepetir(sitios, `${p.nombre} · ${p.fecha ? `sale ${fechaCorta(p.fecha)}` : "sin fecha"}`), p.id);
  const dondeEsta = t.pase ?? (t.forward ? "forward" : "pedidos");
  // Si va en un pase que ya salió no está entre las opciones, pero se muestra igual.
  const sitioActual = [...sitios].find(([, id]) => id === dondeEsta)?.[0] ?? "En un pase que ya salió";

  const otras = new Map<string, string>();
  for (const p of Object.values(personas).sort((a, b) => a.nombre.localeCompare(b.nombre))) {
    if (p.id !== yo.id && !t.responsables.includes(p.id)) otras.set(sinRepetir(otras, p.nombre), p.id);
  }

  function alElegirSitio(texto: string): void {
    const id = sitios.get(texto);
    if (!id || id === dondeEsta) return;
    if (id === "pedidos") onAjustar({ pase: null, forward: false });
    else if (id === "forward") onAjustar({ forward: true });
    else onAjustar({ pase: id });
  }

  function alElegirPersona(accion: AccionSobreOtra, texto: string): void {
    const id = otras.get(texto);
    if (id) onPersona(accion, id);
  }

  /** Al abrirse un Combobox, la ficha se desplaza lo justo para que su lista se vea entera. */
  function mostrarLista(e: FocusEvent<HTMLDivElement>): void {
    const caja = e.currentTarget;
    // La lista aparece en el siguiente cuadro, cuando el Combobox ya se pintó abierto.
    window.requestAnimationFrame(() => caja.querySelector(".fl-combo__list")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  function alAnotar(e: FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    const campo = e.currentTarget.elements.namedItem("nota");
    if (!(campo instanceof HTMLTextAreaElement)) return;
    const escrito = campo.value.trim();
    if (!escrito) return;
    onNota(escrito);
    campo.value = "";
  }

  return (
    <dialog
      ref={ref}
      className="tb-dialog tb-dialog--ficha"
      aria-labelledby={TITLE}
      onClose={onClose}
      onClick={(e) => {
        // El contenido ocupa todo el diálogo: si el clic llega al <dialog>, fue en el fondo.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="tb-dialog__in">
        <div className="tb-dialog__head">
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="tb-area">{t.esPolish ? `Polish · ${t.area}` : tipo}</span>
            {t.esPolish ? (
              <h2 id={TITLE} className="tb-dialog__title">
                {t.titulo}
              </h2>
            ) : (
              <>
                <h2 id={TITLE} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {t.titulo}
                </h2>
                <input
                  key={t.titulo}
                  className="tb-input tb-dialog__titleinput"
                  defaultValue={t.titulo}
                  maxLength={120}
                  aria-label="Título de la tarjeta"
                  disabled={bloqueado}
                  onBlur={(e) => {
                    const titulo = e.currentTarget.value.trim();
                    if (titulo && titulo !== t.titulo) onTitulo(titulo);
                    else e.currentTarget.value = t.titulo;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
              </>
            )}
          </div>
          <button type="button" className="tb-icon" aria-label="Cerrar" onClick={() => ref.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="tb-ficha">
          <div className="tb-ficha__datos">
            {t.esPolish && (
              <div className="tb-prev">
                {t.preview && (
                  <Image
                    src={t.preview}
                    alt=""
                    width={960}
                    height={600}
                    sizes="(max-width: 760px) 90vw, 500px"
                    onError={(e) => {
                      // Si falta el archivo no queda el ícono de imagen rota.
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <a href={`/polish/${t.id}`}>Ver la corrección completa</a>
              </div>
            )}

            <div className="tb-field">
              <span className="tb-field__label" id="tb-f-estado">Estado</span>
              <div className="tb-seg" role="group" aria-labelledby="tb-f-estado">
                {POLISH_COLUMNS.map(function renderEstado(col) {
                  return (
                    <button
                      key={col.status}
                      type="button"
                      aria-pressed={col.status === t.status}
                      disabled={bloqueado}
                      style={{ ["--tb-tone" as string]: col.tone }}
                      onClick={() => onAjustar({ status: col.status })}
                    >
                      <i aria-hidden="true" />
                      {col.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {t.status === "bloqueado" && (
              <Linea
                key={`motivo-${t.motivo ?? ""}`}
                label="Qué la bloquea"
                valor={t.motivo}
                placeholder="Ej.: falta el endpoint de backend"
                disabled={bloqueado}
                onGuardar={(motivo) => onAjustar({ motivo })}
              />
            )}

            <div className="tb-field">
              <span className="tb-field__label" id="tb-f-peso">Peso</span>
              <div className="tb-seg" role="group" aria-labelledby="tb-f-peso">
                <button type="button" aria-pressed={t.peso === undefined} disabled={bloqueado} onClick={() => onAjustar({ peso: null })}>
                  Sin peso
                </button>
                {PESOS.map(function renderPeso(p) {
                  return (
                    <button key={p} type="button" aria-pressed={t.peso === p} disabled={bloqueado} onClick={() => onAjustar({ peso: p })}>
                      {p}
                    </button>
                  );
                })}
              </div>
              <p className="tb-field__hint">Esfuerzo para dev, del 1 al 3.</p>
            </div>

            <div className="tb-field">
              <span className="tb-field__label" id="tb-f-impacto">Impacto</span>
              <div className="tb-seg" role="group" aria-labelledby="tb-f-impacto">
                <button type="button" aria-pressed={t.impacto === undefined} disabled={bloqueado} onClick={() => onAjustar({ impacto: null })}>
                  Sin impacto
                </button>
                {IMPACTOS.map(function renderImpacto(i) {
                  return (
                    <button key={i.valor} type="button" aria-pressed={t.impacto === i.valor} disabled={bloqueado} onClick={() => onAjustar({ impacto: i.valor })}>
                      {i.label}
                    </button>
                  );
                })}
              </div>
              <p className="tb-field__hint">{esQuickWin(t) ? "Quick win: impacto alto y peso 1." : "Cuánto le importa al negocio. Impacto alto con peso 1 es quick win."}</p>
            </div>

            <Linea
              key={`porque-${t.porque ?? ""}`}
              label="Por qué importa"
              valor={t.porque}
              placeholder="Una línea: qué gana el usuario o el negocio"
              disabled={bloqueado}
              onGuardar={(porque) => onAjustar({ porque })}
            />

            <div onFocusCapture={mostrarLista}>
              <Combobox label="Dónde está" value={sitioActual} onChange={alElegirSitio} options={[...sitios.keys()]} placeholder="Elige dónde" disabled={bloqueado} />
            </div>

            <div className="tb-field">
              <span className="tb-field__label" id="tb-f-resp">Responsables</span>
              {t.responsables.length === 0 ? (
                <p className="tb-field__hint">Nadie la tiene.</p>
              ) : (
                <ul className="tb-gente" aria-labelledby="tb-f-resp">
                  {t.responsables.map(function renderResponsable(id) {
                    const p = personaDe(personas, id);
                    return (
                      <li key={id}>
                        <Avatar persona={p} />
                        {p.nombre}
                        {id !== yo.id && (
                          <button type="button" className="tb-gente__x" aria-label={`Quitar a ${p.nombre}`} disabled={bloqueado} onClick={() => onPersona("quitar", id)}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                            </svg>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="tb-field__row">
                {laTengo ? (
                  <Boton type="button" disabled={bloqueado} onClick={onSoltar}>
                    Soltarla
                  </Boton>
                ) : (
                  <Boton type="button" variante="primary" disabled={bloqueado} onClick={onTomar}>
                    La tomo
                  </Boton>
                )}
              </div>
              {otras.size > 0 && (
                // Se abren hacia arriba: están al final de la ficha y hacia abajo no cabe la lista.
                <div className="tb-quien" onFocusCapture={mostrarLista}>
                  <Combobox
                    label="Agregar a alguien"
                    value=""
                    onChange={(texto) => alElegirPersona("agregar", texto)}
                    options={[...otras.keys()]}
                    placeholder="Elige a quién"
                    disabled={bloqueado}
                  />
                  {laTengo && (
                    <Combobox
                      label="Pasársela a alguien"
                      value=""
                      onChange={(texto) => alElegirPersona("pasar", texto)}
                      options={[...otras.keys()]}
                      placeholder="Elige a quién"
                      disabled={bloqueado}
                    />
                  )}
                </div>
              )}
            </div>

            {!t.esPolish && (
              <div>
                <Boton type="button"
                  disabled={bloqueado}
                  onClick={() => {
                    if (window.confirm(`¿Borrar "${t.titulo}"? No se puede deshacer.`)) onBorrar();
                  }}
                >
                  Borrar tarjeta
                </Boton>
              </div>
            )}
          </div>

          <div className="tb-ficha__notas">
            <span className="tb-field__label" id="tb-f-notas">Notas</span>
            <div ref={hilo} className="tb-hilo" role="log" aria-labelledby="tb-f-notas">
              {t.notas.length === 0 && <p className="tb-field__hint">Sin notas.</p>}
              {t.notas.map(function renderNota(n) {
                if (n.texto === undefined) {
                  return (
                    <p key={n.id} className="tb-hilo__evento">
                      {textoEvento(n, personas)} <span>· {haceCuanto(n.fecha, ahora)}</span>
                    </p>
                  );
                }
                const autor = personaDe(personas, n.autor);
                return (
                  <div key={n.id} className="tb-hilo__nota">
                    <Avatar persona={autor} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p className="tb-hilo__quien">
                        <strong>{autor.nombre}</strong>
                        <span>{haceCuanto(n.fecha, ahora)}</span>
                        {n.autor === yo.id && (
                          <button type="button" disabled={bloqueado} onClick={() => onBorrarNota(n.id)}>
                            Borrar
                          </button>
                        )}
                      </p>
                      <p className="tb-hilo__texto">{n.texto}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <form className="tb-anotar" onSubmit={alAnotar}>
              <textarea
                name="nota"
                className="tb-input"
                rows={2}
                maxLength={1000}
                placeholder="Escribe una nota"
                aria-label="Nota nueva"
                disabled={bloqueado}
                onKeyDown={(e) => {
                  // Ctrl o Cmd + Enter la envía; Enter solo hace un salto de línea.
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit();
                }}
              />
              <Boton type="submit" variante="primary" disabled={bloqueado}>
                Agregar nota
              </Boton>
            </form>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Un texto de una línea que se guarda al salir del campo. Vacío lo borra. */
function Linea({
  label,
  valor,
  placeholder,
  disabled,
  onGuardar,
}: {
  label: string;
  valor?: string;
  placeholder: string;
  disabled: boolean;
  onGuardar: (texto: string | null) => void;
}): JSX.Element {
  return (
    <label className="tb-field">
      <span className="tb-field__label">{label}</span>
      <input
        className="tb-input"
        defaultValue={valor ?? ""}
        maxLength={140}
        placeholder={placeholder}
        disabled={disabled}
        onBlur={(e) => {
          const nuevo = e.currentTarget.value.replace(/\s+/g, " ").trim();
          if (nuevo !== (valor ?? "")) onGuardar(nuevo || null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
