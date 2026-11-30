import type { JSX } from "react";
import type { Metadata } from "next";
import Header from "@/app/_components/Header";
import { quienEntra } from "@/app/_lib/acceso";
import { REPORT_ENTRIES } from "@/app/reporte/reportData";
import { previewDe, splitTitle, type PolishTicket } from "@/app/polish/polishData";
import Entrar from "./Entrar";
import Tablero from "./Tablero";

/**
 * /tablero — lo que Growth le pide a dev y en qué pase sale.
 *
 * No es un tablero de columnas por estado. Arriba van los pedidos sin pase, en tres
 * columnas por tipo (Polish, Quick wins, Forward); abajo los pases: lo que sale junto
 * a producción, con fecha.
 *
 * Para verlo hay que entrar con correo y contraseña (app/_lib/acceso.ts).
 * Los tickets de /polish aparecen aquí como tarjetas; el detalle de cada corrección
 * sigue en /polish/{slug}.
 */

export const metadata: Metadata = { title: "Tablero · Concorde" };
// Quién entra se decide en cada petición: esta página nunca se genera de antemano.
export const dynamic = "force-dynamic";

export default async function TableroPage(): Promise<JSX.Element> {
  const acceso = await quienEntra();

  const tickets: PolishTicket[] = REPORT_ENTRIES.map(function toTicket(e) {
    return {
      slug: e.slug,
      ...splitTitle(e.title),
      date: e.date,
      base: e.status,
      codeLink: e.codeLink,
      handoffLink: e.handoffLink,
      preview: previewDe(e),
    };
  });

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--ui-subtle)",
        color: "var(--ui-ink)",
        fontFamily: "var(--vmc-font-display, 'Plus Jakarta Sans', -apple-system, sans-serif)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Header active="tablero" />
      {acceso.tipo === "local" || acceso.tipo === "sesion" ? (
        <Tablero tickets={tickets} yo={acceso.yo} conLogin={acceso.tipo === "sesion"} admin={acceso.tipo === "sesion" && acceso.admin} />
      ) : (
        <Entrar configurado={acceso.tipo !== "sin-configurar"} />
      )}
    </div>
  );
}
