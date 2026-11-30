// Crea una cuenta de admin del tablero, o vuelve admin a una que ya existe y le pone
// una contraseña nueva. Sirve para el primer admin (después las cuentas se crean desde
// el propio tablero) y para recuperar el acceso si un admin olvida su contraseña.
//
//   node scripts/tablero-admin.mjs correo@ejemplo.com "Nombre Apellido"
//
// Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local. Imprime la
// contraseña temporal una sola vez.

import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [correoCrudo, ...resto] = process.argv.slice(2);
const correo = (correoCrudo ?? "").trim().toLowerCase();
const nombre = resto.join(" ").trim();
if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(correo) || !nombre) {
  console.error('Uso: node scripts/tablero-admin.mjs correo@ejemplo.com "Nombre Apellido"');
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secreta = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secreta) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}

const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
const grupo = () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
const clave = `${grupo()}-${grupo()}-${grupo()}`;

const admin = createClient(url, secreta, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
const datos = { password: clave, user_metadata: { full_name: nombre }, app_metadata: { rol: "admin" } };

const { data: lista, error: noLista } = await admin.listUsers({ page: 1, perPage: 200 });
if (noLista) {
  console.error("No se pudo leer las cuentas:", noLista.message);
  process.exit(1);
}
const existente = lista.users.find((u) => (u.email ?? "").toLowerCase() === correo);
const { error } = existente ? await admin.updateUserById(existente.id, datos) : await admin.createUser({ email: correo, email_confirm: true, ...datos });
if (error) {
  console.error("No se pudo:", error.message);
  process.exit(1);
}

console.log(existente ? "Cuenta actualizada, ahora es admin." : "Cuenta de admin creada.");
console.log(`  Correo:      ${correo}`);
console.log(`  Contraseña:  ${clave}`);
console.log("Cámbiala al entrar: menú de tu nombre, Cambiar contraseña.");
