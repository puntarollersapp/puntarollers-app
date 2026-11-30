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
- Quinto despliegue confirmado READY production: 0da7f0eee8a559e9794e4d2d00016aca03fd73ba, dpl_BhJpPzrcjWg7sGgAL5iDGdECgKF2. RollerFeed cerrado a pedido del propietario; comprobación efectiva de notificaciones tras apertura pendiente.

## Bloque 2 — PR Tareas: planes de diciembre preparados
- Fecha: 30/11/2026. Producción Supabase. Padrón real: 41 B1, 39 B3, 0 sin nivel. 80 planes guardados, 480 deberes (246 B1 y 234 B3). Catálogo, niveles y noviembre no modificados.
- Selección B1 individual sin Strava; B3 mediante pr_duo_internal.december_plan, con 21 alumnos elegibles para B2-19, B3-33 y B3-36; 18 con alternativas individuales. 8 B3 sin Strava conectado igualmente cuentan con plan. 42 deberes dúo y 21 en trío (asignaciones individuales de desafíos, no grupos formados).
- Operación transaccional e idempotente mediante conexión administrativa PostgreSQL auténtica del proyecto, sin suplantar auth.uid ni invocar RPC de escritura protegida. rules_snapshot registra origen batch_admin, assigned_via=supabase_management, database_role=postgres, assigned_by=null. Una primera ejecución falló por alias PL/pgSQL y fue revertida; se corrigió y ejecutó correctamente.
- Auditoría posterior: cero planes incompletos, cero familias repetidas dentro del plan, cero repeticiones históricas/exclusiones detectadas, cero deberes de diciembre entregados. Noviembre conserva 78 planes/546 deberes, octubre 1/6. Ciclo diciembre is_visible=false y assignments_enabled=false.
- Cron pr-tareas-december-2026-launch-once, jobid 24, activo, * * * * *, guardia fecha >= 01/12/2026 00:00 UY y < 01/01/2027. Comprueba 80 planes como mínimo y seis deberes por plan; habilita ambos indicadores del ciclo y se desprograma. Primera ejecución previa a la apertura succeeded, sin publicar. Pendiente comprobar ejecución efectiva a medianoche.
- Frontend actual inspeccionado: aviso contextual de Strava, previsualización privada y protección de entregas en preview, extras noviembre pendientes; RPC estudiante devuelve video demostrativo solo con demo_ready. No se realizaron pruebas con sesiones autenticadas ni entregas ficticias.
- Auditoría de conexiones (30/11): panel alumno y staff, gráficas, RPC invitación/respuesta, códigos y aprobación automática Strava y revisión de equipos conectados. 19 alumnos actualmente aptos para dúo con 18 opciones cada uno; 21 aptos para trío con 20 opciones cada uno. No formar parejas por anticipado; 2 de los 21 requieren vincular Strava para ejecutar el dúo. No se cambian planes.
- Propietario descartó notificación de renovación mensual. Mantener activación automática y notificaciones de invitación, respuesta, aprobación y devolución.
- Migración de producción training_notice_dedup_and_shared_task_routing: eliminó duplicación por dos triggers de aprobación, conservó aviso con referencia al email y estado de lectura. 22 grupos históricos de duplicados reducidos a 0, sin modificar evidencias ni correo. Clasificación de avisos dúo/trío en RollerFeed; amistad sigue separada. Frontend enlaza a /app/tareas y secciones de dúo/trío. Email de revisión ya apuntaba a /app/tareas. Pendiente verificación de despliegue y prueba real tras apertura.
- Próximo bloque: Amigo Invisible. No modificar noviembre ni reejecutar asignación sin necesidad.

## Próximas acciones
2. Secret Santa adultos: apertura 01/12, sorteo 08/12, entrega 16/12 19:30; mínimo sugerido $500 UYU. Auditoría 30/11: fecha y presupuesto verificados; 0 cartas y asignaciones, evento no sorteado. Tablas privadas con RLS y sin SELECT directo para anon/authenticated. Sorteo usa permutación aleatoria circular, restricciones de un receptor y un emisor por participante, sin autoasignación; mínimo dos participantes. Cron 17 activo. Se agregó campo género opcional a la carta (migración secret_santa_optional_private_gender), visible solo a quien recibe asignación para regalarle; conserva compatibilidad RPC anterior. Lugar actual Punta del Este · Clase especial #AmigoInvisible, punto exacto pendiente de confirmación del propietario. Pendiente verificación del despliegue y pruebas autenticadas reales tras apertura.
3. Wrapped: conservar estética, sin asistencias, cron pr-wrapped-2026-launch-once; verificar audio y experiencia móvil.
4. Awards: fechas discrepantes; no modificar hasta autorización específica. Revisar empates, consentimiento, categorías y cron pr-awards-2026-transition.
5. Unlock: cierre noviembre 01/12 00:10; verificar inicio de diciembre y premios sin otorgar pruebas.
6. Collectibles: 50 posiciones; revisar disponibilidad gráfica frente a otorgamiento con catálogo actual, sin cambiar rarezas ni recompensas.
7. Tesorería: vencimiento 10, recordatorio 11, bloqueo 12. No alterar mensualidades, permisos ni repetir eliminaciones autorizadas ya ejecutadas.
8. Navegación navideña temporal hasta 01/01/2027; Smart Pass reservado y NFC no habilitado; PR GO separado; Summer 2026/27 ya rediseñado.
9. Auditoría final, sin datos ficticios ni cambios fuera del alcance.

Cada bloque requiere verificación GitHub main, Vercel READY/production, datos y permisos cuando corresponda. No guardar secretos.

### Secret Santa — participación definitiva (30/11/2026)
- Por decisión del propietario, enviar la carta confirma participación irrevocable: sin edición ni baja posterior por participante. Antes del envío, se puede corregir el borrador; se exige confirmación explícita en el paso final. Quien aún no participó puede cambiar su negativa hasta el cierre.
- Supabase producción: migración `secret_santa_final_participation_lock`. El dispatcher serializa la escritura mediante el bloqueo existente del evento y rechaza cualquier nuevo guardado de un participante ya confirmado, incluso por las RPC antiguas. Sin cambios de fechas, presupuesto, género ni sorteo.
- Commit: Lock confirmed Secret Santa letters and participation. Pendiente comprobación de despliegue y primeras inscripciones reales. No se crearon cartas de prueba.
