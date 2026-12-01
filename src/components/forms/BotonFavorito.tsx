"use client";
// Corazón de favoritos en el detalle del servicio. El estado real lo decide el servidor.
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { alternarFavorito } from "@/actions/favoritos";

function Corazon({ guardado }: { guardado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" aria-pressed={guardado} aria-busy={pending} className={`btn w-full border ${guardado ? "border-bosque-300 bg-bosque-50 text-bosque-800" : "border-tinta/15 bg-superficie text-tinta hover:bg-bosque-50"}`}>
      <span aria-hidden className={guardado ? "text-bosque-700" : ""}>
        {guardado ? "♥" : "♡"}
      </span>
      {guardado ? "Guardado en favoritos" : "Guardar en favoritos"}
    </button>
  );
}

export function BotonFavorito({ servicioId, guardado }: { servicioId: string; guardado: boolean }) {
  const [st, accion] = useActionState(alternarFavorito, undefined);
  return (
    <form action={accion}>
      <input type="hidden" name="servicioId" value={servicioId} />
      <Corazon guardado={guardado} />
      {st?.error && (
        <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700">
          {st.error}
        </p>
      )}
    </form>
  );
}
