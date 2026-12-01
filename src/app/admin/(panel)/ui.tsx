"use client";
// Piezas de interfaz del panel: formulario con mensaje de resultado y botón con confirmación.
// Lección aprendida: el botón NO se desactiva en el clic (eso cancela el envío en producción);
// el estado "procesando" se lee con useFormStatus.
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoForm } from "@/lib/form";

type Accion = (estado: EstadoForm, fd: FormData) => Promise<EstadoForm>;

export function FormAccion({
  accion,
  children,
  className = "",
  confirmar,
}: {
  accion: Accion;
  children: React.ReactNode;
  className?: string;
  confirmar?: string;
}) {
  const [st, ejecutar] = useActionState(accion, undefined);
  return (
    <form
      action={ejecutar}
      className={className}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {children}
      {st?.error && (
        <p role="alert" className="mt-2 w-full text-xs font-semibold text-red-700">
          {st.error}
        </p>
      )}
      {st?.ok && (
        <p role="status" className="mt-2 w-full text-xs font-semibold text-exito-800">
          {st.ok}
        </p>
      )}
    </form>
  );
}

export function Boton({ children, clase = "btn-primario", pendiente = "…" }: { children: React.ReactNode; clase?: string; pendiente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={clase} aria-busy={pending}>
      {pending ? pendiente : children}
    </button>
  );
}
