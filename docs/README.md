# Documentación técnica de studia

Todo lo que hay aquí sale del **sistema real**: los diagramas reflejan `prisma/schema.prisma` y el código de `src/`, y las pruebas se pueden ejecutar. Así, lo que dice el documento es lo que se ve funcionando.

## Diagramas (`diagramas/`)

Cada diagrama está en texto (`.mmd`, mermaid) y en imagen (`.png`). Para regenerar las imágenes: `npm run diagramas`.

| Diagrama | Qué muestra | Entrega |
|---|---|---|
| `dfd-nivel-0` | Contexto: studia al centro y las entidades externas | Avance II |
| `dfd-nivel-1` | Procesos P1–P7 y almacenes D1–D7 | Avance II |
| `er` | Modelo entidad-relación con llaves y reglas | Entrega final (base de datos conceptual) |
| `casos-de-uso` | Actores y casos de uso (CU-01 a CU-12 + panel) | Avance II |
| `estados-solicitud` | Máquina de estados de la solicitud (RF-11, RN-05) | Avance II / defensa |
| `flujo-peticion` | Cómo una acción del panel pasa por permiso → validación → base → bitácora | Defensa técnica |

## Validación en tres capas (Entrega final)

| Regla | Navegador | Servidor (zod) | Base de datos |
|---|---|---|---|
| Título de 5 a 100 caracteres | `required`, `maxLength` | `servicioSchema.titulo` | `VARCHAR(100)` |
| Precio no negativo | `type=number min=0` | `.min(0)` | `CHECK (precio >= 0)` |
| Calificación de 1 a 5 | 5 estrellas | `.min(1).max(5)` | `CHECK (calificacion BETWEEN 1 AND 5)` |
| Una reseña por solicitud | se oculta el formulario | se revisa el estado | `UNIQUE (id_solicitud)` |
| No solicitar un servicio propio | no aparece el botón | se revisa en la acción | trigger `trg_solicitud_no_propia` |
| No guardar como favorito un servicio propio | no aparece el botón | se revisa en la acción | trigger `trg_favorito_no_propio` |
| Rechazar exige motivo | campo obligatorio | `motivo.min(5)` | `CHECK (estado <> 'RECHAZADO' OR motivo_rechazo …)` |
| Correo en minúsculas y válido | `type=email` | `.toLowerCase().email()` | `CHECK (correo = lower(correo))` |
| Integridad académica (RN-11) | aviso en el formulario | filtro de frases prohibidas | moderación previa + reportes |
| Archivo del chat ≤ 4 MB y tipo real | aviso antes de enviar | firma del archivo (magic bytes) | `CHECK (archivo_tamano <= 4194304)` |
| Bitácora inmutable | — | solo se agregan filas | trigger `trg_bitacora_inmutable` |

## Seguridad: amenaza → defensa

| Amenaza | Defensa en studia |
|---|---|
| Adivinar contraseñas | bcrypt (costo 12) + 5 intentos fallidos por correo bloquean 15 min |
| Robar la contraseña del panel | además se pide el código de **Microsoft Authenticator** (TOTP) |
| Reusar un código del autenticador | se guarda el último paso usado; el mismo código no sirve dos veces |
| Perder el celular | 8 códigos de respaldo de un solo uso (solo se guarda su sha256) |
| Robar la cookie | `HttpOnly`, `Secure`, `SameSite=Lax`; en la base solo el hash del token |
| Robar la base de datos | secreto del autenticador cifrado con AES-256-GCM; tokens y códigos en sha256 |
| Entrar al panel con una cuenta de estudiante | cuentas y sesiones del equipo separadas (otra tabla, otra cookie) |
| Saltarse permisos | `requerirEquipo(permiso)` en cada página y `equipoPara(permiso)` en cada acción; prueba de la tabla completa |
| Inyección SQL | consultas parametrizadas (Prisma) |
| XSS y clickjacking | React escapa el contenido, CSP con nonce, `frame-ancestors 'none'` |
| Abuso interno | bitácora con antes → después que nadie puede editar; solo la ve el dueño |

## Pruebas

| Tipo | Herramienta | Cantidad | Comando |
|---|---|---|---|
| Unitarias (reglas de negocio y seguridad) | Vitest | 41 | `npm test` |
| Extremo a extremo (CP-01 a CP-34 + panel PA-01 a PA-14) | Playwright con Edge y Chrome | 47 | `npm run test:e2e` |
| Revisión automática en cada cambio | GitHub Actions (`.github/workflows/ci.yml`) | migraciones ×2, tipos, pruebas y build | automática al subir a GitHub |
