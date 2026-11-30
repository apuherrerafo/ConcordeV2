"use client";

import { useState } from "react";
import type { FormEvent, JSX } from "react";
import { entrar } from "@/app/_lib/supabaseNavegador";
import Boton from "./Boton";
import { ESTILOS } from "./tableroEstilos";

/**
 * Entrar — lo que ve quien abre /tablero sin haber entrado: correo y contraseña.
 * No hay "crear cuenta": las cuentas las crea un admin desde el tablero.
 * También avisa cuando el login todavía no está conectado en este despliegue.
 */

export default function Entrar({ configurado }: { configurado: boolean }): JSX.Element {
  const [entrando, setEntrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function alEnviar(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const correo = String(datos.get("correo") ?? "").trim();
    const clave = String(datos.get("clave") ?? "");
    if (!correo || !clave) return;
    setEntrando(true);
    setError(null);
    const problema = await entrar(correo, clave);
    if (problema) {
      setError(problema);
      setEntrando(false);
      return;
    }
    // La sesión ya está en las cookies: al recargar, el servidor pinta el tablero.
    window.location.assign("/tablero");
  }

  return (
    <main className="tb-entrar">
      <style>{ESTILOS}</style>
      <div className="tb-entrar__caja">
        <h1 className="tb-h1">Tablero</h1>
        {configurado ? (
          <form className="tb-entrar__form" onSubmit={(e) => void alEnviar(e)}>
            <div className="tb-field">
              <label className="tb-field__label" htmlFor="tb-correo">Correo</label>
              <input id="tb-correo" name="correo" type="email" className="tb-input" autoComplete="username" autoFocus required />
            </div>
            <div className="tb-field">
              <label className="tb-field__label" htmlFor="tb-clave">Contraseña</label>
              <input id="tb-clave" name="clave" type="password" className="tb-input" autoComplete="current-password" required />
            </div>
            {error && (
              <p className="tb-note tb-note--error" role="alert" style={{ margin: 0 }}>
                {error}
              </p>
            )}
            <Boton type="submit" variante="primary" tam="l" ancho disabled={entrando}>
              {entrando ? "Entrando" : "Entrar"}
            </Boton>
          </form>
        ) : (
          <>
            <p className="tb-sub">Falta conectar el login en este despliegue.</p>
            <p className="tb-field__hint">
              Faltan en Vercel las variables de Supabase: <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> y <code>SUPABASE_SECRET_KEY</code>. Los pasos están en{" "}
              <code>app/tablero/README.md</code>.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
