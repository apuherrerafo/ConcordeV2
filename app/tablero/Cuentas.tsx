"use client";

import { useEffect, useState } from "react";
import type { FormEvent, JSX } from "react";
import { cambiarClave } from "@/app/_lib/supabaseNavegador";
import type { Cuenta } from "@/app/api/tablero/usuarios/route";
import Boton from "./Boton";
import Dialogo, { Cabecera } from "./Dialogo";
import { haceCuanto } from "./tableroData";

/**
 * Cuentas — el panel donde un admin crea cuentas, les pone una contraseña nueva o las
 * quita. Crear es nombre y correo: el tablero inventa una contraseña temporal y la
 * muestra una sola vez para copiarla y pasársela a la persona.
 *
 * MiClave — cualquiera cambia su propia contraseña.
 */

interface Respuesta {
  ok?: boolean;
  error?: string;
  cuentas?: Cuenta[];
  cuenta?: Cuenta;
  clave?: string;
}

async function pedir(metodo: "GET" | "POST" | "PATCH" | "DELETE", datos?: Record<string, unknown>): Promise<Respuesta> {
  const res = await fetch("/api/tablero/usuarios", {
    method: metodo,
    cache: "no-store",
    ...(datos ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as Respuesta;
  if (!res.ok || !data.ok) throw new Error(data.error ?? `error ${res.status}`);
  return data;
}

/** La contraseña temporal recién creada: se ve una vez, con un botón para copiarla junto al correo. */
function Entrega({ correo, clave }: { correo: string; clave: string }): JSX.Element {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="tb-entrega" role="status">
      <div>
        <p className="tb-entrega__quien">{correo}</p>
        <p className="tb-entrega__clave">{clave}</p>
      </div>
      <Boton type="button"
        onClick={() => {
          void navigator.clipboard.writeText(`Tablero de Concorde\nCorreo: ${correo}\nContraseña: ${clave}`).then(() => {
            setCopiado(true);
            window.setTimeout(() => setCopiado(false), 1600);
          });
        }}
      >
        {copiado ? "Copiado" : "Copiar"}
      </Boton>
      <p className="tb-field__hint">No se vuelve a mostrar. Pásasela; puede cambiarla al entrar.</p>
    </div>
  );
}

const CUENTAS_TITLE = "tb-cuentas-title";

export default function Cuentas({ miCorreo, onCambio, onClose }: { miCorreo: string; onCambio: () => void; onClose: () => void }): JSX.Element {
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [entrega, setEntrega] = useState<{ correo: string; clave: string } | null>(null);
  const [ahora] = useState(() => new Date());

  useEffect(() => {
    let vivo = true;
    pedir("GET")
      .then((data) => {
        if (vivo) setCuentas(data.cuentas ?? []);
      })
      .catch((e: unknown) => {
        if (vivo) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      vivo = false;
    };
  }, []);

  /** Corre una acción contra el servidor, con el botón bloqueado y el error a la vista. */
  async function hacer(accion: () => Promise<void>): Promise<void> {
    setOcupado(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setOcupado(false);
  }

  function alCrear(e: FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = new FormData(form);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const correo = String(datos.get("correo") ?? "").trim().toLowerCase();
    if (!nombre || !correo) return;
    void hacer(async () => {
      const data = await pedir("POST", { nombre, correo, admin: datos.get("admin") === "on" });
      if (data.cuenta) setCuentas((actual) => [...(actual ?? []), data.cuenta as Cuenta].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      if (data.clave) setEntrega({ correo, clave: data.clave });
      // Listo para la siguiente: el formulario queda vacío y con el foco en el nombre.
      form.reset();
      form.querySelector<HTMLInputElement>('input[name="nombre"]')?.focus();
      onCambio();
    });
  }

  function nuevaClave(c: Cuenta): void {
    if (!window.confirm(`¿Poner una contraseña nueva a ${c.nombre}? La que tiene deja de servir.`)) return;
    void hacer(async () => {
      const data = await pedir("PATCH", { id: c.id });
      if (data.clave) setEntrega({ correo: c.correo, clave: data.clave });
    });
  }

  function quitar(c: Cuenta): void {
    if (!window.confirm(`¿Quitar la cuenta de ${c.nombre}? Ya no podrá entrar.`)) return;
    void hacer(async () => {
      await pedir("DELETE", { id: c.id });
      setCuentas((actual) => (actual ?? []).filter((x) => x.id !== c.id));
      setEntrega(null);
      onCambio();
    });
  }

  return (
    <Dialogo titleId={CUENTAS_TITLE} onClose={onClose}>
      <Cabecera id={CUENTAS_TITLE} titulo="Cuentas" />

      <form className="tb-field" onSubmit={alCrear}>
        <span className="tb-field__label">Cuenta nueva</span>
        <div className="tb-field__row">
          <input name="nombre" className="tb-input" placeholder="Nombre" maxLength={60} aria-label="Nombre" autoComplete="off" required />
          <input name="correo" type="email" className="tb-input" placeholder="Correo" aria-label="Correo" autoComplete="off" required />
        </div>
        <div className="tb-field__row" style={{ justifyContent: "space-between" }}>
          <label className="tb-check">
            <input type="checkbox" name="admin" />
            Puede crear cuentas
          </label>
          <Boton type="submit" variante="primary" disabled={ocupado}>
            Crear cuenta
          </Boton>
        </div>
      </form>

      {entrega && <Entrega key={entrega.clave} correo={entrega.correo} clave={entrega.clave} />}
      {error && (
        <p className="tb-note tb-note--error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      <div className="tb-field">
        <span className="tb-field__label">{cuentas ? `Con acceso (${cuentas.length})` : "Con acceso"}</span>
        {cuentas === null && !error && <p className="tb-field__hint">Cargando</p>}
        {cuentas && (
          <div className="tb-rows" style={{ marginTop: 0 }}>
            {cuentas.map(function renderCuenta(c) {
              return (
                <div key={c.id} className="tb-row">
                  <span className="tb-row__main">
                    {c.nombre}
                    {c.admin && <span className="tb-rol">Admin</span>}
                    <span className="tb-row__meta" style={{ display: "block", fontWeight: 400 }}>
                      {c.correo} · {c.ultimaEntrada ? `entró ${haceCuanto(c.ultimaEntrada, ahora)}` : "aún no entra"}
                    </span>
                  </span>
                  <Boton type="button" disabled={ocupado} onClick={() => nuevaClave(c)}>
                    Nueva contraseña
                  </Boton>
                  {c.correo !== miCorreo && (
                    <Boton type="button" disabled={ocupado} onClick={() => quitar(c)}>
                      Quitar
                    </Boton>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Dialogo>
  );
}

const CLAVE_TITLE = "tb-clave-title";

export function MiClave({ onClose }: { onClose: () => void }): JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<"quieto" | "guardando" | "listo">("quieto");

  async function alGuardar(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const nueva = String(datos.get("nueva") ?? "");
    if (nueva !== String(datos.get("otra") ?? "")) {
      setError("Las dos no coinciden.");
      return;
    }
    setEstado("guardando");
    setError(null);
    const problema = await cambiarClave(nueva);
    if (problema) {
      setError(`No se pudo cambiar (${problema}).`);
      setEstado("quieto");
      return;
    }
    setEstado("listo");
  }

  return (
    <Dialogo titleId={CLAVE_TITLE} onClose={onClose}>
      <Cabecera id={CLAVE_TITLE} titulo="Cambiar contraseña" />
      {estado === "listo" ? (
        <p className="tb-note tb-note--ok" role="status" style={{ margin: 0 }}>
          Contraseña cambiada.
        </p>
      ) : (
        <form style={{ display: "contents" }} onSubmit={(e) => void alGuardar(e)}>
          <div className="tb-field">
            <label className="tb-field__label" htmlFor="tb-clave-nueva">Contraseña nueva</label>
            <input id="tb-clave-nueva" name="nueva" type="password" className="tb-input" minLength={8} autoComplete="new-password" autoFocus required />
            <p className="tb-field__hint">Mínimo 8 caracteres.</p>
          </div>
          <div className="tb-field">
            <label className="tb-field__label" htmlFor="tb-clave-otra">Otra vez</label>
            <input id="tb-clave-otra" name="otra" type="password" className="tb-input" minLength={8} autoComplete="new-password" required />
          </div>
          {error && (
            <p className="tb-note tb-note--error" role="alert" style={{ margin: 0 }}>
              {error}
            </p>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Boton type="submit" variante="primary" disabled={estado === "guardando"}>
              Guardar
            </Boton>
          </div>
        </form>
      )}
    </Dialogo>
  );
}
