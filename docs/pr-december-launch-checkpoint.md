# Lanzamiento diciembre 2026 — checkpoint operativo

Fecha de trabajo: 30/11/2026, America/Montevideo. Producción: puntarollers.com, rama main.
Apertura pública: 01/12/2026 00:00 UY (03:00 UTC). No adelantar.

## Bloque 1 — RollerFeed
- Base confirmada: fc27b23b94f16ca1fd1a9996f04db1aa8413febd, Vercel dpl_CGLuTCD59eJRBKC3b1ZBu2Q2aCyU READY production.
- Verificación SQL de solo lectura: cron pr-rollerfeed-december-results-2026 activo, ID b8ac2026-1201-4a11-9c01-5f6d073bd301 aún no publicado, apertura 03:00 UTC. No se modificó Supabase.
- Commit de esta edición: "Redesign December results editorial and protect preview visibility" (consultar historial Git para SHA).
- Editorial compartida entre vista previa y post real; tipografía Archivo Narrow existente, tres resultados, dorado/carbón, layout responsive. Conserva ID, controles sociales, animaciones y cron.
- Vista anticipada exige admin y preview devueltos por pr_social_status(); reacciones de prueba permanecen locales. Acceso flotante del álbum fijo durante todo el scroll, incluido el comunicado; se retiró la excepción de visibilidad por intersección a pedido del propietario. Se conservan las excepciones preexistentes para edición, modales y rutas especiales.
- Distribución existente de RollerFeed, clima, Hamburguesada, Conversómetro, PR Daily, contenido histórico y actividad automática: no alterados.
- Primer rediseño confirmado READY production: b239829a4620e362f6bcb2a8e683781cf212036b, dpl_CmSd8qxYJadSs2eaZctddDnYE573. Cron activo y comunicado no publicado tras el despliegue.
- Segunda corrección visual (30/11): nuevo botón global Publicar en PR, conserva editor y permisos; banner Hamburguesada PR centrado y animado, Parque Indígena confirmado por propietario, día y horario a confirmar. No cambia fecha de apertura ni lógica de publicación. Commit: Modernize PR composer launcher and summer meetup invitation.
- Segundo despliegue confirmado READY production: 4599fd7c56daf10a2ec3495e5882f8cdbfe967d2, dpl_934Jn4kcrFYNApq6FrqQdZKPfgmW. Propietario aprobó el rediseño y solicitó mantener Collectibles fijo durante el scroll.
- Tercera corrección: se eliminó IntersectionObserver/MutationObserver del acceso flotante para restaurar la posición fija y animación original en RollerFeed. Commit: Keep Collectibles shortcut fixed throughout RollerFeed scrolling.
- Tercer despliegue confirmado READY production: 701d3a782d410d3247c533b0702e297f70d10f0a, dpl_8qsNwdgfYVkjBJxF1dU1XN6JdjHu.
- Cuarta corrección visual solicitada: cabecera RollerFeed primera, perfiles en línea debajo, botón Publicar en PR compacto a la derecha del bloque En línea; se conserva editor global único, permisos y vista privada. Otras rutas conservan su botón original. Commit: Prioritize RollerFeed masthead and compact its composer launcher.
- Cuarto despliegue confirmado READY production: 1c630d7fe05b73c7aeeaceb38d2562d0b5ab6750, dpl_HrNhtJwGiwzHxSupFbSv87FvLYfM.
- Quinta corrección pedida: botón compacto dentro de la cabecera, centrado entre descripción y estadísticas, paleta carbón/fucsia de RollerFeed; panel En línea restaurado a su diseño original debajo de cabecera. Se mantiene editor global único y controles de acceso. Commit: Integrate create action into RollerFeed hero.
- Auditoría de notificaciones de solo lectura: RPC pr_rollerfeed_notifications y pr_rollerfeed_mark_read disponibles para authenticated y no anon; filtrado por destinatario, avisos generales y visibilidad; realtime community_notifications habilitado; trigger trg_new_post activo en community_posts, notificaciones oficiales con comprobación de duplicados; cron de comunicado activo y publicación aún inexistente. Código de campana, contador, lectura, refresh y destino de post inspeccionado. No se generaron avisos ficticios ni se alteró Supabase.
- Pendiente: verificar quinto despliegue y comprobación visual autenticada; comprobar entrega real tras lanzamiento. Próximo bloque PR Tareas.

## Próxima acción (solo después de aprobación del propietario)
1. PR Tareas: volver a auditar padrón y elegibilidad; preparar seis deberes por alumno sin duplicar ni tocar noviembre, B1 individuales sin Strava, B3 adaptativos. Última auditoría informada: 41 B1, 39 B3, 0 planes diciembre; verificar cifras actuales. Ciclo privado y automatización de apertura pendientes de verificar/crear.
2. Secret Santa adultos: apertura 01/12, sorteo 08/12, entrega 16/12 19:30; mínimo sugerido $500 UYU. Género, lugar, privacidad y asignación sin autoasignaciones pendientes.
3. Wrapped: conservar estética, sin asistencias, cron pr-wrapped-2026-launch-once; verificar audio y experiencia móvil.
4. Awards: fechas discrepantes; no modificar hasta autorización específica. Revisar empates, consentimiento, categorías y cron pr-awards-2026-transition.
5. Unlock: cierre noviembre 01/12 00:10; verificar inicio de diciembre y premios sin otorgar pruebas.
6. Collectibles: 50 posiciones; revisar disponibilidad gráfica frente a otorgamiento con catálogo actual, sin cambiar rarezas ni recompensas.
7. Tesorería: vencimiento 10, recordatorio 11, bloqueo 12. No alterar mensualidades, permisos ni repetir eliminaciones autorizadas ya ejecutadas.
8. Navegación navideña temporal hasta 01/01/2027; Smart Pass reservado y NFC no habilitado; PR GO separado; Summer 2026/27 ya rediseñado.
9. Auditoría final, sin datos ficticios ni cambios fuera del alcance.

Cada bloque requiere verificación GitHub main, Vercel READY/production, datos y permisos cuando corresponda. No guardar secretos.
