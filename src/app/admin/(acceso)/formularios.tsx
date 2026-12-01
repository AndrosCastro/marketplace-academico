"use client";
// Formularios de acceso al panel. Los mensajes de error vienen del servidor (acciones/acceso.ts).
import { useActionState } from "react";
import Link from "next/link";
import { iniciarSesionPanel, verificarCodigo, activarAutenticador, cambiarContraseniaInicial } from "../acciones/acceso";
import { Campo, BotonEnviar } from "@/components/Campo";
import { Aviso } from "@/components/ui";

export function FormLoginPanel() {
  const [st, accion] = useActionState(iniciarSesionPanel, undefined);
  return (
    <form action={accion} className="space-y-4" noValidate>
      {st?.error && <Aviso tipo="error">{st.error}</Aviso>}
      <Campo nombre="correo" etiqueta="Correo del equipo" tipo="email" autoComplete="username" required valor={st?.valores?.correo} />
      <Campo nombre="contrasenia" etiqueta="Contraseña" tipo="password" autoComplete="current-password" required />
      <BotonEnviar clase="btn-primario w-full" pendiente="Verificando…">
        Continuar
      </BotonEnviar>
    </form>
  );
}

export function FormCodigo() {
  const [st, accion] = useActionState(verificarCodigo, undefined);
  return (
    <form action={accion} className="space-y-4" noValidate>
      {st?.error && <Aviso tipo="error">{st.error}</Aviso>}
      <Campo
        nombre="codigo"
        etiqueta="Código de 6 dígitos"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={9}
        required
        ayuda="¿Sin el celular? Escribe uno de tus códigos de respaldo (formato abcd-efgh)."
      />
      <BotonEnviar clase="btn-primario w-full" pendiente="Comprobando…">
        Entrar al panel
      </BotonEnviar>
    </form>
  );
}

export function FormActivar({ activo = false }: { activo?: boolean }) {
  const [st, accion] = useActionState(activarAutenticador, undefined);
  if (activo && !st?.codigos) {
    // Recargó la página después de activar: los códigos ya no se muestran (solo se ven una vez).
    return (
      <Link href="/admin" className="btn-primario w-full">
        Ir al panel
      </Link>
    );
  }
  if (st?.codigos) {
    return (
      <div className="space-y-4">
        <Aviso>Microsoft Authenticator quedó activado.</Aviso>
        <p className="text-sm text-tinta/75">
          Guarda estos <strong>códigos de respaldo</strong> en un lugar seguro. Cada uno sirve una sola vez si pierdes el celular. <strong>No se volverán a mostrar.</strong>
        </p>
        <ul className="grid grid-cols-2 gap-2 rounded-xl bg-bosque-50 p-4 font-mono text-sm" data-prueba="codigos-respaldo">
          {st.codigos.map((c) => (
            <li key={c} className="rounded-lg bg-superficie px-3 py-2 text-center ring-1 ring-tinta/10">
              {c}
            </li>
          ))}
        </ul>
        <Link href="/admin" className="btn-primario w-full">
          Ya los guardé, ir al panel
        </Link>
      </div>
    );
  }
  return (
    <form action={accion} className="space-y-4" noValidate>
      {st?.error && <Aviso tipo="error">{st.error}</Aviso>}
      <Campo nombre="codigo" etiqueta="Código que muestra la app" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
      <BotonEnviar clase="btn-primario w-full" pendiente="Activando…">
        Activar autenticador
      </BotonEnviar>
    </form>
  );
}

export function FormContraseniaInicial() {
  const [st, accion] = useActionState(cambiarContraseniaInicial, undefined);
  const e = st?.campos ?? {};
  return (
    <form action={accion} className="space-y-4" noValidate>
      <Campo nombre="nueva" etiqueta="Nueva contraseña" tipo="password" autoComplete="new-password" required error={e.nueva} ayuda="Mínimo 8 caracteres, con letras y números." />
      <Campo nombre="confirmacion" etiqueta="Confirmar contraseña" tipo="password" autoComplete="new-password" required error={e.confirmacion} />
      <BotonEnviar clase="btn-primario w-full" pendiente="Guardando…">
        Guardar y continuar
      </BotonEnviar>
    </form>
  );
}
