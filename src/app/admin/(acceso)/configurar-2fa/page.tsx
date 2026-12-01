// Primera vez en el panel: escanear el QR con Microsoft Authenticator y confirmar con un código.
// El secreto se guarda cifrado (AES-256-GCM) y se reutiliza si la página se recarga.
// La estructura es siempre la misma para que, al activar, el formulario conserve los códigos de respaldo en pantalla.
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { equipoActual, secretoParaConfigurar } from "@/lib/equipo/sesion";
import { uriTotp } from "@/lib/equipo/cifrado";
import { FormActivar } from "../formularios";

export default async function ConfigurarAutenticador() {
  const e = await equipoActual();
  if (!e) redirect("/admin/login");
  if (e.totpActivo && e.etapa !== "COMPLETA") redirect("/admin/verificar");
  const activo = e.totpActivo; // recién activado en esta misma pantalla

  let qr = "";
  let clave = "";
  if (!activo) {
    const secreto = await secretoParaConfigurar(e.id);
    qr = await QRCode.toString(uriTotp(secreto, e.correo), { type: "svg", margin: 1, width: 200, color: { dark: "#1B2236", light: "#FFFFFF" } });
    clave = secreto.match(/.{1,4}/g)!.join(" ");
  }

  return (
    <>
      <p className="mb-1 text-xs font-bold tracking-[0.18em] text-bosque-700 uppercase">{activo ? "Listo" : "Configura tu autenticador"}</p>
      <h1 className="font-display text-2xl font-bold">{activo ? "Autenticador activado" : "Protege tu cuenta con tu celular"}</h1>
      {activo ? (
        <div className="mb-4" />
      ) : (
        <ol className="mt-3 mb-5 list-decimal space-y-1 pl-5 text-sm text-tinta/75">
          <li>Instala <strong>Microsoft Authenticator</strong> en tu celular.</li>
          <li>Toca <strong>+ → Otra cuenta</strong> y escanea este código QR <strong>desde tu propia pantalla</strong>.</li>
          <li>Escribe abajo el código de 6 dígitos que aparece.</li>
        </ol>
      )}
      {activo ? null : (
        <div className="mb-4 flex justify-center">
          <div className="rounded-2xl bg-white p-3 ring-1 ring-tinta/10" dangerouslySetInnerHTML={{ __html: qr }} aria-label="Código QR para Microsoft Authenticator" role="img" />
        </div>
      )}
      {activo ? null : (
        <p className="mb-5 text-center text-xs text-tinta/55">
          ¿No puedes escanear? Escribe esta clave en la app:
          <br />
          <code className="mt-1 inline-block rounded bg-bosque-50 px-2 py-1 font-mono text-sm text-tinta" data-prueba="clave-totp">
            {clave}
          </code>
        </p>
      )}
      <FormActivar activo={activo} />
    </>
  );
}
