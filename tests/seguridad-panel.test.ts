// Pruebas unitarias de la seguridad del panel: permisos por rol, cifrado, códigos TOTP y bitácora.
import { describe, it, expect, beforeAll } from "vitest";
import * as OTPAuth from "otpauth";
import { puede, puedeAsignarRol, PERMISOS, type RolEquipo } from "../src/lib/equipo/permisos";
import { cifrar, descifrar, nuevoSecretoTotp, verificarTotp, generarCodigoTotp, generarCodigosRespaldo, sha256 } from "../src/lib/equipo/cifrado";
import { diferencias } from "../src/lib/equipo/diff";

beforeAll(() => {
  process.env.APP_SECRET = "clave-de-prueba-unitaria-0123456789-abcdefghijklmnop";
});

describe("Tabla completa de permisos (se revisa en el servidor)", () => {
  // Esperado exactamente como en la guía de seguridad: si alguien cambia un permiso sin querer, esta prueba falla.
  const ESPERADO: Record<RolEquipo, string[]> = {
    DUENO: ["panel", "moderacion", "catalogo", "categorias", "miembros", "ajustes", "equipo", "bitacora"],
    ADMIN: ["panel", "moderacion", "catalogo", "categorias", "miembros", "ajustes"],
    MODERADOR: ["panel", "moderacion", "catalogo"],
  };
  for (const rol of Object.keys(ESPERADO) as RolEquipo[]) {
    it(`${rol}: permisos exactos`, () => {
      const tiene = PERMISOS.filter((p) => puede(rol, p));
      expect(tiene).toEqual(ESPERADO[rol]);
    });
  }
  it("solo el dueño asigna roles; nunca crea otro dueño ni se cambia a sí mismo", () => {
    expect(puedeAsignarRol("DUENO", "ADMIN", false)).toBe(true);
    expect(puedeAsignarRol("DUENO", "DUENO", false)).toBe(false);
    expect(puedeAsignarRol("DUENO", "MODERADOR", true)).toBe(false);
    expect(puedeAsignarRol("ADMIN", "MODERADOR", false)).toBe(false);
    expect(puedeAsignarRol("MODERADOR", "MODERADOR", false)).toBe(false);
  });
});

describe("Cifrado AES-256-GCM del secreto del autenticador", () => {
  it("cifra y descifra; el texto cifrado no contiene el original", () => {
    const s = nuevoSecretoTotp();
    const c = cifrar(s);
    expect(c.startsWith("v1.")).toBe(true);
    expect(c).not.toContain(s);
    expect(descifrar(c)).toBe(s);
  });
  it("si alguien altera el dato cifrado, falla (integridad)", () => {
    const c = cifrar("secreto");
    const partes = c.split(".");
    partes[3] = partes[3]!.slice(0, -2) + (partes[3]!.endsWith("A") ? "BB" : "AA");
    expect(() => descifrar(partes.join("."))).toThrow();
  });
  it("el mismo texto cifrado dos veces da resultados distintos (IV aleatorio)", () => {
    expect(cifrar("x")).not.toBe(cifrar("x"));
  });
});

describe("Códigos de Microsoft Authenticator (TOTP)", () => {
  const secreto = nuevoSecretoTotp();
  const ahora = 1_800_000_000_000;
  it("acepta el código actual y devuelve su paso de tiempo", () => {
    const c = generarCodigoTotp(secreto, ahora);
    expect(verificarTotp(secreto, c, null, ahora)).toBe(Math.floor(ahora / 30000));
  });
  it("tolera ±30 s de diferencia de reloj", () => {
    const c = generarCodigoTotp(secreto, ahora - 30_000);
    expect(verificarTotp(secreto, c, null, ahora)).not.toBeNull();
  });
  it("rechaza un código ya usado (mismo paso) y uno viejo", () => {
    const c = generarCodigoTotp(secreto, ahora);
    const paso = verificarTotp(secreto, c, null, ahora)!;
    expect(verificarTotp(secreto, c, paso, ahora)).toBeNull();
    expect(verificarTotp(secreto, generarCodigoTotp(secreto, ahora - 120_000), null, ahora)).toBeNull();
  });
  it("rechaza formatos inválidos", () => {
    expect(verificarTotp(secreto, "12345", null, ahora)).toBeNull();
    expect(verificarTotp(secreto, "abcdef", null, ahora)).toBeNull();
  });
  it("es compatible con la app (SHA1, 6 dígitos, 30 s)", () => {
    const app = new OTPAuth.TOTP({ algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secreto) });
    expect(app.generate({ timestamp: ahora })).toBe(generarCodigoTotp(secreto, ahora));
  });
});

describe("Códigos de respaldo", () => {
  it("8 códigos únicos con formato abcd-efgh y sin caracteres confusos", () => {
    const c = generarCodigosRespaldo();
    expect(c).toHaveLength(8);
    expect(new Set(c).size).toBe(8);
    for (const x of c) expect(x).toMatch(/^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/);
  });
  it("en la base solo se guarda su sha256 (64 caracteres hex)", () => {
    expect(sha256("abcd-efgh")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("Bitácora: antes → después", () => {
  it("solo registra lo que cambió", () => {
    expect(diferencias({ a: 1, b: "x" }, { a: 1, b: "y" })).toEqual({ b: ["x", "y"] });
  });
  it("nunca guarda secretos: contraseñas, tokens o códigos salen como •••", () => {
    const d = diferencias({ contrasenia: "vieja", totpSecreto: "AAA" }, { contrasenia: "nueva", totpSecreto: "BBB" });
    expect(d).toEqual({ contrasenia: ["•••", "•••"], totpSecreto: ["•••", "•••"] });
  });
  it("normaliza fechas para compararlas", () => {
    const f = new Date("2026-12-01T10:00:00Z");
    expect(diferencias({ f }, { f: new Date(f) })).toEqual({});
  });
});
