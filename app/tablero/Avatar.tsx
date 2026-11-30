import type { JSX } from "react";
import { iniciales, type Persona } from "./tableroData";

/**
 * Avatar — la foto de Google de una persona o, si no tiene, sus iniciales.
 * Es <img> y no next/image: la foto viene de los servidores de Google, ya es chica
 * (se pide a 96 px) y no hace falta declarar ese dominio en next.config.
 */
export default function Avatar({ persona, grande = false }: { persona: Persona; grande?: boolean }): JSX.Element {
  if (persona.avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="tb-avatar" data-grande={grande} src={persona.avatar} alt="" title={persona.nombre} referrerPolicy="no-referrer" draggable={false} />
    );
  }
  return (
    <span className="tb-avatar" data-grande={grande} title={persona.nombre} aria-hidden="true">
      {iniciales(persona.nombre)}
    </span>
  );
}
