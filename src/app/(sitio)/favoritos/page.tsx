// Mis favoritos: servicios que el estudiante guardó para revisarlos después.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/sesion";
import { seleccionTarjeta, aTarjeta } from "@/lib/consultas";
import { TarjetaServicio, Titulo, Vacio } from "@/components/ui";

export const metadata = { title: "Mis favoritos" };

export default async function Favoritos() {
  const u = await requerirUsuario("/favoritos");
  const favoritos = await prisma.favorito.findMany({
    where: { usuarioId: u.id },
    orderBy: { fecha: "desc" },
    select: { servicio: { select: { ...seleccionTarjeta, estado: true } } },
  });
  const disponibles = favoritos.filter((f) => f.servicio.estado === "ACTIVO");
  const noDisponibles = favoritos.length - disponibles.length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Titulo sup="Tu lista" desc="Los servicios que guardaste con ♡ para compararlos o solicitarlos después.">
        Mis favoritos
      </Titulo>
      {disponibles.length === 0 ? (
        <Vacio titulo="Aún no guardas servicios">
          Abre un servicio del{" "}
          <Link href="/servicios" className="font-semibold text-bosque-700 underline">
            catálogo
          </Link>{" "}
          y toca «Guardar en favoritos».
        </Vacio>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {disponibles.map(({ servicio: { estado: _e, ...s } }) => (
            <TarjetaServicio key={s.id} s={aTarjeta(s)} />
          ))}
        </div>
      )}
      {noDisponibles > 0 && <p className="mt-6 text-sm text-tinta/55">{noDisponibles} de tus favoritos ya no están disponibles (fueron retirados).</p>}
    </div>
  );
}
