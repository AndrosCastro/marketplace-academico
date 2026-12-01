// Bitácora del panel: cada acción del equipo queda registrada con quién, qué y el "antes → después".
// La base de datos impide editar o borrar registros (trigger trg_bitacora_inmutable).
import "server-only";
import { prisma } from "@/lib/db";
import { diferencias } from "./diff";

type Registro = {
  accion: string; // p. ej. SERVICIO_APROBADO
  entidad?: string; // servicio, reporte, materia, equipo, ajuste…
  entidadId?: string | number;
  resumen?: string; // frase corta legible: "Aprobó «Tutoría de Cálculo I»"
  antes?: Record<string, unknown>;
  despues?: Record<string, unknown>;
};

export async function auditar(equipoId: string | null, r: Registro) {
  const cambios = r.antes || r.despues ? diferencias(r.antes ?? {}, r.despues ?? {}) : undefined;
  await prisma.bitacora
    .create({
      data: {
        equipoId,
        accion: r.accion,
        entidad: r.entidad,
        entidadId: r.entidadId === undefined ? undefined : String(r.entidadId),
        detalle: r.resumen?.slice(0, 500),
        cambios: cambios && Object.keys(cambios).length ? cambios : undefined,
      },
    })
    .catch(() => {}); // la bitácora nunca debe tumbar la acción principal
}
