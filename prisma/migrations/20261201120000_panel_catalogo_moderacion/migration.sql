-- Panel seguro del equipo, catálogo académico (universidad → carrera → materia),
-- favoritos, moderación previa de servicios y ajustes editables.

-- CreateEnum
CREATE TYPE "RolEquipo" AS ENUM ('DUENO', 'ADMIN', 'MODERADOR');

-- CreateEnum
CREATE TYPE "EtapaSesion" AS ENUM ('MFA', 'COMPLETA');

-- CreateEnum
CREATE TYPE "TipoReporte" AS ENUM ('EXAMEN_O_TAREA', 'ESTAFA', 'CONTENIDO_INAPROPIADO', 'OTRO');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EstadoServicio" ADD VALUE 'EN_REVISION';
ALTER TYPE "EstadoServicio" ADD VALUE 'RECHAZADO';

-- Los antiguos administradores-estudiante pasan a ser estudiantes:
-- ahora el panel usa cuentas del equipo separadas (tabla "equipo").
UPDATE "usuarios" SET "rol" = 'ESTUDIANTE' WHERE "rol"::text = 'ADMIN';

-- AlterEnum
BEGIN;
CREATE TYPE "Rol_new" AS ENUM ('ESTUDIANTE');
ALTER TABLE "public"."usuarios" ALTER COLUMN "rol" DROP DEFAULT;
ALTER TABLE "usuarios" ALTER COLUMN "rol" TYPE "Rol_new" USING ("rol"::text::"Rol_new");
ALTER TYPE "Rol" RENAME TO "Rol_old";
ALTER TYPE "Rol_new" RENAME TO "Rol";
DROP TYPE "public"."Rol_old";
ALTER TABLE "usuarios" ALTER COLUMN "rol" SET DEFAULT 'ESTUDIANTE';
COMMIT;

-- AlterTable
ALTER TABLE "bitacora" ADD COLUMN     "cambios" JSONB,
ADD COLUMN     "entidad" VARCHAR(40),
ADD COLUMN     "entidad_id" VARCHAR(40),
ADD COLUMN     "id_equipo" TEXT;

-- AlterTable
ALTER TABLE "categorias" ADD COLUMN     "orden" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "visible" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "reportes" ADD COLUMN     "fecha_resolucion" TIMESTAMP(3),
ADD COLUMN     "id_resuelto_por" TEXT,
ADD COLUMN     "tipo" "TipoReporte" NOT NULL DEFAULT 'OTRO';

-- AlterTable
ALTER TABLE "servicios" ADD COLUMN     "fecha_revision" TIMESTAMP(3),
ADD COLUMN     "id_materia" INTEGER,
ADD COLUMN     "id_revisado_por" TEXT,
ADD COLUMN     "motivo_rechazo" VARCHAR(300);

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "id_universidad" INTEGER;

-- CreateTable
CREATE TABLE "universidades" (
    "id_universidad" SERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "siglas" VARCHAR(12) NOT NULL,
    "dominio_correo" VARCHAR(60),
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "universidades_pkey" PRIMARY KEY ("id_universidad")
);

-- CreateTable
CREATE TABLE "carreras" (
    "id_carrera" SERIAL NOT NULL,
    "id_universidad" INTEGER NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "carreras_pkey" PRIMARY KEY ("id_carrera")
);

-- CreateTable
CREATE TABLE "materias" (
    "id_materia" SERIAL NOT NULL,
    "id_carrera" INTEGER NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "codigo" VARCHAR(20),
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "materias_pkey" PRIMARY KEY ("id_materia")
);

-- CreateTable
CREATE TABLE "favoritos" (
    "id_usuario" TEXT NOT NULL,
    "id_servicio" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favoritos_pkey" PRIMARY KEY ("id_usuario","id_servicio")
);

-- CreateTable
CREATE TABLE "equipo" (
    "id_equipo" TEXT NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "contrasenia" VARCHAR(255) NOT NULL,
    "rol" "RolEquipo" NOT NULL DEFAULT 'MODERADOR',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "debe_cambiar_contrasenia" BOOLEAN NOT NULL DEFAULT true,
    "totp_secreto" VARCHAR(255),
    "totp_activo" BOOLEAN NOT NULL DEFAULT false,
    "totp_ultimo_paso" INTEGER,
    "bitacora_vista_en" TIMESTAMP(3),
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipo_pkey" PRIMARY KEY ("id_equipo")
);

-- CreateTable
CREATE TABLE "equipo_sesiones" (
    "id" TEXT NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "id_equipo" TEXT NOT NULL,
    "etapa" "EtapaSesion" NOT NULL DEFAULT 'MFA',
    "creada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_uso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "equipo_sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "codigos_respaldo" (
    "id" TEXT NOT NULL,
    "id_equipo" TEXT NOT NULL,
    "hash" VARCHAR(64) NOT NULL,
    "usado_en" TIMESTAMP(3),

    CONSTRAINT "codigos_respaldo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ajustes" (
    "clave" VARCHAR(60) NOT NULL,
    "valor" VARCHAR(500) NOT NULL,
    "actualizado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ajustes_pkey" PRIMARY KEY ("clave")
);

-- CreateIndex
CREATE UNIQUE INDEX "universidades_nombre_key" ON "universidades"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "universidades_siglas_key" ON "universidades"("siglas");

-- CreateIndex
CREATE UNIQUE INDEX "carreras_id_universidad_nombre_key" ON "carreras"("id_universidad", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "materias_id_carrera_nombre_key" ON "materias"("id_carrera", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_correo_key" ON "equipo"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_sesiones_token_hash_key" ON "equipo_sesiones"("token_hash");

-- CreateIndex
CREATE INDEX "equipo_sesiones_id_equipo_idx" ON "equipo_sesiones"("id_equipo");

-- CreateIndex
CREATE INDEX "codigos_respaldo_id_equipo_idx" ON "codigos_respaldo"("id_equipo");

-- CreateIndex
CREATE INDEX "bitacora_id_equipo_fecha_idx" ON "bitacora"("id_equipo", "fecha");

-- CreateIndex
CREATE INDEX "servicios_id_materia_idx" ON "servicios"("id_materia");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_id_universidad_fkey" FOREIGN KEY ("id_universidad") REFERENCES "universidades"("id_universidad") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicios" ADD CONSTRAINT "servicios_id_materia_fkey" FOREIGN KEY ("id_materia") REFERENCES "materias"("id_materia") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicios" ADD CONSTRAINT "servicios_id_revisado_por_fkey" FOREIGN KEY ("id_revisado_por") REFERENCES "equipo"("id_equipo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipo"("id_equipo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_id_resuelto_por_fkey" FOREIGN KEY ("id_resuelto_por") REFERENCES "equipo"("id_equipo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carreras" ADD CONSTRAINT "carreras_id_universidad_fkey" FOREIGN KEY ("id_universidad") REFERENCES "universidades"("id_universidad") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materias" ADD CONSTRAINT "materias_id_carrera_fkey" FOREIGN KEY ("id_carrera") REFERENCES "carreras"("id_carrera") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_id_servicio_fkey" FOREIGN KEY ("id_servicio") REFERENCES "servicios"("id_servicio") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipo_sesiones" ADD CONSTRAINT "equipo_sesiones_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipo"("id_equipo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "codigos_respaldo" ADD CONSTRAINT "codigos_respaldo_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipo"("id_equipo") ON DELETE CASCADE ON UPDATE CASCADE;

