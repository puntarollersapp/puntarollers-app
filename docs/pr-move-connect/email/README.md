# PR MOVE: correo transaccional
Estado 04/12/2026: **4 plantillas preparadas, 28 renders locales correctos con Go; SMTP y recepción real pendientes**. Solo proyecto PR MOVE `dbapjwqskvkumrzsfvai`. No cambiar PR NEXT, el correo de Punta Rollers ni DNS. Resend verificó `puntarollers.com` y tiene envío habilitado, con tracking de aperturas y clics desactivado al auditar. Eso no prueba la entrega ni habilita un buzón de respuesta: no prometer que las respuestas a este remitente serán leídas.

## Configuración exacta
1. [Resend → API Keys](https://resend.com/api-keys) → **Create API Key**. Nombre: `PR MOVE Auth SMTP`. Permiso: **Sending access**. Dominio: `puntarollers.com`. Este permiso está limitado al dominio, no a un remitente individual. Copiar el token solo al campo SMTP Password del proyecto PR MOVE; no mandarlo por chat ni capturarlo en pantalla. No usar ni rotar una clave de Punta Rollers. Si ya existe una clave dedicada, no crear otra sin verificar su uso.
2. [PR MOVE → SMTP](https://supabase.com/dashboard/project/dbapjwqskvkumrzsfvai/auth/smtp) → Authentication → Emails → SMTP Settings → **Enable Custom SMTP**. Guardar únicamente después de confirmar el proyecto y registrar si ya había una configuración anterior; no sobrescribir una configuración desconocida. Datos:

| Campo | Valor |
|---|---|
| Sender name | `PR MOVE` |
| Sender email | `prmove@puntarollers.com` |
| Host | `smtp.resend.com` |
| Port | `587` (STARTTLS) |
| Username | `resend` |
| Password | La clave dedicada de Resend |
| Minimum interval | `60` segundos si el panel lo admite y no hay una regla más restrictiva |

3. Authentication → Emails → Templates: instalar HTML de confirmación, recuperación y cambio de email; usar sus asuntos de abajo. Guardar una copia de las tres plantillas anteriores. Mantener confirmación de email y cambio seguro de correo salvo decisión coordinada; con cambio seguro probar ambas bandejas. No tocar Site URL ni agregar comodines. `ConfirmationURL` conserva el comportamiento real de Auth hasta que se valide el callback definitivo.
4. Authentication → Rate Limits: leer el límite de envío después de guardar (no subir por encima del margen seguro de Resend; revisar que no se comparta capacidad crítica con otros correos). Confirmar `Confirm email`, redirect permitidos y comportamiento real de las builds. Guardar evidencias sin enlaces, tokens ni correos completos.
5. Rollback: restaurar plantillas y los valores previos comprobados, solo en PR MOVE; si se revierte al SMTP integrado, vuelve la limitación de destinatarios. Revocar la clave dedicada solo después de verificar que ya no se usa. No rotar otra clave.

## Plantillas ES / EN / PT
El cuerpo usa `auth.users.user_metadata.locale` únicamente para idioma, nunca para autorización. Normalizar a `es`, `en` o `pt` en la app; se aceptan las variantes comunes y el fallback es inglés. Newly tiene que confirmar que guarda esa metadata durante signup y al cambiar idioma; si no, esta entrega no garantiza selección de idioma en una build. Los asuntos son trilingües estáticos para no depender de renderizado en asuntos. Usar una sola acción por email. No incluir nombre, email nuevo/viejo ni datos de perfil editables en el contenido.

- [`confirmation.html`](confirmation.html): `PR MOVE | Confirma tu cuenta · Confirm your account · Confirme sua conta`
- [`recovery.html`](recovery.html): `PR MOVE | Restablece tu contraseña · Reset your password · Redefina sua senha`
- [`email_change.html`](email_change.html): `PR MOVE | Confirma el cambio de correo · Confirm email change · Confirme a troca de e-mail`
- [`welcome.html`](welcome.html): `PR MOVE | Ya podés salir a rodar · Ready to roll · Bora patinar`

**Bienvenida:** no es una plantilla nativa disparada por SMTP/Auth tras confirmar. El borrador es opcional para FREE; preparar un envío exclusivamente de servidor después de confirmación verificada, con outbox y unicidad por UUID/plantilla. No ejecutar desde cada sesión ni signup sin verificar. Usar credencial dedicada de envío si se activa separado de Auth. No configurar webhooks ni despachar ahora.

## Pruebas controladas: aprobación y evidencia
Ejecutar `go run verify.go` en este directorio: 4 plantillas × 7 casos de locale; verifica idioma y enlace sintético. No arranca Supabase Auth ni envía correo.
- Antes de recepción real, confirmar dos buzones QA controlados por el titular y revisar el texto de prueba; no usar alumnos ni inferir destinatarios. Verificar entrega efectiva en inbox/no spam, encabezados SPF/DKIM/DMARC sin copiar valores sensibles, y correspondencia de hora/ID redactado entre auth, Resend y buzón. `Delivered` del proveedor por sí solo no prueba presencia en inbox.
- Registro: usuario externo a la organización; mensaje en ES y confirmación una vez. Reabrir enlace usado y probar expiración con datos sintéticos; no debe habilitar otra sesión.
- Recuperación: EN o PT; Android/iOS verificar el retorno al flujo de cambio y que se puede entrar con la contraseña nueva. Probar cancelación y enlace vencido. No tratar recepción como prueba de recuperación.
- Cambio de correo: verificar ambos buzones si está habilitado el cambio seguro; la identidad UUID debe ser la misma y no debe cambiar antes de ambas aprobaciones. No cambiar el correo de cuentas reales.
- Probar idioma ausente y no compatible (fallback EN), cuenta QA sin privilegios y reintento/rate limits. Probar scanner o cliente que preabre links; si consume enlaces, resolver con confirmación intermedia verificada u OTP en una build antes de anunciar disponibilidad.
- Bienvenida: pendiente de implementar y probar solo una vez después del alta; no bloquea el primer lanzamiento gratuito.
- La conexión SMTP, los accesos al panel, recepción y retorno de enlaces no fueron validados por el render local. No publicar ni enviar en masa.

Referencias oficiales: [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [plantillas](https://supabase.com/docs/guides/auth/auth-email-templates), [localización](https://supabase.com/kb/troubleshooting/customizing-emails-by-language-KZ_38Q), [pruebas](https://supabase.com/docs/guides/auth/testing-auth-flows), [Resend SMTP](https://resend.com/docs/send-with-smtp) y [permisos](https://resend.com/changelog/new-api-key-permissions).
