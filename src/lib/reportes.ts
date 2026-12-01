// Tipos de reporte de una publicación. "Examen o tarea" va primero: es el riesgo principal (RN-11).
export const TIPO_REPORTE = {
  EXAMEN_O_TAREA: "Examen o tarea para entregar como propia",
  ESTAFA: "Posible estafa",
  CONTENIDO_INAPROPIADO: "Contenido inapropiado",
  OTRO: "Otro motivo",
} as const;

export type TipoReporte = keyof typeof TIPO_REPORTE;

export const PRIORIDAD_REPORTE: Record<TipoReporte, number> = { EXAMEN_O_TAREA: 0, ESTAFA: 1, CONTENIDO_INAPROPIADO: 2, OTRO: 3 };
