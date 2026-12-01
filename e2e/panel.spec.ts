// =====================================================================
// Pruebas de extremo a extremo del panel seguro, la moderación previa, el catálogo académico y favoritos.
// Los códigos de Microsoft Authenticator se calculan con la misma librería (otpauth) a partir de la
// clave que muestra la pantalla, igual que lo haría la app del celular.
// Solo contra la base LOCAL: crea cuentas con el prefijo «zz-prueba» y las borra al terminar.
// =====================================================================
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import * as OTPAuth from "otpauth";
import { readFileSync, existsSync } from "node:fs";

if (existsSync(".env")) {
  for (const l of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2];
  }
}
if (!/localhost|127\.0\.0\.1|@db:/.test(process.env.DATABASE_URL ?? "")) throw new Error("Estas pruebas solo corren contra la base local.");

const db = new PrismaClient();
const RUN = Date.now().toString(36);
const PASS = "PanelPrueba#2026";
const DUENO = { correo: `zz-prueba-dueno-${RUN}@studia.test`, nombre: "Dueño de Prueba" };
const MOD = { correo: `zz-prueba-mod-${RUN}@studia.test`, nombre: "Moderador de Prueba" };
const EST = { correo: `zz-prueba-est-${RUN}@e2e.test`, nombre: "Estudiante de Prueba" };
const secretos: Record<string, string> = {};
let ultimoPaso: Record<string, number> = {};
let ctxD: BrowserContext, ctxM: BrowserContext, ctxE: BrowserContext;
let pD: Page, pM: Page, pE: Page;

test.describe.configure({ mode: "serial" });

/** Código TOTP nuevo (nunca el mismo paso de 30 s dos veces, como exige el servidor). */
async function codigo(correo: string): Promise<string> {
  const totp = new OTPAuth.TOTP({ algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secretos[correo]!) });
  let paso = Math.floor(Date.now() / 30000);
  if (ultimoPaso[correo] !== undefined && paso <= ultimoPaso[correo]!) {
    await new Promise((r) => setTimeout(r, (ultimoPaso[correo]! + 1) * 30000 - Date.now() + 300));
    paso = Math.floor(Date.now() / 30000);
  }
  ultimoPaso[correo] = paso;
  return totp.generate();
}

async function entrarPanel(p: Page, correo: string, primeraVez: boolean) {
  await p.goto("/admin/login");
  await p.locator("#campo-correo").fill(correo);
  await p.locator("#campo-contrasenia").fill(PASS);
  await p.getByRole("button", { name: "Continuar" }).click();
  if (primeraVez) {
    await p.waitForURL(/configurar-2fa/);
    secretos[correo] = (await p.locator('[data-prueba="clave-totp"]').innerText()).replace(/\s/g, "");
    await p.locator("#campo-codigo").fill(await codigo(correo));
    await p.getByRole("button", { name: "Activar autenticador" }).click();
    await expect(p.locator('[data-prueba="codigos-respaldo"] li')).toHaveCount(8);
    await p.getByRole("link", { name: "Ya los guardé, ir al panel" }).click();
  } else {
    await p.waitForURL(/verificar/);
    await p.locator("#campo-codigo").fill(await codigo(correo));
    await p.getByRole("button", { name: "Entrar al panel" }).click();
  }
  await p.waitForURL((u) => u.pathname === "/admin");
}

test.beforeAll(async ({ browser }) => {
  const hash = await bcrypt.hash(PASS, 10);
  await db.equipo.createMany({
    data: [
      { ...DUENO, rol: "DUENO", contrasenia: hash, debeCambiarContrasenia: false },
      { ...MOD, rol: "MODERADOR", contrasenia: hash, debeCambiarContrasenia: false },
    ],
  });
  await db.usuario.create({ data: { ...EST, contrasenia: hash } });
  [ctxD, ctxM, ctxE] = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
  [pD, pM, pE] = await Promise.all([ctxD.newPage(), ctxM.newPage(), ctxE.newPage()]);
  for (const p of [pD, pM, pE]) p.on("dialog", (d) => d.accept());
});

test.afterAll(async () => {
  await Promise.all([ctxD?.close(), ctxM?.close(), ctxE?.close()]);
  await db.ajuste.upsert({ where: { clave: "moderacion_previa" }, update: { valor: "false" }, create: { clave: "moderacion_previa", valor: "false" } });
  const est = await db.usuario.findUnique({ where: { correo: EST.correo } });
  if (est) {
    await db.reporte.deleteMany({ where: { OR: [{ reportanteId: est.id }, { servicio: { proveedorId: est.id } }] } });
    await db.favorito.deleteMany({ where: { usuarioId: est.id } });
    await db.servicio.deleteMany({ where: { proveedorId: est.id } });
    await db.usuario.delete({ where: { id: est.id } });
  }
  await db.equipo.deleteMany({ where: { correo: { startsWith: "zz-prueba-" } } });
  await db.intentoAcceso.deleteMany({ where: { clave: { contains: RUN } } });
  await db.$disconnect();
});

test("PA-01 Una cuenta de estudiante no sirve para entrar al panel", async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/admin");
  await expect(p).toHaveURL(/\/admin\/login/);
  await p.locator("#campo-correo").fill(EST.correo);
  await p.locator("#campo-contrasenia").fill(PASS);
  await p.getByRole("button", { name: "Continuar" }).click();
  await expect(p.getByText("Correo o contraseña incorrectos.")).toBeVisible();
  await ctx.close();
});

test("PA-02 Primer ingreso: QR de Microsoft Authenticator, activación y 8 códigos de respaldo", async () => {
  await entrarPanel(pD, DUENO.correo, true);
  await expect(pD.getByRole("heading", { name: /Hola, Dueño/ })).toBeVisible();
  const e = await db.equipo.findUniqueOrThrow({ where: { correo: DUENO.correo } });
  expect(e.totpActivo).toBe(true);
  expect(e.totpSecreto?.startsWith("v1.")).toBe(true); // guardado cifrado, nunca en texto plano
  expect(await db.codigoRespaldo.count({ where: { equipoId: e.id } })).toBe(8);
});

test("PA-03 Con contraseña correcta pero sin código no se entra al panel", async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/admin/login");
  await p.locator("#campo-correo").fill(DUENO.correo);
  await p.locator("#campo-contrasenia").fill(PASS);
  await p.getByRole("button", { name: "Continuar" }).click();
  await p.waitForURL(/verificar/);
  await p.goto("/admin/moderacion");
  await expect(p).toHaveURL(/verificar/);
  await ctx.close();
});

test("PA-04 Cinco códigos incorrectos bloquean la cuenta 15 minutos", async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/admin/login");
  await p.locator("#campo-correo").fill(DUENO.correo);
  await p.locator("#campo-contrasenia").fill(PASS);
  await p.getByRole("button", { name: "Continuar" }).click();
  await p.waitForURL(/verificar/);
  for (let i = 0; i < 5; i++) {
    await p.locator("#campo-codigo").fill(String(100000 + i));
    await p.getByRole("button", { name: "Entrar al panel" }).click();
    await expect(p.getByText("El código no es válido.")).toBeVisible();
  }
  await p.locator("#campo-codigo").fill(await codigo(DUENO.correo));
  await p.getByRole("button", { name: "Entrar al panel" }).click();
  await expect(p.getByText("Demasiados códigos incorrectos")).toBeVisible();
  await ctx.close();
  // El dueño puede desbloquear reiniciando; aquí limpiamos para seguir.
  const e = await db.equipo.findUniqueOrThrow({ where: { correo: DUENO.correo } });
  await db.intentoAcceso.deleteMany({ where: { clave: `panel:totp:${e.id}` } });
});

test("PA-05 El moderador no puede entrar a Equipo ni Bitácora (permisos en el servidor)", async () => {
  await entrarPanel(pM, MOD.correo, true);
  await expect(pM.getByRole("link", { name: /Equipo y roles/ })).toHaveCount(0);
  await pM.goto("/admin/equipo");
  await expect(pM).toHaveURL(/sin-permiso/);
  await expect(pM.getByText("Tu rol no tiene acceso a esa sección.")).toBeVisible();
  await pM.goto("/admin/bitacora");
  await expect(pM).toHaveURL(/sin-permiso/);
});

test("PA-06 Activar moderación previa: el servicio nuevo queda en revisión", async () => {
  await pD.goto("/admin/ajustes");
  await pD.locator('input[name="moderacion_previa"]').check();
  await pD.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(pD.getByText("Ajustes guardados.")).toBeVisible();

  await pE.goto("/login");
  await pE.locator("#campo-correo").fill(EST.correo);
  await pE.locator("#campo-contrasenia").fill(PASS);
  await pE.getByRole("button", { name: "Iniciar sesión" }).click();
  await pE.waitForURL(/servicios/);
  // «Programación I» existe en UTH y en UNAH: se elige la de UTH por su id (el menú las agrupa por universidad).
  const progUth = await db.materia.findFirstOrThrow({ where: { nombre: "Programación I", carrera: { universidad: { siglas: "UTH" } } } });
  for (const titulo of [`Tutoría de Programación I ${RUN}`, `Asesoría de AutoCAD ${RUN}`]) {
    await pE.goto("/servicios/nuevo");
    await pE.locator("#campo-titulo").fill(titulo);
    await pE.locator("#campo-descripcion").fill("Explico paso a paso con ejercicios propios y guías de práctica para el parcial.");
    await pE.locator("#categoriaId").selectOption({ label: "💻 Programación" });
    await pE.locator("#materiaId").selectOption(String(progUth.id));
    await pE.locator("#campo-precio").fill("150");
    await pE.getByRole("button", { name: "Publicar servicio" }).click();
    await expect(pE.getByText("Tu servicio está en revisión")).toBeVisible();
  }
  await pE.goto(`/servicios?q=${RUN}`);
  await expect(pE.getByText("Sin resultados")).toBeVisible(); // todavía no aparece en el catálogo
});

test("PA-07 El moderador aprueba uno y rechaza otro con motivo obligatorio", async () => {
  await pM.goto("/admin/moderacion");
  const aprobar = pM.locator("li", { hasText: `Tutoría de Programación I ${RUN}` });
  await aprobar.getByRole("button", { name: "✓ Aprobar" }).click();
  // Sale de la cola y pasa a «Revisados recientemente» como Aprobado
  const revisado = pM.locator("section li", { hasText: `Tutoría de Programación I ${RUN}` });
  await expect(revisado.getByText("Aprobado")).toBeVisible();

  const rechazar = pM.locator("li", { hasText: `Asesoría de AutoCAD ${RUN}` });
  await rechazar.locator('input[name="motivo"]').fill("Falta detallar qué incluye la asesoría.");
  await rechazar.getByRole("button", { name: "Rechazar" }).click();
  await expect(pM.locator("section li", { hasText: `Asesoría de AutoCAD ${RUN}` }).getByText("Rechazado")).toBeVisible();

  await pE.goto("/mis-servicios");
  await expect(pE.getByText("Motivo: Falta detallar qué incluye la asesoría.")).toBeVisible();
  // La base de datos exige motivo para rechazar (CHECK)
  const s = await db.servicio.findFirstOrThrow({ where: { titulo: `Tutoría de Programación I ${RUN}` } });
  await expect(db.servicio.update({ where: { id: s.id }, data: { estado: "RECHAZADO", motivoRechazo: null } })).rejects.toThrow();
});

test("PA-08 Filtro universidad → carrera → materia muestra el servicio aprobado", async () => {
  const uth = await db.universidad.findUniqueOrThrow({ where: { siglas: "UTH" } });
  const mat = await db.materia.findFirstOrThrow({ where: { nombre: "Programación I", carrera: { universidadId: uth.id } } });
  await pE.goto(`/servicios?uni=${uth.id}&car=${mat.carreraId}&mat=${mat.id}`);
  await expect(pE.getByRole("heading", { name: `Tutoría de Programación I ${RUN}` })).toBeVisible();
  await expect(pE.locator("#mat")).toHaveValue(String(mat.id));
  await pE.goto(`/servicios?mat=${mat.id}&q=AutoCAD%20${RUN}`);
  await expect(pE.getByText("Sin resultados")).toBeVisible(); // el rechazado no aparece
});

test("PA-09 Favoritos: guardar un servicio ajeno y verlo en «Mis favoritos»", async () => {
  const ajeno = await db.servicio.findFirstOrThrow({ where: { estado: "ACTIVO", proveedor: { correo: { not: EST.correo } } } });
  await pE.goto(`/servicios/${ajeno.id}`);
  await pE.getByRole("button", { name: "Guardar en favoritos" }).click();
  await expect(pE.getByRole("button", { name: "Guardado en favoritos" })).toBeVisible();
  await pE.goto("/favoritos");
  await expect(pE.getByRole("heading", { name: ajeno.titulo })).toBeVisible();
  // No se puede guardar un servicio propio (también lo impide la base)
  const propio = await db.servicio.findFirstOrThrow({ where: { proveedor: { correo: EST.correo } } });
  const est = await db.usuario.findUniqueOrThrow({ where: { correo: EST.correo } });
  await expect(db.favorito.create({ data: { usuarioId: est.id, servicioId: propio.id } })).rejects.toThrow();
});

test("PA-10 Reporte por «examen o tarea» aparece primero y el moderador lo atiende", async () => {
  const aprobado = await db.servicio.findFirstOrThrow({ where: { titulo: `Tutoría de Programación I ${RUN}` } });
  const otro = await db.usuario.findFirstOrThrow({ where: { correo: "ana@marketplace.test" } });
  await db.reporte.create({ data: { servicioId: aprobado.id, reportanteId: otro.id, tipo: "EXAMEN_O_TAREA", motivo: "Prueba automática de reporte por integridad." } });
  await pM.goto("/admin/reportes");
  const primero = pM.locator("main li").first();
  await expect(primero.getByText("Examen o tarea para entregar como propia")).toBeVisible();
  const item = pM.locator("li", { hasText: `Tutoría de Programación I ${RUN}` });
  await item.getByRole("button", { name: "Pausar servicio" }).click();
  // Sale de los abiertos y aparece en «Atendidos recientemente»
  await expect(pM.locator("section li", { hasText: `Tutoría de Programación I ${RUN}` }).getByText(/Resuelto por/)).toBeVisible();
  expect((await db.servicio.findUniqueOrThrow({ where: { id: aprobado.id } })).estado).toBe("RETIRADO");
});

test("PA-11 La bitácora registra quién hizo qué, con antes → después, y es inmutable", async () => {
  await pD.goto("/admin/bitacora?que=moderacion");
  await expect(pD.getByText("SERVICIO_APROBADO").first()).toBeVisible();
  await expect(pD.getByText("SERVICIO_RECHAZADO").first()).toBeVisible();
  await pD.goto("/admin/bitacora?que=ajustes");
  await pD.getByText("Ver qué cambió").first().click();
  await expect(pD.getByText("moderacion_previa").first()).toBeVisible();
  const fila = await db.bitacora.findFirstOrThrow({ where: { accion: "SERVICIO_APROBADO" } });
  await expect(db.bitacora.update({ where: { id: fila.id }, data: { detalle: "alterado" } })).rejects.toThrow();
});

test("PA-12 El dueño crea una cuenta con contraseña temporal y cambia su rol", async () => {
  const correo = `zz-prueba-nuevo-${RUN}@studia.test`;
  await pD.goto("/admin/equipo");
  await pD.locator('input[name="nombre"]').fill("Cuenta Nueva Prueba");
  await pD.locator('input[name="correo"]').fill(correo);
  await pD.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(pD.getByText("Contraseña temporal (entrégala en persona)", { exact: false })).toBeVisible();
  const fila = pD.locator("div.tarjeta", { hasText: correo });
  await fila.getByRole("button", { name: "Hacer administrador" }).click();
  await expect(pD.getByText("Rol actualizado")).toBeVisible();
  expect((await db.equipo.findUniqueOrThrow({ where: { correo } })).rol).toBe("ADMIN");
});

test("PA-13 El panel no aparece en buscadores y no queda en caché", async () => {
  const r = await pD.request.get("/admin/login");
  expect(r.headers()["x-robots-tag"]).toContain("noindex");
  expect(r.headers()["cache-control"]).toContain("no-store");
});

test("PA-14 Celular: todas las secciones del panel caben en 390 px sin desplazamiento horizontal", async () => {
  await pD.setViewportSize({ width: 390, height: 844 });
  for (const ruta of ["/admin", "/admin/moderacion", "/admin/reportes", "/admin/servicios", "/admin/catalogo", "/admin/categorias", "/admin/miembros", "/admin/ajustes", "/admin/equipo", "/admin/bitacora", "/admin/cuenta"]) {
    await pD.goto(ruta);
    const ancho = await pD.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho, `${ruta} mide ${ancho}px`).toBeLessThanOrEqual(390);
  }
});
