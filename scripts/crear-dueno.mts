// Crea la cuenta del DUEÑO del panel desde la terminal. La contraseña se escribe oculta (no se ve).
// Uso:  npm run crear-dueno                  (base local)
//       npm run crear-dueno -- --produccion   (base en línea de Neon, lee .env.vercel)
// Al entrar al panel por primera vez, se configura Microsoft Authenticator con el QR.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import { readFileSync, existsSync } from "node:fs";

const PRODUCCION = process.argv.includes("--produccion");
const ARCHIVO_ENV = PRODUCCION ? ".env.vercel" : ".env";
if (PRODUCCION && !existsSync(ARCHIVO_ENV)) throw new Error("No existe .env.vercel (descárgalo con: npx vercel env pull .env.vercel).");
if (existsSync(ARCHIVO_ENV)) {
  for (const l of readFileSync(ARCHIVO_ENV, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    // En producción se sobrescribe: Prisma ya cargó el .env local al importarse.
    if (m && (PRODUCCION || process.env[m[1]!] === undefined)) process.env[m[1]!] = m[2];
  }
}

function preguntar(texto: string, oculto = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) {
      // Reemplaza lo que se escribe por nada: la contraseña no aparece en pantalla.
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
        if (s.includes(texto)) process.stdout.write(texto);
      };
    }
    rl.question(texto, (r) => {
      rl.close();
      if (oculto) process.stdout.write("\n");
      resolve(r.trim());
    });
  });
}

const db = new PrismaClient();
console.log(PRODUCCION ? "▶ Base en línea (Neon, producción)" : "▶ Base local (Docker)");
try {
  const correo = (await preguntar("Correo del dueño: ")).toLowerCase();
  const nombre = await preguntar("Nombre completo: ");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) || nombre.length < 3) throw new Error("Correo o nombre inválido.");
  const c1 = await preguntar("Contraseña (mín. 8, letras y números): ", true);
  const c2 = await preguntar("Repite la contraseña: ", true);
  if (c1 !== c2) throw new Error("Las contraseñas no coinciden.");
  if (c1.length < 8 || !/[A-Za-z]/.test(c1) || !/\d/.test(c1)) throw new Error("La contraseña debe tener al menos 8 caracteres, con letras y números.");

  const hash = await bcrypt.hash(c1, 12);
  await db.equipo.upsert({
    where: { correo },
    update: { nombre, contrasenia: hash, rol: "DUENO", activo: true, debeCambiarContrasenia: false },
    create: { correo, nombre, contrasenia: hash, rol: "DUENO", debeCambiarContrasenia: false },
  });
  console.log(`✔ Cuenta de dueño lista para ${correo}. Entra en /admin/login y configura Microsoft Authenticator.`);
} catch (e) {
  console.error("✖", (e as Error).message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
