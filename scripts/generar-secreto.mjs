// Crea APP_SECRET (cifra el secreto de Microsoft Authenticator) en el archivo .env SIN mostrarlo en pantalla.
// Uso:  node scripts/generar-secreto.mjs        (no reemplaza uno existente)
//       node scripts/generar-secreto.mjs --forzar
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ARCHIVO = ".env";
const forzar = process.argv.includes("--forzar");
let texto = existsSync(ARCHIVO) ? readFileSync(ARCHIVO, "utf8") : "";

if (/^APP_SECRET=.+$/m.test(texto) && !forzar) {
  console.log("APP_SECRET ya existe en .env (usa --forzar para reemplazarlo; los autenticadores tendrían que configurarse de nuevo).");
  process.exit(0);
}
const linea = `APP_SECRET="${randomBytes(48).toString("base64url")}"`;
texto = /^APP_SECRET=.*$/m.test(texto) ? texto.replace(/^APP_SECRET=.*$/m, linea) : texto.trimEnd() + `\n\n# Cifra el secreto del autenticador del panel. No lo compartas.\n${linea}\n`;
writeFileSync(ARCHIVO, texto);
console.log("✔ APP_SECRET creado en .env (no se muestra por seguridad).");
