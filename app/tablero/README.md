# Tablero

`/tablero`: lo que Growth le pide a dev y en qué pase sale.

Arriba, una franja con cuántas tarjetas hay en cada estado; luego los pases (lo que viene y lo que salió) y al final los pedidos.

- **Estados**: Por hacer, En progreso, Bloqueado (con motivo), QA y Listo. QA guarda la clave `en-revision` de antes, así que los datos viejos no se migran.
- **Peso** (esfuerzo de dev, 1 a 3) e **impacto** (Bajo, Medio, Alto) van aparte. Impacto alto con peso 1 es **quick win** y la tarjeta lo dice.
- **Por qué importa**: una línea que se ve en la tarjeta sin abrirla.

## Cómo corre

| Dónde | Login | Datos |
| --- | --- | --- |
| Local (`npm run dev`) | Correo y contraseña, si `.env.local` tiene las variables de Supabase. Sin ellas no hay login y eres `TABLERO_USUARIO` o, si falta, el usuario de tu computadora. | `.datos-locales/polish/*.json` (git lo ignora) |
| Vercel | Correo y contraseña, obligatorio | Supabase, tabla `tablero_archivos` |

Solo `/tablero` pide login. El resto de Concorde, incluido `/polish`, sigue abierto.

## Cuentas

Nadie se registra solo: el registro abierto está apagado en Supabase.

- **El primer admin** se crea desde la terminal, con las claves de `.env.local`:

  ```
  node scripts/tablero-admin.mjs correo@ejemplo.com "Nombre Apellido"
  ```

  Imprime una contraseña temporal. El mismo comando sirve si un admin olvida la suya.

- **Las demás cuentas** las crea un admin en el tablero: menú de su nombre, **Cuentas**. Pone nombre y correo, y el tablero muestra una contraseña temporal una sola vez, con un botón para copiarla. No se manda ningún correo.
- Desde ahí mismo se le pone una contraseña nueva a alguien o se le quita la cuenta.
- Cada quien cambia su contraseña en el menú de su nombre.

Quien tiene cuenta aparece entre las personas del tablero desde que se crea, así que se le puede asignar una tarjeta antes de que entre.

### Sesión

De los tokens se encarga Supabase. Al entrar deja en cookies un token de acceso que dura 10 minutos y otro de renovación; `proxy.ts` renueva el de acceso antes de cada petición al tablero. Si a alguien se le quita la cuenta, deja de poder entrar al momento y su sesión abierta se corta en 10 minutos como máximo.

## El proyecto de Supabase

Cada instalación usa su propio proyecto de Supabase. La guía `docs/Concorde-guia-de-instalacion.pdf` explica cómo crearlo con un agente: tú inicias sesión con `npx supabase login` y el agente hace el resto.

| Qué | Con qué archivo |
| --- | --- |
| La tabla de los datos | `supabase/tablero.sql` |
| Registro apagado, contraseña mínima, duración del token | `supabase/config.toml` |
| El primer admin | `scripts/tablero-admin.mjs` |

A mano, con el ref del proyecto:

```
npx supabase db query --remote=<ref> -f supabase/tablero.sql
npx supabase config push --remote=<ref>
```

La tabla tiene RLS activado y ninguna política: el navegador no puede leerla ni escribirla. Solo entra el servidor de Concorde, con la clave secreta.

## Variables

En Vercel, proyecto `concorde-v2`, **Settings → Environment Variables**. En local, en `.env.local`.

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | La URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | La clave publishable |
| `SUPABASE_SECRET_KEY` | La clave secret. Solo la usa el servidor para leer, guardar y crear cuentas; no lleva `NEXT_PUBLIC_` y no debe ir al navegador. |

En Vercel hay que desplegar de nuevo después de cargarlas: las dos primeras se leen al compilar. Sin las tres, el tablero no abre y muestra cuáles faltan.

Solo en local:

| Variable | Para qué |
| --- | --- |
| `TABLERO_LOGIN=0` | Apaga el login aunque estén las variables. |
| `TABLERO_DATOS=supabase` | Lee y guarda en Supabase en vez de en `.datos-locales/`. Ojo: son los datos reales. |
| `TABLERO_USUARIO=ahuacchillo` | Sin login, el nombre con que entras. Si falta, el usuario de la computadora. |

### Los datos que ya estaban en Vercel Blob

No hay que copiar nada. Mientras el Blob siga conectado, lo que aún no esté en Supabase se lee de ahí, y la primera vez que alguien guarde queda en Supabase. Eso cubre los estados de `/polish`. Cuando la tabla ya tenga sus dos filas, el Blob se puede desconectar.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `tableroData.ts` | El modelo y `aplicar`, la única función que cambia el tablero. La usan el navegador y el servidor. |
| `Tablero.tsx`, `Ficha.tsx` | La pantalla y la tarjeta abierta. |
| `Entrar.tsx`, `Cuentas.tsx` | La entrada, el panel de cuentas y el cambio de contraseña. |
| `Boton.tsx` | El Button del design system, con tamaño de tablero. |
| `app/api/tablero/route.ts`, `libro.ts` | Leen y guardan. Quién hace cada cambio sale de la sesión. |
| `app/api/tablero/usuarios/route.ts` | Crear, ver y quitar cuentas. Solo admins. |
| `app/api/almacen.ts` | Dónde se guarda: archivos en local, Supabase en Vercel. |
| `app/_lib/acceso.ts` | Decide quién entra y si es admin. |
| `proxy.ts` (raíz) | Renueva la sesión antes de cada petición al tablero. |
| `scripts/tablero-admin.mjs` | Crea el primer admin. |
