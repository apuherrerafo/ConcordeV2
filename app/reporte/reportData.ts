/**
 * reportData.ts — Bitácora de correcciones Original ↔ Concorde.
 *
 * Módulo plano (sin "use client"): lo importa la página server/client sin cruzar
 * la barrera de cliente. Cada entrada del array es UNA corrección.
 *
 * Cómo agregar una corrección:
 *  1. Guarda las 2 imágenes en  public/assets/reporte/<slug>-original.png
 *     y  public/assets/reporte/<slug>-concorde.png
 *  2. Añade un objeto ReportEntry al array REPORT_ENTRIES (el más nuevo arriba).
 *  3. Rellena problem (qué está mal), fix (cómo se corrige) y los dos bloques de código.
 */

export type ReportEntry = {
  /** Identificador único, kebab-case. Se usa como ancla (#slug) y para el nombre de las imágenes. */
  slug: string;
  /** Título corto de la corrección. */
  title: string;
  /** Fecha en formato legible, e.g. "17 jul 2026". */
  date: string;
  /** Columna inicial del ticket en /polish. Después manda el tablero: lo que se mueve allí
   *  se guarda aparte (ver app/api/polish/route.ts) y pisa este valor. */
  status: "corregido" | "en-revision" | "en-progreso" | "bloqueado" | "pendiente";
  /** Imagen(es) de referencia (original / bitácora). Ruta pública o array si son varias. */
  originalImage: string | string[];
  /** Video (mp4) para el lado Producción, EN LUGAR de la imagen (p. ej. para mostrar un delay). */
  originalVideo?: string;
  /** Un cuadro del video (jpg) para la miniatura del tablero /polish y como portada del video. */
  originalPoster?: string;
  /** Imagen(es) del resultado en Concorde. Ruta pública o array si son varias. */
  concordeImage: string | string[];
  /** Ruta de un bloque real a embeber en iframe en el lado Concorde, EN LUGAR de la imagen. */
  concordeEmbed?: string;
  /** Lado Concorde: "like-demo" renderiza los componentes del like; "cardviewer-demo"
   *  renderiza el visor de imágenes (CardViewer); "selector-fecha-demo" renderiza
   *  el dropdown de fecha propuesto (live, clickeable); "actividad-empty-demo"
   *  renderiza el empty-state propuesto de «Tu actividad»; "none" oculta el panel
   *  (para reportes de solo-Producción, p. ej. un video). */
  concordeComponent?: "like-demo" | "cardviewer-demo" | "selector-fecha-demo" | "actividad-empty-demo" | "none";
  /** Qué está mal — descripción del problema. Soporta varios párrafos (array de strings). */
  problem: string[];
  /** Posible causa (opcional) — una línea corta, sin relleno. */
  cause?: string;
  /** Cómo se corrige — explicación redactada de la solución. Varios párrafos. */
  fix: string[];
  /** Lenguaje para el resaltado visual del bloque de código, e.g. "tsx", "css". */
  codeLang?: string;
  /** Código original / de referencia. */
  codeOriginal?: string;
  /** Código de Concorde (el que se corrige / corrigió). */
  codeConcorde?: string;
  /** Link al bloque Concorde. Se muestra como "ver código Concorde" en el lado Concorde. */
  codeLink?: string;
  /** Link al handoff del componente. Se muestra como "ver handoff" junto al código Concorde. */
  handoffLink?: string;
};

export const REPORT_ENTRIES: ReportEntry[] = [
  // ────────────────────────────────────────────────────────────────
  // Las entradas se agregan aquí. La más reciente va PRIMERO (arriba).
  // Envíame las imágenes + explicación + código y yo relleno esto.
  // ────────────────────────────────────────────────────────────────
  {
    slug: "actividad-empty-state-pills-grises",
    title: "Tu actividad — sin actividad, muestra 4 pills grises vacías",
    date: "4 ago 2026",
    status: "pendiente",
    originalImage: "/assets/reporte/actividad-empty-state-pills-grises-original.png",
    concordeImage: "",
    // Live preview del empty-state propuesto.
    concordeComponent: "actividad-empty-demo",
    problem: [
      "En «Tu actividad», sin actividad, se muestran las 4 pills (Ganadas, Consignaciones…) en gris vacío. Se ven como placeholders rotos y desaprovechan el espacio.",
    ],
    fix: [
      "Cuando no hay actividad, ocultar las pills y mostrar un empty-state centrado: icono, el mensaje «Aún no tienes participaciones en subastas.» y un link «Ver ofertas».",
    ],
    codeLang: "tsx",
    // Código real de Producción: las 4 pills grises + el texto.
    codeOriginal: `// Producción — sin actividad: 4 pills grises vacías + texto
<section className="rounded-2xl bg-white p-4 shadow-... flex h-full flex-col">
  <header className="border-b border-[#e1e3e2] pb-4">
    {/* brackets + «Tu actividad» */}
  </header>

  <div className="mt-7">
    <div className="grid grid-cols-2 gap-x-8 gap-y-7">
      <div className="h-10 rounded-full bg-[#d3d6df] w-full"></div>
      <div className="h-10 rounded-full bg-[#d3d6df] w-full"></div>
      <div className="h-10 rounded-full bg-[#d3d6df] w-full"></div>
      <div className="h-10 rounded-full bg-[#d3d6df] w-full"></div>
    </div>
  </div>

  <p className="mt-3 text-sm text-[#3b1782]">
    Aún no tienes participaciones en subastas.
  </p>
</section>`,
    // Mejora RECOMENDADA (live al lado): empty-state con icono + mensaje + link.
    codeConcorde: `// Mejora recomendada: empty-state centrado (icono + mensaje + link).
// Base: ActivityCard del bloque zona (src/components/ActivityCard.tsx).
// Cuando NO hay actividad, en vez de las pills grises:

function TuActividad({ items }) {
  const vacio = items.length === 0;

  return (
    <section className="actcard">
      <div className="actcard__header">
        <CardTitle title="TU ACTIVIDAD" />
      </div>
      <div className="actcard__divider" />

      {vacio ? (
        // Empty-state: icono + texto de producción + link «Ver ofertas»
        <div style={{ flex: 1, display: "flex", flexDirection: "column",
                      alignItems: "center", justifyContent: "center",
                      gap: 8, textAlign: "center", padding: "8px 16px" }}>
          <ActividadEmptyIcon />
          <p style={{ margin: 0, fontSize: 13, color: "#3b1782" }}>
            Aún no tienes participaciones en subastas.
          </p>
          {/* href: la ruta real del listado de ofertas (a confirmar con el equipo) */}
          <a href={urlListadoOfertas} style={{ display: "inline-flex", alignItems: "center",
             gap: 4, fontSize: 13, fontWeight: 600, color: "#ED8936",
             textDecoration: "none" }}>
            Ver ofertas <span aria-hidden="true">›</span>
          </a>
        </div>
      ) : (
        <div className="actcard__grid">{/* pills con datos */}</div>
      )}
    </section>
  );
}`,
  },
  {
    slug: "visitas-selector-fecha-nativo",
    title: "Visitas — el selector de fecha nativo rompe la estética",
    date: "4 ago 2026",
    status: "pendiente",
    originalImage: "/assets/reporte/visitas-selector-fecha-nativo-original.png",
    concordeImage: "",
    // Live preview del dropdown propuesto (clickeable), no una imagen.
    concordeComponent: "selector-fecha-demo",
    problem: [
      "«Seleccionar Fecha» es un select nativo. Cerrado se ve bien, pero al abrirlo el desplegable lo pinta el navegador (en Chrome, gris) y rompe la estética de la card.",
    ],
    cause: "El select nativo no permite estilar su desplegable (colores, tipografía, check, hover), así que se ve distinto en cada navegador.",
    fix: [
      "Reemplazarlo por un desplegable propio con la estética de la card (borde morado, radio completo, opción activa con check morado y hover).",
      "Cubrir lo que el nativo trae gratis: cerrar al clic-fuera y navegación por teclado (Esc, flechas, Enter).",
    ],
    codeLang: "tsx",
    // Código real de Producción: el select nativo (el que rompe la estética al abrirse).
    codeOriginal: `// Producción — select NATIVO: el desplegable lo pinta el navegador
<label className="relative block w-full">
  <span className="sr-only">Seleccionar Fecha</span>
  <select className="h-10 w-full appearance-none rounded-full
                     border border-[#5f3ed8] bg-white px-4 pr-14
                     text-[12px] text-[#99a1af]">
    <option value="">Seleccionar Fecha</option>
    <option value="2026-08-07">viernes, 07 de agosto</option>
  </select>
  {/* íconos calendario + chevron */}
  <span className="pointer-events-none absolute inset-y-0 right-3 ...">…</span>
</label>
// al abrirlo → menú gris nativo de Chrome (no se puede estilizar)`,
    // Mejora RECOMENDADA (no existe aún en Concorde): dropdown propio estilizado.
    codeConcorde: `// Mejora recomendada: dropdown propio (no es un componente de Concorde aún).
// Base sugerida: la card de Visitas del bloque detalle (src/blocks/detalle).

function SelectorFecha({ fechas, value, onChange }) {
  const [open, setOpen] = useState(false);
  const seleccionada = fechas.find(function (f) { return f.value === value; });

  // Ojo: falta cubrir cierre al clic-fuera + teclado (Esc/flechas), que el
  // <select> nativo ya trae. Sin eso, sería un downgrade de accesibilidad.

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* Trigger — misma estética que el campo actual (borde morado, radio full) */}
      <button
        type="button"
        onClick={function () { setOpen(function (o) { return !o; }); }}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          height: 40, width: "100%", padding: "0 16px", borderRadius: 9999,
          border: "1px solid #5f3ed8", background: "#fff",
          font: "inherit", fontSize: 12, color: value ? "#191c1c" : "#99a1af",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          cursor: "pointer",
        }}
      >
        {seleccionada ? seleccionada.label : "Seleccionar Fecha"}
        {/* íconos calendario + chevron aquí */}
      </button>

      {/* Lista propia estilizada (reemplaza al menú gris de Chrome) */}
      {open && (
        <ul
          role="listbox"
          style={{
            position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
            margin: 0, padding: 6, listStyle: "none", zIndex: 10,
            background: "#fff", borderRadius: 16,
            border: "1px solid #5f3ed8",
            boxShadow: "0 8px 24px rgba(32,0,104,0.12)",
          }}
        >
          {fechas.map(function (f) {
            const selected = f.value === value;
            return (
              <li
                key={f.value}
                role="option"
                aria-selected={selected}
                onClick={function () { onChange(f.value); setOpen(false); }}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                  fontSize: 14, color: "#191c1c",
                  background: selected ? "#f1edff" : "transparent",  // opción activa
                }}
              >
                {f.label}
                {selected && <span style={{ color: "#5f3ed8" }}>✓</span>}  {/* check morado */}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}`,
  },
  {
    slug: "detalle-imagenes-sin-skeleton",
    title: "Detalle — las imágenes no tienen skeleton de carga",
    date: "4 ago 2026",
    status: "pendiente",
    originalImage: "",
    originalVideo: "/assets/reporte/detalle-imagenes-sin-skeleton.mp4",
    originalPoster: "/assets/reporte/detalle-imagenes-sin-skeleton-poster.jpg",
    concordeImage: "",
    // Preview del visor de imágenes real de Concorde (CardViewer).
    concordeComponent: "cardviewer-demo",
    problem: [
      "Al entrar a una oferta, las imágenes del visor (CardViewer) no muestran skeleton mientras cargan: queda un hueco vacío hasta que la imagen aparece.",
    ],
    fix: [
      "Mostrar un skeleton mientras la imagen carga y quitarlo con su evento onLoad (sin timeout, no agrega retraso). El preview de al lado alterna en bucle solo para ilustrarlo.",
    ],
    codeLang: "tsx",
    // Mejora sugerida sobre el CardViewer de Concorde: loading state + skeleton
    // atado al onLoad de la imagen (sin timeout artificial).
    codeConcorde: `// Mejora sugerida: CardViewer con skeleton de carga
// (partiendo de src/components/CardViewer.tsx)

const [loading, setLoading] = useState(true);

// al cambiar de imagen, vuelve a mostrar el skeleton hasta que la nueva cargue
useEffect(function () { setLoading(true); }, [currentSrc]);

// ...dentro del visor:
<div className="pcardv__viewer">
  {loading && <div className="pcardv__skeleton" aria-hidden="true" />}

  {currentSrc ? (
    <img
      className="pcardv__img"
      src={currentSrc}
      alt={imageAlt}
      style={{ opacity: loading ? 0 : 1, transition: "opacity .2s" }}
      onLoad={function () { setLoading(false); }}   // se revela cuando REALMENTE cargó
    />
  ) : null}
</div>

/* CSS del skeleton (placeholder animado) */
.pcardv__skeleton {
  position: absolute; inset: 0;
  background: linear-gradient(90deg, #eceef3 25%, #f5f6f9 37%, #eceef3 63%);
  background-size: 400% 100%;
  animation: pcardv-shimmer 1.2s ease-in-out infinite;
}
@keyframes pcardv-shimmer {
  0% { background-position: 100% 0; }
  100% { background-position: 0 0; }
}`,
  },
  {
    slug: "zona-titulo-pegado-a-cards",
    title: "Recomendados / Me interesa — el título está muy pegado a las cards",
    date: "4 ago 2026",
    status: "pendiente",
    // Producción: SVG del título pegado a las cards. Concorde: con separación.
    originalImage: "/assets/reporte/zona-titulo-pegado-a-cards-original.png",
    concordeImage: "/assets/reporte/zona-titulo-pegado-a-cards-concorde.png",
    problem: [
      "En Recomendados y Me interesa, el título (con los brackets del SVG) queda muy pegado a las cards de abajo. En Concorde hay separación clara.",
    ],
    cause: "El encabezado y la fila de cards van seguidos sin separación propia; la única distancia es el padding del bloque.",
    fix: [
      "Dar aire entre el encabezado y la fila de cards. En Concorde, OfferShelf lo logra con altura fija + space-between (título arriba, cards abajo).",
    ],
    codeLang: "tsx",
    codeOriginal: `// Producción — encabezado y cards seguidos, sin separación entre ellos
<div className="px-4 py-4 rounded-[8px] border bg-white ...">
  <div className="flex items-center justify-between gap-3">
    <div className="relative inline-flex flex-col px-3 py-2">
      {/* brackets (svg) + título + nº de ofertas */}
      <span>Recomendados</span>
      <p>3 Ofertas</p>
    </div>
  </div>

  {/* la fila de cards viene justo debajo, sin margen que la separe */}
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {/* pcard ... */}
  </div>
</div>`,
    codeConcorde: `// Concorde — bloque Zona: Recomendados / Me interesa usan OfferShelf
// (src/blocks/zona/desktop/Zona.tsx)
<OfferShelf title="RECOMENDADOS" offersLabel="4 Ofertas" />
<OfferShelf title="ME INTERESA"  offersLabel="4 Ofertas" />

// Dentro de OfferShelf, el aire sale de la altura fija + space-between:
// (src/components/OfferShelf.tsx)
<section style={{ height: 352, display: "flex", flexDirection: "column",
                  justifyContent: "space-between", padding: "20px 16px 16px" }}>
  <header>            {/* título + nº de ofertas (brackets) */}
    <CardTitle title={title} subtitle={offersLabel} />
  </header>

  <div>              {/* fila de cards, empujada abajo → separada del título */}
    {/* OfferCards */}
  </div>
</section>`,
  },
  {
    slug: "no-se-puede-dar-dislike",
    title: "Like button — no se puede quitar el like",
    date: "4 ago 2026",
    status: "pendiente",
    originalImage: "",
    originalVideo: "/assets/reporte/no-se-puede-dar-dislike.mp4",
    originalPoster: "/assets/reporte/no-se-puede-dar-dislike-poster.jpg",
    concordeImage: "",
    concordeComponent: "none",
    problem: [
      "Una vez marcado el like de una oferta, no se puede quitar: al volver a hacer clic en el corazón ya marcado, no pasa nada.",
    ],
    cause: "Parece que la acción de quitar el favorito (dislike) no está implementada.",
    fix: [
      "Al hacer clic en un corazón ya marcado, desmarcarlo y quitar el favorito.",
      "Si no existe el endpoint para eliminar el favorito, agregarlo.",
    ],
  },
  {
    slug: "like-no-se-mantiene-al-volver",
    title: "Like button — el like del listado se pierde al volver del detalle",
    date: "4 ago 2026",
    status: "pendiente",
    // Solo video de Producción; sin lado Concorde.
    originalImage: "",
    originalVideo: "/assets/reporte/like-no-se-mantiene-al-volver.mp4",
    originalPoster: "/assets/reporte/like-no-se-mantiene-al-volver-poster.jpg",
    concordeImage: "",
    concordeComponent: "none",
    problem: [
      "Das like en el listado y el corazón se marca. Entras al detalle y ahí también aparece marcado, pero al volver al listado sale sin marcar. Recargando la página vuelve a aparecer marcado.",
    ],
    cause: "Cada vista lleva su propio estado del like en memoria, sin fuente compartida. El detalle pide datos frescos al backend; al volver, el listado se re-monta y pierde el estado (o usa caché vieja), y no re-consulta. Recargar fuerza a pedir todo de nuevo.",
    fix: [
      "Una sola fuente de verdad de favoritos compartida entre listado y detalle (p. ej. un store con los ids marcados).",
      "Al volver al listado, leer de esa fuente en vez de la memoria previa; si hay caché, invalidarla al dar o quitar un like.",
    ],
    codeLang: "tsx",
    codeConcorde: `// El problema NO es de estos componentes (solo diseño), es de dónde
// se guarda el estado del like. Hoy cada vista lo lleva por su cuenta:
import OfferShelf from "@/src/components/OfferShelf";   // listado
import DetailCard from "@/src/components/DetailCard";   // detalle

// Idea: una sola fuente de verdad compartida por las dos vistas.
// (pseudocódigo, va donde viva la lógica del favorito)

const favoritos = useFavoritos();          // store/contexto compartido

function estaMarcada(ofertaId) {
  return favoritos.tiene(ofertaId);        // ambas vistas leen de aquí
}

function toggleLike(ofertaId) {
  favoritos.toggle(ofertaId);              // 1. actualiza el store (listado + detalle)
  guardarEnBackend(ofertaId);              // 2. persiste
  // al volver al listado se lee de 'favoritos', no de memoria vieja
}`,
  },
  {
    slug: "like-button-delay-backend",
    title: "Like button — se demora en marcar el favorito al hacer clic",
    date: "4 ago 2026",
    status: "pendiente",
    // Producción: video del delay.
    originalImage: "",
    originalVideo: "/assets/reporte/like-button-delay-backend.mp4",
    originalPoster: "/assets/reporte/like-button-delay-backend-poster.jpg",
    // Concorde: se renderizan los componentes reales del like (no una imagen).
    concordeImage: "/assets/reporte/detalle-like-subascoin-pequenos-concorde.png",
    concordeComponent: "like-demo",
    problem: [
      "Al hacer clic en el corazón (card del listado y cabecera de la sala), el favorito tarda en marcarse. Con conexión lenta se nota más, y si la petición falla el corazón no se marca y no hay aviso.",
    ],
    cause: "El clic espera la respuesta del servidor antes de pintar el corazón; mientras la petición va y vuelve, el botón se queda a la espera.",
    fix: [
      "Marcar el corazón al instante y enviar la petición en segundo plano (sin bloquear la UI).",
      "Si la petición falla, revertir el corazón y mostrar un aviso corto.",
      "Endpoint rápido y que tolere clics repetidos sin descuadrar el conteo.",
    ],
    codeLang: "tsx",
    // Los componentes del like en Concorde (solo diseño) + la idea de la solución.
    // No hay "código producción": no lo conocemos y no lo inventamos.
    codeConcorde: `// Componentes del like en Concorde (solo diseño, sin la lógica de guardado):
import OfferShelf from "@/src/components/OfferShelf";   // like en la card del listado
import DetailCard from "@/src/components/DetailCard";   // like en la cabecera de la sala

// Idea de la solución (donde viva la lógica del favorito):
// 1. pintar el corazón al instante
// 2. guardar en el backend por detrás
// 3. si falla, revertir SOLO si nadie volvió a tocarlo mientras tanto

function onLike(estabaMarcado, marcar, guardarEnBackend, avisarError) {
  const nuevo = !estabaMarcado;
  marcar(nuevo);                 // 1. respuesta inmediata en pantalla

  guardarEnBackend(nuevo)        // 2. guardado en segundo plano
    .catch(function alFallar() {
      // 3. solo revierte si el estado sigue siendo el que intentamos guardar
      //    (si el usuario ya volvió a hacer clic, no lo pisamos)
      marcar(function (actual) { return actual === nuevo ? estabaMarcado : actual; });
      avisarError("No pudimos guardar tu favorito, inténtalo de nuevo");
    });
}`,
  },
  {
    slug: "perfil-espaciado-cerrar-sesion",
    title: "Perfil — espaciado entre «Cerrar Sesión» y «Centro de Ayuda» muy justo",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/perfil-espaciado-cerrar-sesion-original.png",
    concordeImage: "/assets/reporte/perfil-espaciado-cerrar-sesion-concorde.png",
    problem: [
      "El botón «Cerrar Sesión» queda demasiado cerca del banner «Centro de Ayuda»: falta aire entre ambos.",
      "El «Centro de Ayuda» se empuja al fondo con mt-auto, sin un margen dedicado respecto al botón.",
    ],
    fix: [
      "Añadir un margen/gap explícito entre el botón «Cerrar Sesión» y el banner «Centro de Ayuda».",
      "En Concorde hay separación clara entre ambos, igualarla.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — el banner se empuja con mt-auto, sin gap propio con el botón
<button className="button-secondary !min-w-[200px]">Cerrar Sesión</button>

{/* Centro de Ayuda empujado al fondo, pegado al botón */}
<div className="mt-auto w-full px-4 pb-4">
  <section>…Centro de Ayuda…</section>
</div>`,
    codeConcorde: `// Concorde — separación explícita entre el botón y el banner
<button className="psec">Cerrar Sesión</button>

{/* margen/gap dedicado antes del Centro de Ayuda */}
<div style={{ marginTop: 32 }}>   {/* ← aire entre botón y banner */}
  <section>…Centro de Ayuda…</section>
</div>`,
    codeLink: "/blocks/tu-perfil",
  },
  {
    slug: "zona-cards-tamano-y-hover",
    title: "Zona (perfil) — tamaño de cards/letras y hover del profile-link distintos",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/zona-cards-tamano-y-hover-original.png",
    concordeImage: "/assets/reporte/zona-cards-tamano-y-hover-concorde.png",
    problem: [
      "Las cards y las letras tienen otro tamaño y desaprovechan el espacio: «Tu actividad» en Producción son skeletons grises vacíos, en Concorde son pills con datos (Ganadas, Consignaciones…).",
      "El hover del profile-link (Tu perfil / Historial) es distinto al de Concorde.",
    ],
    fix: [
      "Usar las cards de tamaño fijo de Concorde (375×221, letras 15px) y llenar «Tu actividad» con pills en lugar de skeletons.",
      "Aplicar el hover del ProfileButton de Concorde: círculo relleno naranja + chevron blanco + lift.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — cards fluidas, texto sm/xs, «Tu actividad» = skeletons vacíos
<section className="rounded-2xl bg-white p-4 shadow-[0_0_16px_rgba(0,0,0,0.14)]">
  …
  <div className="text-sm text-[#3b1782]">SubasCoins: >S< 0</div>
</section>

// Tu actividad → placeholders grises (espacio desaprovechado)
<div className="grid grid-cols-2 gap-x-8 gap-y-7">
  <div className="h-10 rounded-full bg-[#d3d6df] w-full"></div>
  … (4 skeletons)
</div>

// profile-link con hover propio (distinto a Concorde)
<a className="profile-link">Ir al Perfil …</a>`,
    codeConcorde: `// Concorde — cards fijas 375×221 + pills de actividad con datos
<section className="wbc">  {/* width:375px; height:221px; letras 15px */}
  <span className="wbc__row-label">SubasCoins:</span>
</section>

// Tu actividad → pills reales (aprovechan el espacio)
<span className="actpill actpill--orange">
  <span className="actpill__badge">1</span>
  <span className="actpill__label">Ganadas</span>
</span>

/* ProfileButton — el hover correcto */
.pprofilebtn:hover .pprofilebtn__circle {
  background: linear-gradient(90deg, #ff9639, #ef852e 40%, #be3d00);
  color: #ffffff;                       /* chevron blanco */
  box-shadow: 0 8px 16px rgba(0,0,0,0.1);
  transform: translateY(-1px);          /* lift */
}`,
    codeLink: "/blocks/zona",
  },
  {
    slug: "register-boton-press-e-input-gradiente",
    title: "Register — botón «Regístrate» sin press e input con gradiente de border distinto",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/register-boton-press-e-input-gradiente-original.png",
    concordeImage: "/assets/reporte/register-boton-press-e-input-gradiente-concorde.png",
    problem: [
      "El botón «Regístrate» (outline) no tiene efecto press: al pulsarlo no cambia de estado.",
      "El gradiente del border de los inputs (Correo/Contraseña) es distinto al de Concorde.",
    ],
    fix: [
      "Usar el botón outline de Concorde (.poutline), que sí trae :active con relleno naranja oscuro.",
      "Aplicar el gradiente de border del input de Concorde: default 338deg #8460E5→#FFF8F1, focus 148deg #ED8936→#8460E5.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — botón e input con clases propias (sin :active, gradiente distinto)
<button type="button" className="login-form__register-link">Regístrate</button>

<div className="relative">
  <input id="email" className="login-form__input" type="email" />
</div>`,
    codeConcorde: `// Concorde — botón .poutline (CON press) + input .pinput (gradiente exacto)
<button className="poutline" type="button" style={{ width: 296 }}>Regístrate</button>

<div className="pinput-root">
  <div className="pinput">
    <input className="pinput__field" type="email" placeholder="tucorreo@gmail.com" />
  </div>
</div>

/* Button.tsx — el press del outline */
.poutline:active {
  background-image:
    linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 55%),
    linear-gradient(156deg, #D46E20 0%, #B73700 100%);   /* relleno pressed */
}

/* Input.tsx — gradiente del border */
.pinput {
  border: 1px solid transparent;
  background-image:
    linear-gradient(#fff, #fff),
    linear-gradient(338deg, #8460E5 0%, #FFF8F1 100%);   /* default */
}
.pinput:focus-within {
  border-width: 2px;
  background-image:
    linear-gradient(#fff, #fff),
    linear-gradient(148deg, #ED8936 0%, #8460E5 100%);   /* focus */
}`,
    codeLink: "/blocks/login",
    handoffLink: "/handoff/button",
  },
  {
    slug: "relacionadas-titulo-y-card",
    title: "Ofertas relacionadas — brackets del título mal encajados y cards de otro tamaño",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/relacionadas-titulo-y-card-original.png",
    concordeImage: "/assets/reporte/relacionadas-titulo-y-card-concorde.png",
    problem: [
      "Los brackets (esquinas) del título «OFERTAS RELACIONADAS» no encajan alrededor del texto: el wrapper del título tiene distinto padding que en Concorde.",
      "Las cards internas tienen tamaños distintos: Producción usa grid fluido (pcard--compact), Concorde usa cards fijas 134×170 (pcard--short).",
    ],
    fix: [
      "Igualar el padding del wrapper del título (8px 12px) para que los brackets encajen en las esquinas del texto.",
      "Usar el tamaño de card fijo de Concorde (134×170, imagen 134×112) en un grid de 134px por columna.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — título con padding px-3 py-2 y brackets sueltos + cards en grid fluido
<div className="relative inline-flex flex-col items-start gap-0 px-3 py-2">
  <svg className="absolute left-0 top-0 h-2.5 w-2.5">…bracket tl…</svg>
  <svg className="absolute bottom-0 right-0 h-2.5 w-2.5">…bracket br…</svg>
  <h3 className="text-[14px] font-semibold uppercase">Ofertas relacionadas</h3>
</div>

<div className="grid grid-cols-2 gap-4">
  <article className="pcard pcard--compact">…</article>   {/* tamaño fluido */}
</div>`,
    codeConcorde: `// Concorde — CardTitle (padding 8px 12px, brackets --tl/--br) + cards fijas
<div className="cardtitle">   {/* padding: 8px 12px → brackets encajan */}
  <svg className="cardtitle__bracket cardtitle__bracket--tl">…</svg>
  <h3 className="cardtitle__title">OFERTAS RELACIONADAS</h3>
  <svg className="cardtitle__bracket cardtitle__bracket--br">…</svg>
</div>

<div style={{ display: "grid", gridTemplateColumns: "134px 134px",
              justifyContent: "space-between", rowGap: 8 }}>
  <article className="pcard pcard--short">…</article>   {/* 134×170 · img 134×112 */}
</div>

/* .pcard--short { width: 134px; height: 170px; }
   .pcard--short .pcard__img { height: 112px; } */`,
    codeLink: "/blocks/detalle/v1",
  },
  {
    slug: "detalle-columnas-ancho",
    title: "Detalle — reparto de ancho de columnas distinto al de Concorde",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: [
      "/assets/reporte/detalle-columnas-ancho-original-1.png",
      "/assets/reporte/detalle-columnas-ancho-original-2.png",
      "/assets/reporte/detalle-columnas-ancho-original-3.png",
    ],
    concordeImage: "/assets/reporte/detalle-columnas-ancho-concorde.png",
    problem: [
      "En Producción la columna izquierda (galería) es ~10px más ancha y la derecha (participación) ~10px más angosta de lo que deberían.",
      "El reparto correcto es el de Concorde: izquierda con 10px menos y derecha con 10px más.",
    ],
    fix: [
      "Ajustar el grid para restar 10px a la columna izquierda y sumárselos a la derecha.",
      "En Concorde el reparto ya deja la izquierda −10px y la derecha +10px respecto a Producción.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — grid con fracciones fluidas 3fr / 2fr
<div className="grid grid-cols-1 gap-3
                md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]
                md:items-start">
  <div className="md:col-start-1">…galería (izquierda)…</div>
  <div>…participación (derecha)…</div>
</div>
// las fracciones no dan 443/311 → izquierda ~10px de más, derecha ~10px de menos`,
    codeConcorde: `// Concorde — columnas con ANCHO FIJO: izquierda 443px, derecha 311px
<div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
  <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 443 }}>
    {/* galería (AuctionStatus + CardViewer + accordions) */}
  </div>
  <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 311 }}>
    {/* participación (DetailCard + pills + banner) */}
  </div>
</div>
// 443 / 311 fijos → izquierda −10px y derecha +10px respecto a PROD`,
    codeLink: "/blocks/detalle/v1",
  },
  {
    slug: "detalle-like-subascoin-pequenos",
    title: "Detalle — like button e ícono Subascoin más pequeños que Concorde",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/detalle-like-subascoin-pequenos-original.png",
    concordeImage: "/assets/reporte/detalle-like-subascoin-pequenos-concorde.png",
    problem: [
      "El like button (♡) de la cabecera es más pequeño: en Producción usa like-button--md con el SVG a 14×14.",
      "El ícono de Subascoin del Precio Base se ve pequeño y comprimido: el SVG usa viewBox con margen negativo (-6 -12 48 56).",
    ],
    fix: [
      "Usar el tamaño grande del like (plike--lg, 40×40) con el corazón a ~21×21.",
      "Ajustar el viewBox del ícono al contenido real (0 0 36 38) y dar width/height fijos, sin margen negativo.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — like chico (md, svg 14) + subascoin con viewBox negativo
<button className="like-button like-button--md">
  <svg width="14" height="14" viewBox="0 0 24 24">♡</svg>
</button>

<div className="… size-10 …">
  <svg className="size-7" viewBox="-6 -12 48 56" overflow="visible">
    {/* margen negativo → ícono chico y comprimido */}
  </svg>
</div>`,
    codeConcorde: `// Concorde — like grande (lg, 40×40) + subascoin con viewBox ajustado
<button className="plike plike--lg" style={{ width: 40, height: 40 }}>
  <svg width="21" height="21" viewBox="0 0 24 24">♡</svg>
</button>

<span className="priceicon">
  <svg width="36" height="38" viewBox="0 0 36 38">
    {/* tamaño real, sin margen negativo → ícono a escala */}
  </svg>
</span>`,
    codeLink: "/blocks/detalle/v1",
    handoffLink: "/handoff/detailcard",
  },
  {
    slug: "offercard-viewer-imagen-hover-live",
    title: "OfferCard viewer — tamaño de imagen, hover en miniaturas y color live",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/offercard-viewer-imagen-hover-live-original.png",
    concordeImage: "/assets/reporte/offercard-viewer-imagen-hover-live-concorde.png",
    problem: [
      "La imagen principal no tiene el mismo tamaño: en Producción es h-[362px] fija.",
      "El film de miniaturas no tiene efecto de hover.",
      "La miniatura seleccionada/presionada no tiene el mismo borde naranja (live) que en Concorde.",
    ],
    fix: [
      "Fijar la altura de la imagen principal a 362px, igual que Producción.",
      "Añadir un estado :hover a las miniaturas (borde/ring al pasar el cursor).",
      "Igualar el borde naranja de la miniatura seleccionada/presionada al de Concorde.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — imagen principal 362px fija; miniaturas solo con transition-colors
<div className="relative h-[362px] overflow-hidden rounded-b-[8px] border">
  <img className="h-full w-full object-cover" />
  …flechas · fullscreen · contador 1/21…
</div>

// miniatura: sin hover; el borde de la seleccionada no coincide con Concorde
<button className="aspect-[106/98] rounded-[6px] border border-[#d8d9e3]
                   transition-colors
                   /* seleccionada: */ border-[#ED8936] ring-2 ring-[#F99845]/40">
  <img className="h-full w-full object-cover" />
</button>`,
    codeConcorde: `// Concorde — viewer con altura fija, hover y borde naranja al seleccionar
<div className="pcardv pcardv--live">
  <div className="pcardv__viewer">
    <img className="pcardv__img" />      {/* height: 362px */}
    …prev · next · expand · count…
  </div>
  <div className="pcardv__strip">
    <button className="pcardv__thumb pcardv__thumb--selected"><img/></button>
    <button className="pcardv__thumb"><img/></button>
  </div>
</div>

/* CSS clave */
.pcardv__img   { height: 362px; width: 100%; object-fit: cover; }
.pcardv__thumb { border: 1px solid #d8d9e3; transition: border-color .18s, box-shadow .18s; }
.pcardv__thumb:hover { border-color: #ED8936; box-shadow: 0 0 0 2px rgba(249,152,69,.4); }
/* seleccionada/presionada = borde naranja (live) */
.pcardv__thumb--selected { border-color: #ED8936; box-shadow: 0 0 0 2px rgba(249,152,69,.4); }`,
    codeLink: "/blocks/detalle/v1",
    handoffLink: "/handoff/cardviewer",
  },
  {
    slug: "pcard-subascoin-alineacion",
    title: "OfferCard — ícono Subascoin pequeño y desalineado del precio",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/pcard-subascoin-alineacion-original.png",
    concordeImage: "/assets/reporte/pcard-subascoin-alineacion-concorde.png",
    problem: [
      "El ícono de Subascoin se ve pequeño y no queda alineado verticalmente con el precio ni con el like button.",
      "El SVG usa un viewBox con margen negativo (-6 -12 48 56) para acomodar filtros/sombras, lo que descentra el ícono dentro de su caja.",
    ],
    fix: [
      "Ajustar el viewBox al contenido real y dar al SVG un width/height fijos, sin margen negativo.",
      "Envolver ícono + precio en un contenedor flex con align-items:center para que ícono, precio y like queden en el mismo eje vertical.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — SVG con viewBox de margen negativo + filtros → ícono chico y descentrado
<div className="pcard__price-row">
  <div className="pcard__price-group">
    <div className="pcard__price-icon-wrap">
      <svg viewBox="-6 -12 48 56" overflow="visible">  {/* ← descentra */}
        …filtros/sombras que agrandan la caja…
      </svg>
    </div>
    <p className="pcard__price">US$ 5,399</p>
  </div>
  <button className="like-button">♡</button>
</div>`,
    codeConcorde: `// Concorde — SVG con viewBox ajustado + flex alineado al centro
<div className="pcard__price-row">
  <div className="pcard__price-left">   {/* flex; align-items:center */}
    <div className="pcard-pprice" aria-hidden="true">
      <svg width="30" height="32" viewBox="30 199 28 30">  {/* ← ajustado */}
        …
      </svg>
    </div>
    <span className="pcard__price-text">US$ 9,999</span>
  </div>
  <button className="pcard-like" aria-label="Agregar a favoritos">♡</button>
</div>

/* CSS clave */
.pcard__price-left { display: flex; align-items: center; gap: 8px; }
// → ícono, precio y like alineados en el mismo eje vertical`,
    codeLink: "/blocks/homepage",
    handoffLink: "/handoff/offershelf",
  },
  {
    slug: "card-rounded-border-distinto",
    title: "Cards — border-radius de fondo distintos",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/card-rounded-border-distinto-original.png",
    concordeImage: "/assets/reporte/card-rounded-border-distinto-concorde.png",
    problem: [
      "El border-radius del contenedor de la card no coincide entre superficies: en Producción es 8px y en Concorde 16px.",
      "Al no calzar, las esquinas redondeadas del fondo se ven distintas entre secciones.",
    ],
    fix: [
      "Unificar el radius del contenedor a un solo valor en ambas superficies.",
      "Concorde usa 16px; Producción usa rounded-[8px]. Alinear ambos al mismo token de radius.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — contenedor de la card con radius 8px
<div className="mx-auto mb-4 w-full py-0 md:py-4
                rounded-[8px]           /* ← 8px */
                border border-[rgba(32,0,104,0.07)]
                bg-white shadow-[0_2px_10px_rgba(32,0,104,0.06)]">
  {/* Tipo de oferta + Categorías */}
</div>`,
    codeConcorde: `// Concorde — el mismo contenedor con radius 16px
<section style={{
  width: 766,
  height: 184,
  background: "#ffffff",
  borderRadius: 16,          /* ← 16px (distinto de PROD) */
  boxShadow: "rgba(0,0,0,0.07) 0px 0px 16px 4px",
  padding: "12px 20px",
  display: "flex",
  alignItems: "center",
}}>
  {/* Tipo de oferta */}
  <div>…</div>

  {/* divisor vertical del medio */}
  <div style={{ width: 1, height: 143, background: "#E5E7EB" }} />

  {/* Categorías */}
  <div>…</div>
</section>

// Fix: unificar borderRadius al mismo valor en ambas superficies.`,
    codeLink: "/blocks/homepage",
  },
  {
    slug: "sidebar-delay-colapso",
    title: "Sidebar — la sección no se queda seleccionada en naranja",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/sidebar-delay-colapso-original-3.png",
    concordeImage: "/assets/reporte/sidebar-delay-colapso-concorde.png",
    concordeEmbed: "/blocks/sidebar/embed",
    problem: [
      "En Producción, al hacer click en una subsección el ítem no se queda en naranja (estado seleccionado): el naranja solo aparece mientras está presionado y se pierde al soltar.",
      "En Concorde el ítem sí conserva el estado seleccionado (naranja) tras el click.",
    ],
    fix: [
      "Guardar el ítem activo en estado y aplicarle el estilo naranja de forma persistente, no solo en :active.",
      "Pruébalo en el iframe de al lado: al pulsar un ítem se queda seleccionado en naranja.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — el naranja solo existe en :active (mientras se presiona)
<a className="… active:bg-[linear-gradient(to_bottom,#ff9639,#ef852e,#be3d00)]
              active:text-white">
  {/* al soltar el click, vuelve al estado por defecto → no se queda naranja */}
</a>`,
    codeConcorde: `// Concorde — el ítem activo se guarda en estado y conserva el naranja
const [activeId, setActiveId] = useState(defaultActiveId);

<SidebarItem
  isActive={activeId === item.id}       // ← selección persistente
  onClick={handleItemClick}             // setActiveId(id)
/>

/* estilo del seleccionado (no depende de :active) */
.sbi-item--active {
  background: linear-gradient(180deg, #FF9639 0%, #EF852E 40%, #BE3D00 100%);
}
.sbi-item--active .sbi-label { color: #FFFFFF; }
// → tras el click el ítem se queda seleccionado en naranja. Compruébalo en el iframe.`,
    codeLink: "/blocks/sidebar",
  },
  {
    slug: "homepage-padding-entre-secciones",
    title: "Homepage — padding entre secciones inconsistente y mayor a 16px",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: [
      "/assets/reporte/homepage-padding-entre-secciones-original-1.png",
      "/assets/reporte/homepage-padding-entre-secciones-original-2.png",
    ],
    concordeImage: "/assets/reporte/homepage-padding-entre-secciones-concorde.png",
    problem: [
      "El contenedor ya aporta gap-4 (16px), pero además cada sección lleva su propio mb-3/mb-4 → los espacios se suman y superan los 16px.",
      "La separación mezcla mb-3 (12px) en los banners y mb-4 (16px) en las secciones de ofertas, así que no es consistente entre bloques.",
    ],
    fix: [
      "Dejar UNA sola fuente de separación: el gap del contenedor. Quitar el mb-3/mb-4 de cada <section>.",
      "Con gap-4 en el padre y sin margin en las secciones, la separación es 16px iguales en todo el homepage.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — el contenedor ya tiene gap-4, y ADEMÁS cada sección lleva mb
<div className="flex flex-1 flex-col gap-4 px-4 pt-4">
  <section className="... mb-3 ...">Banner principal</section>   {/* 16 + 12 */}
  <section className="... mb-3 ...">Subaspass</section>          {/* 16 + 12 */}
  <section className="mb-4 ...">Tipo de oferta / Categorías</section>  {/* 16 + 16 */}
  <section className="mb-4 ...">Empresa industrial</section>    {/* 16 + 16 */}
</div>
// gap (16) + mb-3 (12) = 28px entre banners  ❌
// gap (16) + mb-4 (16) = 32px entre ofertas  ❌  → inconsistente`,
    codeConcorde: `// Concorde — una sola fuente de separación: el gap del padre
<div className="flex flex-1 flex-col gap-4 px-4 pt-4">
  <section>Banner principal</section>
  <section>Subaspass</section>
  <section>Tipo de oferta / Categorías</section>
  <section>Empresa industrial</section>
</div>
// sin mb en las secciones → 16px exactos entre TODAS  ✅`,
    codeLink: "/blocks/homepage",
  },
  {
    slug: "sidebar-alineacion-burger-y-top",
    title: "Sidebar — burger/iconos y top no alineados con el contenido",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/sidebar-alineacion-burger-y-top-original.png",
    concordeImage: "/assets/reporte/sidebar-alineacion-burger-y-top-concorde.png",
    problem: [
      "La hamburguesa (☰) del header no queda alineada con la columna de iconos del sidebar colapsado: caen en ejes X distintos.",
      "El borde superior del marco del sidebar no coincide con el top del contenido/banner de la derecha.",
    ],
    fix: [
      "Alinear el centro de la hamburguesa con la columna de iconos: paddingLeft del header = 20 + medio botón (18) = 38px, mismo centro que el icono colapsado.",
      "Pasar al sidebar el mismo headerHeight del contenido para que el top del marco arranque a la misma altura.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — header con su propio padding, sin coordinar con el sidebar
<div className="mx-auto flex h-14 items-center px-4">
  <label className="h-10 w-10 ...">☰</label>   {/* burger a la izquierda del header */}
  <img src="/logo-voyager.svg" />
</div>

// el sidebar arranca en top:0 con su propio alto de cabecera,
// sin recibir el height del contenido → top desalineado
<aside className="absolute inset-y-0 left-0">
  <nav>…iconos…</nav>
</aside>`,
    codeConcorde: `// Concorde — 1) burger centrada sobre la columna de iconos (SidebarHeader.tsx)
<div
  data-slot="sidebar-header"
  style={{
    height: headerHeight,
    paddingLeft: 20,   // 20 + medio botón (18) = centro 38px = icono colapsado
    paddingRight: 14,
  }}
>
  <button className="psb-toggle">☰</button>
  <div className="sbh-logo">{logo}</div>
</div>

// 2) el Sidebar recibe headerHeight del contenido → top alineado (Sidebar.tsx)
<Sidebar
  height={canvasHeight}
  headerHeight={HEADER_HEIGHT * scale}   // mismo top que el contenido
/>`,
    codeLink: "/blocks/sidebar",
  },
  {
    slug: "sidebar-logo-y-conteo",
    title: "Sidebar — logo pegado al top y sin conteo de ítems",
    date: "17 jul 2026",
    status: "corregido",
    originalImage: "/assets/reporte/sidebar-logo-y-conteo-original.png",
    concordeImage: "/assets/reporte/sidebar-logo-y-conteo-concorde.png",
    problem: [
      "Logo pegado al borde superior del sidebar.",
      "Los ítems padre (Tipo de oferta, Categorías, Empresas) no muestran su conteo: el badge solo aparece en los subítems.",
    ],
    fix: [
      "Dar padding-top al header para separar el logo del top.",
      "Renderizar el badge también en el ítem padre, no solo en subítems.",
    ],
    codeLang: "tsx",
    codeOriginal: `// PROD — 1) HEADER: solo px-4, sin padding vertical → logo pegado al top
<div className="mx-auto flex h-14 items-center justify-between px-4">
  <a href="/" aria-label="Ir al inicio">
    <img src="/assets/brand/logo-voyager.svg" className="h-auto w-[120px]" />
  </a>
</div>

// 2) ÍTEM PADRE: no lleva badge de conteo
<button type="button" aria-label="Tipo de oferta">
  <span>Tipo de oferta</span>
  {/* ❌ sin badge */}
</button>

// el badge solo existe dentro del subítem:
<a href="/en-vivo.html">
  <span>En vivo</span>
  <span className="badge">5</span>
</a>`,
    codeConcorde: `// Concorde — 1) HEADER: pt-3 (padding-top) separa el logo del borde
<div className="mx-auto flex h-14 items-center justify-between px-4 pt-3">
  <a href="/" aria-label="Ir al inicio">
    <img src="/assets/brand/logo-voyager.svg" className="h-auto w-[120px]" />
  </a>
</div>

// 2) ÍTEM PADRE: el badge se emite en el propio ítem (padre incluido)
function SidebarItem({ label, count, isActive }) {
  return (
    <div className="sbi-item">
      <span className="sbi-label">{label}</span>
      {count != null && (
        <SidebarBadge count={count} active={isActive} />  // ✅
      )}
    </div>
  );
}

// dato por ítem:
{ label: "Tipo de oferta", count: 2 }`,
    codeLink: "/blocks/sidebar",
  },
];

/** Busca una entrada por su slug. */
export function getReportEntry(slug: string): ReportEntry | undefined {
  return REPORT_ENTRIES.find((e) => e.slug === slug);
}
