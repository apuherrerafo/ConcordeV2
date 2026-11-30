import type { JSX } from "react";
import Button, { type ButtonProps } from "@/src/components/Button";

/**
 * Boton — el Button del design system (src/components/Button) a la medida del tablero.
 *
 * El del DS mide 48 px de alto con 56 px de aire a los lados: está pensado para una
 * acción por pantalla. En un tablero hay muchos y van dentro de tarjetas, así que aquí
 * se le da tamaño con `tam`; el color, el borde, el brillo y las animaciones son los
 * del DS, sin tocar.
 *
 *  - variante "primary": la acción principal de cada sitio.
 *  - variante "outline" (por defecto): todo lo demás.
 *  - tam "s" 32 px (por defecto), "m" 40 px, "l" el tamaño original del DS.
 */
export default function Boton({
  variante = "outline",
  tam = "s",
  ancho = false,
  className,
  ...resto
}: Omit<ButtonProps, "variant"> & {
  variante?: "primary" | "outline" | "secondary";
  tam?: "s" | "m" | "l";
  /** Ocupa todo el ancho de su contenedor. */
  ancho?: boolean;
}): JSX.Element {
  const clases = ["tb-ds", `tb-ds--${tam}`, ancho ? "tb-ds--ancho" : "", className ?? ""].filter(Boolean).join(" ");
  return <Button variant={variante} className={clases} {...resto} />;
}
