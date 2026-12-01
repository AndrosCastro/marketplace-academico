// Conexión única a PostgreSQL con Prisma (consultas parametrizadas: sin inyección SQL).
import { PrismaClient } from "@prisma/client";

// Una sola instancia de Prisma por proceso (evita agotar conexiones en desarrollo).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
