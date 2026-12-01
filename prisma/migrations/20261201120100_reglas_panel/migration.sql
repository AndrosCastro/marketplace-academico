-- Reglas de negocio en la base de datos (última capa de validación, RNF-06).

-- Un servicio rechazado siempre lleva su motivo (el moderador debe explicar por qué).
ALTER TABLE "servicios" ADD CONSTRAINT "chk_servicio_rechazo_con_motivo"
  CHECK ("estado" <> 'RECHAZADO' OR ("motivo_rechazo" IS NOT NULL AND length(trim("motivo_rechazo")) >= 5));

-- Correos siempre en minúsculas (evita cuentas duplicadas por mayúsculas).
ALTER TABLE "usuarios" ADD CONSTRAINT "chk_usuario_correo_minusculas" CHECK ("correo" = lower("correo"));
ALTER TABLE "equipo"   ADD CONSTRAINT "chk_equipo_correo_minusculas"  CHECK ("correo" = lower("correo"));
ALTER TABLE "universidades" ADD CONSTRAINT "chk_universidad_dominio"
  CHECK ("dominio_correo" IS NULL OR "dominio_correo" = lower("dominio_correo"));

-- Textos del catálogo académico con longitud razonable.
ALTER TABLE "universidades" ADD CONSTRAINT "chk_universidad_nombre" CHECK (length(trim("nombre")) >= 3);
ALTER TABLE "carreras"      ADD CONSTRAINT "chk_carrera_nombre"     CHECK (length(trim("nombre")) >= 3);
ALTER TABLE "materias"      ADD CONSTRAINT "chk_materia_nombre"     CHECK (length(trim("nombre")) >= 3);

-- La materia de un servicio debe estar activa al publicarse (se valida también en el servidor).
-- Un estudiante no puede marcar como favorito su propio servicio.
CREATE OR REPLACE FUNCTION fn_favorito_no_propio() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "servicios" s WHERE s."id_servicio" = NEW."id_servicio" AND s."id_proveedor" = NEW."id_usuario") THEN
    RAISE EXCEPTION 'No se puede marcar como favorito un servicio propio';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_favorito_no_propio
  BEFORE INSERT ON "favoritos"
  FOR EACH ROW EXECUTE FUNCTION fn_favorito_no_propio();

-- La bitácora no se edita (solo se agregan filas). Única excepción: cuando se elimina
-- una cuenta, la base pone en NULL su referencia (ON DELETE SET NULL) y el registro se conserva.
CREATE OR REPLACE FUNCTION fn_bitacora_inmutable() RETURNS trigger AS $$
BEGIN
  IF NEW."accion" IS DISTINCT FROM OLD."accion" OR NEW."detalle" IS DISTINCT FROM OLD."detalle"
     OR NEW."cambios"::text IS DISTINCT FROM OLD."cambios"::text OR NEW."fecha" IS DISTINCT FROM OLD."fecha"
     OR NEW."entidad" IS DISTINCT FROM OLD."entidad" OR NEW."entidad_id" IS DISTINCT FROM OLD."entidad_id"
     OR (NEW."id_usuario" IS NOT NULL AND NEW."id_usuario" IS DISTINCT FROM OLD."id_usuario")
     OR (NEW."id_equipo" IS NOT NULL AND NEW."id_equipo" IS DISTINCT FROM OLD."id_equipo") THEN
    RAISE EXCEPTION 'La bitácora es de solo lectura';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bitacora_inmutable
  BEFORE UPDATE ON "bitacora"
  FOR EACH ROW EXECUTE FUNCTION fn_bitacora_inmutable();
