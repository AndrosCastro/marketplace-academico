// Cifrado y códigos del panel: AES-256-GCM para el secreto del autenticador,
// TOTP (Microsoft Authenticator) y códigos de respaldo de un solo uso.
// Lógica pura (sin base de datos) para poder probarla con pruebas unitarias.
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from "node:crypto";
import * as OTPAuth from "otpauth";

export const TOTP_PERIODO = 30; // segundos; lo que usa Microsoft Authenticator
const TOTP_VENTANA = 1; // acepta ±30 s de diferencia de reloj del celular
export const EMISOR = "studia";

function llave(): Buffer {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET no está configurado o es demasiado corto (mínimo 32 caracteres).");
  return createHash("sha256").update(s).digest(); // 32 bytes para AES-256
}

/** Cifra un texto: "v1.iv.tag.datos" en base64url. Sin la llave, no se puede leer. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llave(), iv);
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

export function descifrar(paquete: string): string {
  const [v, iv, tag, datos] = paquete.split(".");
  if (v !== "v1" || !iv || !tag || !datos) throw new Error("Formato de dato cifrado inválido.");
  const d = createDecipheriv("aes-256-gcm", llave(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url")); // si alguien lo alteró, falla aquí
  return Buffer.concat([d.update(Buffer.from(datos, "base64url")), d.final()]).toString("utf8");
}

export const sha256 = (t: string) => createHash("sha256").update(t).digest("hex");

// ---------------------------------------------------------------- TOTP
export function nuevoSecretoTotp(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

function totp(secretoBase32: string, cuenta = "") {
  return new OTPAuth.TOTP({
    issuer: EMISOR,
    label: cuenta,
    algorithm: "SHA1",
    digits: 6,
    period: TOTP_PERIODO,
    secret: OTPAuth.Secret.fromBase32(secretoBase32),
  });
}

/** Dirección otpauth:// que se convierte en el QR para escanear con el celular. */
export function uriTotp(secretoBase32: string, correo: string): string {
  return totp(secretoBase32, correo).toString();
}

export function generarCodigoTotp(secretoBase32: string, momento = Date.now()): string {
  return totp(secretoBase32).generate({ timestamp: momento });
}

/**
 * Verifica un código de 6 dígitos. Devuelve el "paso" de tiempo usado, o null si no es válido.
 * Si el paso es igual o anterior al último usado, se rechaza: un código no sirve dos veces.
 */
export function verificarTotp(secretoBase32: string, codigo: string, ultimoPaso: number | null, momento = Date.now()): number | null {
  if (!/^\d{6}$/.test(codigo)) return null;
  const delta = totp(secretoBase32).validate({ token: codigo, window: TOTP_VENTANA, timestamp: momento });
  if (delta === null) return null;
  const paso = Math.floor(momento / 1000 / TOTP_PERIODO) + delta;
  if (ultimoPaso !== null && paso <= ultimoPaso) return null;
  return paso;
}

// ---------------------------------------------------------------- Códigos de respaldo
const ALFABETO = "abcdefghjkmnpqrstuvwxyz23456789"; // sin letras que se confunden (i, l, o, 0, 1)

/** 8 códigos "abcd-efgh" de un solo uso. Se muestran una vez; en la base solo va su sha256. */
export function generarCodigosRespaldo(cantidad = 8): string[] {
  const uno = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
  return Array.from({ length: cantidad }, () => {
    const c = uno();
    return `${c.slice(0, 4)}-${c.slice(4)}`;
  });
}

export function normalizarCodigoRespaldo(c: string): string {
  return c.trim().toLowerCase().replace(/\s/g, "");
}
