// Piezas visuales del panel que se renderizan en el servidor (encabezados, tarjetas, tablas vacías).
export function Encabezado({ titulo, desc, sup = "Panel" }: { titulo: string; desc?: React.ReactNode; sup?: string }) {
  return (
    <header className="mb-6">
      <p className="mb-1 text-xs font-bold tracking-[0.18em] text-bosque-700 uppercase">{sup}</p>
      <h1 className="font-display text-3xl font-bold tracking-tight">{titulo}</h1>
      {desc && <p className="mt-1.5 max-w-2xl text-sm text-tinta/65">{desc}</p>}
    </header>
  );
}

export function Caja({ titulo, extra, children, className = "" }: { titulo?: string; extra?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`tarjeta p-5 sm:p-6 ${className}`}>
      {(titulo || extra) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {titulo && <h2 className="font-display text-xl font-bold">{titulo}</h2>}
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function SinDatos({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-bosque-50/60 px-4 py-8 text-center text-sm font-medium text-tinta/60">{children}</p>;
}

export function Dato({ etiqueta, valor, nota }: { etiqueta: string; valor: React.ReactNode; nota?: string }) {
  return (
    <div className="tarjeta p-5">
      <p className="text-xs font-bold tracking-wider text-tinta/50 uppercase">{etiqueta}</p>
      <p className="mt-1 font-display text-3xl font-bold">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-tinta/55">{nota}</p>}
    </div>
  );
}
