"use client";

import { useEffect, useRef } from "react";
import type { JSX, ReactNode } from "react";

/**
 * Dialogo — la hoja que se abre encima del tablero (cuentas, contraseña, agregar
 * tarjetas a un pase). Usa <dialog>: el navegador atrapa el foco, cierra con Esc y
 * devuelve el foco a donde estaba. Un clic fuera de la hoja también la cierra.
 */
export default function Dialogo({ titleId, onClose, children }: { titleId: string; onClose: () => void; children: ReactNode }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // El tablero de atrás no se desplaza mientras hay algo abierto.
    const previo = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previo;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="tb-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // Si el clic llega al <dialog> mismo, fue fuera de la hoja.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="tb-dialog__in">{children}</div>
    </dialog>
  );
}

/** Título y botón de cerrar. */
export function Cabecera({ id, titulo }: { id: string; titulo: string }): JSX.Element {
  return (
    <div className="tb-dialog__head">
      <h2 id={id} className="tb-dialog__title" style={{ marginTop: 0 }}>
        {titulo}
      </h2>
      <button type="button" className="tb-icon" aria-label="Cerrar" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
