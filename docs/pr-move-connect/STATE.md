# Estado verificado · 4 dic 2026

| Sistema | Estado observado |
|---|---|
| Punta Rollers web | GitHub main auditado en 02a92807a9675ae7fd159bcd2d38ad01668c578f. Vercel puntarollers-app accesible. Rama separada feature/pr-move-connect creada sin fusión, sin despliegue productivo. |
| Supabase producción | 195 tablas públicas con RLS habilitada. La bandera no certifica la política de cada tabla. Revisión por metadatos, definiciones y código, sin descargar registros de alumnos. |
| PR NEXT Beta | 112 tablas públicas con RLS; no es entorno vacío. No reutilizado. |
| Punta Rollers Staging | 40 tablas públicas con RLS y esquema PR GO confirmado; no reutilizado. |
| PR MOVE | dev 09a1ab2b2a5041601d3e5c382f4ab2f1245a7508; 7 tablas públicas con RLS y delete-account v1 activa. No modificado. |
| PR GO | feat/prgo-2027-block1 en 8dc389997f9a8de633068ff5e9f7b7a5c4a87674. Confirmadas las cinco rutas de identidad indicadas. Solo referencia. |
| Resend | Dominio puntarollers.com verificado, envío habilitado, tracking deshabilitado. SMTP activo por proyecto/remitente y recepción efectiva no verificados. |
| Externos | RevenueCat, cuentas de Google/Apple, OAuth productivo y configuración Auth/retornos pendientes de verificar en sus consolas. Sin cambios, cargos ni publicación. |

## Código y dependencias
PR MOVE: leídos docs/punta-rollers-integration.md, docs/entitlements-and-revenuecat.md, src/features/account/sync/cloud-sync.ts, src/features/move/engine/recorder.ts, app.json, src/lib/supabase.ts, memoria alpha3 y AGENTS.md. Connect y RevenueCat no implementados. P0: GPS físico, propiedad de sesión GPS, cambios de cuenta, escrituras/borrados de clientes desactualizados, recuperación y email. Véanse cloud-sync.ts:104–210, live-store.ts, track-db.ts, src/app/auth/callback.tsx y src/lib/supabase.ts. Alcance restante: paginación/archivo, peso/consentimiento, diagnósticos y borrado de imágenes, finalidad de analítica; no se observó tráfico de SDKs.

Punta Rollers: src/lib/auth.jsx liga UUID Auth → profiles.auth_user_id; índice único parcial en producción. AppLayout.jsx reúne estado, Tesorería y pr_personal_my_membership, pero no es autoridad SCHOOL. Contrastar reglas de pr_aplicar_bloqueos_mensuales, pr_actualizar_estado_mensualidades, cuponeras y acceso de personal; no compartir datos financieros.

| Flujo Strava auditado | Dependencia real |
|---|---|
| Autorización e ingesta | strava-auth v29, strava-reconcile v14 y pr_run_strava_background_sync; pr_strava_connections y pr_activities, ID Strava único. |
| Consumos de validación | Training v2 y PR Duo con triggers que filtran explícitamente Strava/InlineSkate; Shifter/reconciliación y publicaciones enlazadas; pr-toma-strava v11 alimenta PR Performance. |
| Lectura y reconocimiento | Vistas pr_inline_skate_activities y pr_inline_skate_public_activities solo Strava; ranking pr_get_inline_ranking (PR GO se combina aparte en cliente); RollerFeed, PR Unlock, Home, Awards, Wrapped, Collectibles, Patch y Ecosistema. Revisar reglas módulo a módulo, no ampliar las vistas globalmente. |

## Siguiente entrega a Newly
Mandar solo después de revisión del fundador: «Concentrá dev en FREE adultos, sin esperar Connect ni RevenueCat. Priorizá una build Samsung identificable y evidencia de GPS con pantalla bloqueada, fin offline, cierre/reinicio, recuperación y sincronización una sola vez, sin borrar almacenamiento; probá A/B en un equipo. Hacé explícito el dueño de cada sesión: no autoasignes registros huérfanos, no apliques respuestas de la cuenta anterior y no conviertas la falta local en borrado remoto. Pasá auth a PKCE con retorno controlado y probá alta/recuperación. No cambies package, esquema, DNS ni actives cobros sin coordinarlos. Connect usará una autorización separada y se diseña en otra rama. Devolvé commit, build, resultados físicos y riesgos aún abiertos».
