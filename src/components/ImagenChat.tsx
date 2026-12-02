"use client";
// Imagen adjunta en el chat: miniatura dentro del mensaje y visor a pantalla completa al tocarla.
// La imagen llega por /api/archivos/[id]?ver=1, que revisa que el usuario participe en la solicitud.
import { useRef } from "react";

export function ImagenChat({ id, nombre, tamano }: { id: string; nombre: string; tamano: string }) {
  const visor = useRef<HTMLDialogElement>(null);
  const src = `/api/archivos/${id}?ver=1`;
  return (
    <>
      <button
        type="button"
        onClick={() => visor.current?.showModal()}
        className="mt-1.5 block cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-tinta/10 focus-visible:outline-2"
        aria-label={`Ver imagen ${nombre}`}
      >
        {/* <img> normal: es un archivo privado y no debe pasar por el optimizador de imágenes */}
        <img src={src} alt={nombre} loading="lazy" className="max-h-64 w-auto max-w-full bg-tinta/5 object-contain" />
      </button>
      <a href={`/api/archivos/${id}`} className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-80 hover:underline">
        ⬇ <span className="truncate">{nombre}</span> <span className="opacity-70">{tamano}</span>
      </a>

      <dialog
        ref={visor}
        aria-label={nombre}
        onClick={(e) => e.target === e.currentTarget && visor.current?.close()}
        className="m-auto max-h-[92vh] max-w-[94vw] bg-transparent p-0 backdrop:bg-black/80"
      >
        <div className="flex flex-col items-center gap-3">
          <img src={src} alt={nombre} className="max-h-[80vh] max-w-[94vw] rounded-lg object-contain shadow-2xl" />
          <div className="flex gap-2">
            <a href={`/api/archivos/${id}`} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#1b2236] hover:bg-white/90">
              Descargar
            </a>
            <button type="button" onClick={() => visor.current?.close()} className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/25">
              Cerrar
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
