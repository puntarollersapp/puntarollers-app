# Punta Rollers — reglas de implementación

## RollerFeed (/app/actividad)

- RollerFeed es el feed compartido de la escuela. "Público" aquí significa visible para todos los integrantes autenticados habilitados que pueden ver la publicación o evento; no significa abrir datos de alumnos a Internet sin iniciar sesión.
- Las interacciones visibles (reacciones, comentarios y asistencia a eventos) muestran nombre y foto del perfil compartido `profiles_feed`. Usar iniciales si la foto no existe o no carga. No confundir la identidad compartida de RollerFeed con la ficha privada ni el círculo de amigos de Comunidad.
- Las tarjetas de eventos acumulan un avatar por confirmación, se actualizan al confirmar/cancelar y no deben esconder fotos del perfil compartido por ausencia de una preferencia específica del evento.
- En nuevas confirmaciones, comunicar de forma breve que el nombre/foto compartidos serán visibles en el evento. No cambiar retroactivamente elecciones explícitas de ocultación; conservar las protecciones de menores y los límites de acceso de la publicación.
- Los comentarios muestran avatar y nombre; las reacciones muestran avatares y permiten consultar nombres. No aplicar filtros de descubrimiento/amistad de Comunidad a las identidades ya visibles en RollerFeed.
- No exponer datos privados (correo, teléfono, fecha de nacimiento completa, direcciones, etc.) ni ampliar permisos de tablas completas para implementar avatares.
- Antes de publicar una actualización, ejecutar `npm run check:rollerfeed` y probar desde una cuenta de alumno y una de administración: confirmar/cancelar, comentar, reaccionar, foto existente, iniciales sin foto, y acceso restringido.
- Mantener esta regla también en nuevos eventos, anuncios y componentes de RollerFeed. Si hay que cambiar el contrato de visibilidad, documentar y revisar explícitamente el cambio antes de desplegarlo.

## Ficha PR obligatoria

- Las cuentas de alumnos que ingresan a las rutas privadas deben completar nombre, apellido, correo de contacto válido, teléfono, fecha de nacimiento y foto de perfil. Validar mediante pr_own_profile_completion, precargar los datos existentes y permitir corregirlos desde el perfil.
- Excluir PR Kids vinculados y cuentas familiares del formulario de adultos. Conservar el acceso administrativo. No exigir redes sociales ni texto de biografía. No confundir la actualización de datos con consentimiento de marketing.
- PR Analytics registra las visitas nuevas automáticamente para adultos elegibles tras el aviso informativo; respetar la exclusión explícita y no registrar menores o edades desconocidas hasta verificar fecha de nacimiento. No reconstruir identidades de visitas anónimas.
