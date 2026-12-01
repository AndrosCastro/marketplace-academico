// Tabla de permisos del panel por rol. Se revisa EN EL SERVIDOR en cada página y cada acción:
// ocultar un botón no es seguridad. Una prueba automática revisa la tabla completa.

export type RolEquipo = "DUENO" | "ADMIN" | "MODERADOR";

export const PERMISOS = [
  "panel", // entrar al panel e inicio
  "moderacion", // aprobar o rechazar servicios y atender reportes
  "catalogo", // universidades, carreras y materias
  "categorias", // tipos de servicio
  "miembros", // suspender o reactivar estudiantes
  "ajustes", // moderación previa, límites, soporte
  "equipo", // crear cuentas del panel y cambiar roles
  "bitacora", // ver todos los cambios
] as const;

export type Permiso = (typeof PERMISOS)[number];

const TABLA: Record<RolEquipo, readonly Permiso[]> = {
  DUENO: PERMISOS,
  ADMIN: ["panel", "moderacion", "catalogo", "categorias", "miembros", "ajustes"],
  MODERADOR: ["panel", "moderacion", "catalogo"],
};

export function puede(rol: RolEquipo, permiso: Permiso): boolean {
  return TABLA[rol].includes(permiso);
}

export const NOMBRE_ROL: Record<RolEquipo, string> = {
  DUENO: "Dueño",
  ADMIN: "Administrador",
  MODERADOR: "Moderador",
};

/** Solo el dueño asigna roles, y nunca puede crear otro dueño ni cambiarse a sí mismo. */
export function puedeAsignarRol(quien: RolEquipo, rolNuevo: RolEquipo, esUnoMismo: boolean): boolean {
  return quien === "DUENO" && rolNuevo !== "DUENO" && !esUnoMismo;
}
