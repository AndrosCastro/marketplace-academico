"use client";
// Tres listas encadenadas: universidad → carrera → materia. Al cambiar una, se reinician las de abajo.
import { useState } from "react";
import type { ArbolAcademico } from "@/lib/catalogo-academico";

export function FiltroAcademico({ arbol, inicial }: { arbol: ArbolAcademico; inicial: { uni?: string; car?: string; mat?: string } }) {
  const [uni, setUni] = useState(inicial.uni ?? "");
  const [car, setCar] = useState(inicial.car ?? "");
  const [mat, setMat] = useState(inicial.mat ?? "");
  const carreras = arbol.find((u) => String(u.id) === uni)?.carreras ?? [];
  const materias = carreras.find((c) => String(c.id) === car)?.materias ?? [];
  return (
    <>
      <div>
        <label htmlFor="uni" className="sr-only">
          Universidad
        </label>
        <select id="uni" name="uni" value={uni} onChange={(e) => (setUni(e.target.value), setCar(""), setMat(""))} className="campo">
          <option value="">Todas las universidades</option>
          {arbol.map((u) => (
            <option key={u.id} value={u.id}>
              {u.siglas} · {u.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="car" className="sr-only">
          Carrera
        </label>
        <select id="car" name="car" value={car} onChange={(e) => (setCar(e.target.value), setMat(""))} disabled={!uni} className="campo disabled:opacity-60">
          <option value="">{uni ? "Todas las carreras" : "Elige universidad"}</option>
          {carreras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="mat" className="sr-only">
          Materia
        </label>
        <select id="mat" name="mat" value={mat} onChange={(e) => setMat(e.target.value)} disabled={!car} className="campo disabled:opacity-60">
          <option value="">{car ? "Todas las materias" : "Elige carrera"}</option>
          {materias.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
