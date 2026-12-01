"use server";
// Acceso al panel en dos pasos: 1) correo y contraseña, 2) código de Microsoft Authenticator.
// 5 intentos fallidos en 15 minutos por correo o por cuenta bloquean 15 minutos.
// Por red (IP) el tope es 30: en la universidad muchos comparten el mismo internet.
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ipCliente } from "@/lib/sesion";
import { contraseniaSchema } from "@/lib/validacion";
import { type EstadoForm, str } from "@/lib/form";
import { crearSesionMfa, elevarSesion, cerrarSesionPanel, equipoActual } from "@/lib/equipo/sesion";
import {
  descifrar,
  verificarTotp,
  generarCodigosRespaldo,
  normalizarCodigoRespaldo,
  sha256,
} from "@/lib/equipo/cifrado";
import { auditar } from "@/lib/equipo/auditoria";

const MAX_FALLOS = 5;
const MAX_FALLOS_IP = 30;
const VENTANA_MS = 15 * 60 * 1000;
// Hash de relleno: si el correo no existe, se compara igual para tardar lo mismo (no revela quién tiene cuenta).
const HASH_RELLENO = "$2b$12$CnojZToP3EH0pcI0zbHJA.hAE.UJFUvfLhUnsoxwMvklxAjhZD0/6";

async function bloqueado(claves: string[]) {
  const desde = new Date(Date.now() - VENTANA_MS);
  const n = await Promise.all(claves.map((clave) => prisma.intentoAcceso.count({ where: { clave, exitoso: false, fecha: { gte: desde } } })));
  return n.some((x, i) => x >= (claves[i]!.startsWith("panel:ip:") ? MAX_FALLOS_IP : MAX_FALLOS));
}
async function anotarFallo(claves: string[]) {
  await prisma.intentoAcceso.createMany({ data: claves.map((clave) => ({ clave, exitoso: false })) });
}

// ---------------------------------------------------------------- Paso 1
export async function iniciarSesionPanel(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const correo = (str(fd, "correo") ?? "").trim().toLowerCase().slice(0, 150);
  const contrasenia = (str(fd, "contrasenia") ?? "").slice(0, 72);
  if (!correo || !contrasenia) return { error: "Escribe tu correo y tu contraseña.", valores: { correo } };

  const ip = await ipCliente();
  const claves = [`panel:correo:${correo}`, `panel:ip:${ip}`];
  if (await bloqueado(claves)) return { error: "Demasiados intentos fallidos. Espera 15 minutos.", valores: { correo } };

  const e = await prisma.equipo.findUnique({ where: { correo } });
  const ok = await bcrypt.compare(contrasenia, e?.contrasenia ?? HASH_RELLENO);
  if (!e || !ok || !e.activo) {
    await anotarFallo(claves);
    await auditar(e?.id ?? null, { accion: "PANEL_LOGIN_FALLIDO", entidad: "equipo", resumen: `correo=${correo} ip=${ip}` });
    return { error: "Correo o contraseña incorrectos.", valores: { correo } };
  }
  await crearSesionMfa(e.id);
  redirect(e.totpActivo ? "/admin/verificar" : "/admin/configurar-2fa");
}

// ---------------------------------------------------------------- Paso 2
export async function verificarCodigo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoActual();
  if (!yo || yo.etapa !== "MFA") redirect("/admin/login");
  const claves = [`panel:totp:${yo.id}`];
  if (await bloqueado(claves)) return { error: "Demasiados códigos incorrectos. Espera 15 minutos o pide al dueño que reinicie tu autenticador." };

  const entrada = (str(fd, "codigo") ?? "").replace(/\s/g, "");
  const e = await prisma.equipo.findUniqueOrThrow({ where: { id: yo.id } });
  let valido = false;

  if (/^\d{6}$/.test(entrada) && e.totpSecreto) {
    const paso = verificarTotp(descifrar(e.totpSecreto), entrada, e.totpUltimoPaso);
    if (paso !== null) {
      // Actualización condicionada: si dos pestañas usan el mismo código a la vez, solo una gana.
      const r = await prisma.equipo.updateMany({
        where: { id: e.id, OR: [{ totpUltimoPaso: null }, { totpUltimoPaso: { lt: paso } }] },
        data: { totpUltimoPaso: paso },
      });
      valido = r.count === 1;
    }
  } else if (/^[a-z0-9]{4}-?[a-z0-9]{4}$/i.test(entrada)) {
    const c = normalizarCodigoRespaldo(entrada.includes("-") ? entrada : `${entrada.slice(0, 4)}-${entrada.slice(4)}`);
    const r = await prisma.codigoRespaldo.updateMany({ where: { equipoId: e.id, hash: sha256(c), usadoEn: null }, data: { usadoEn: new Date() } });
    valido = r.count === 1;
    if (valido) await auditar(e.id, { accion: "PANEL_CODIGO_RESPALDO_USADO", entidad: "equipo", entidadId: e.id });
  }

  if (!valido) {
    await anotarFallo(claves);
    await auditar(e.id, { accion: "PANEL_CODIGO_FALLIDO", entidad: "equipo", entidadId: e.id });
    return { error: "El código no es válido. Revisa que la hora de tu celular sea automática." };
  }
  await prisma.intentoAcceso.deleteMany({ where: { clave: { in: claves } } });
  await elevarSesion(yo.sesionId, e.id);
  await auditar(e.id, { accion: "PANEL_LOGIN", entidad: "equipo", entidadId: e.id, resumen: "Inició sesión en el panel" });
  redirect(e.debeCambiarContrasenia ? "/admin/cambiar-contrasena" : "/admin");
}

// ---------------------------------------------------------------- Configurar autenticador (primera vez)
export type EstadoActivacion = { error?: string; codigos?: string[] } | undefined;

export async function activarAutenticador(_: EstadoActivacion, fd: FormData): Promise<EstadoActivacion> {
  const yo = await equipoActual();
  if (!yo || yo.etapa !== "MFA" || yo.totpActivo) redirect("/admin/login");
  const claves = [`panel:totp:${yo.id}`];
  if (await bloqueado(claves)) return { error: "Demasiados códigos incorrectos. Espera 15 minutos." };

  const e = await prisma.equipo.findUniqueOrThrow({ where: { id: yo.id } });
  const codigo = (str(fd, "codigo") ?? "").replace(/\s/g, "");
  const paso = e.totpSecreto ? verificarTotp(descifrar(e.totpSecreto), codigo, null) : null;
  if (paso === null) {
    await anotarFallo(claves);
    return { error: "El código no coincide. Escanea el QR otra vez y escribe el código que muestra ahora la app." };
  }
  const codigos = generarCodigosRespaldo();
  await prisma.$transaction([
    prisma.equipo.update({ where: { id: e.id }, data: { totpActivo: true, totpUltimoPaso: paso } }),
    prisma.codigoRespaldo.deleteMany({ where: { equipoId: e.id } }),
    prisma.codigoRespaldo.createMany({ data: codigos.map((c) => ({ equipoId: e.id, hash: sha256(c) })) }),
  ]);
  await elevarSesion(yo.sesionId, e.id);
  await auditar(e.id, { accion: "PANEL_AUTENTICADOR_ACTIVADO", entidad: "equipo", entidadId: e.id, resumen: "Configuró Microsoft Authenticator" });
  return { codigos }; // se muestran UNA sola vez
}

// ---------------------------------------------------------------- Contraseña temporal → definitiva
export async function cambiarContraseniaInicial(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoActual();
  if (!yo || yo.etapa !== "COMPLETA") redirect("/admin/login");
  const nueva = contraseniaSchema.safeParse(str(fd, "nueva"));
  if (!nueva.success) return { campos: { nueva: nueva.error.issues[0]!.message } };
  if (nueva.data !== str(fd, "confirmacion")) return { campos: { confirmacion: "Las contraseñas no coinciden." } };
  const e = await prisma.equipo.findUniqueOrThrow({ where: { id: yo.id } });
  if (await bcrypt.compare(nueva.data, e.contrasenia)) return { campos: { nueva: "Debe ser distinta de la contraseña temporal." } };

  await prisma.equipo.update({ where: { id: yo.id }, data: { contrasenia: await bcrypt.hash(nueva.data, 12), debeCambiarContrasenia: false } });
  // Cierra cualquier otra sesión abierta de esta persona.
  await prisma.equipoSesion.deleteMany({ where: { equipoId: yo.id, NOT: { id: yo.sesionId } } });
  await auditar(yo.id, { accion: "PANEL_CONTRASENIA_CAMBIADA", entidad: "equipo", entidadId: yo.id });
  redirect("/admin");
}

export async function salirDelPanel() {
  const yo = await equipoActual();
  await cerrarSesionPanel();
  if (yo) await auditar(yo.id, { accion: "PANEL_LOGOUT", entidad: "equipo", entidadId: yo.id });
  redirect("/admin/login");
}

