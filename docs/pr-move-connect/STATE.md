# Estado verificado · 4 dic 2026

## Alpha 3.2: piloto privado en preparación · 4 dic 2026
- `pr-move/dev` comprobada en `cc822e80` (código Alpha 3.2 `b88e48a`). [Primera salida, FOUNDER y APK propia](ALPHA-32-PILOT.md). Cuenta confirmada auditada en privado; no se concedieron permisos. Sin salida de nube observada en el primer chequeo, no prueba ausencia local. No se distribuyó APK.
- [Vinculación web y SCHOOL](SCHOOL-WEB-PILOT.md): no se verificó despliegue propio de login HTTPS PR MOVE; requiere dos pruebas de sesión y resolver discrepancia Tesorería del día 11/12. El piloto puede importarse sin motor móvil una vez listo, no está instalado.
- [Adaptador de Training](ALPHA-32-TRAINING.md): funciona en sombra con el código existente y título original de nube. No otorga crédito. Ingesta en SQLite con revisión y borrado terminal; identidad y SCHOOL sintéticos, conectores con sistemas reales y validación GPS pendientes. La APK actual sube antes de presentar el título editable; no prometer renombre en nube. Dúo, video, múltiples, Shifter y Tomas no se tratan como un deber individual.
- `node --test shared/pr-move-connect/*.test.mjs`: **46/46** pruebas locales, 20 nuevas (8 ingesta, 10 Training, 2 escenarios conjuntos). Sin uso de datos reales en pruebas, sin tocar producción, Strava, PR GO o `dev`. No se anunciaron funciones de pago ni se publicó.

## Última revisión: Alpha 3.1 · 4 dic 2026
- `pr-move/dev` comprobada en `59f8772c3dd9a5ca537a249fd0184becc9a12acd`, sin escribir allí. En Supabase PR MOVE, `sync_versioning` aparece registrada y `delete-account` v2 activa.
- [Auditoría de sincronización y gates](ALPHA-31-AUDIT.md): versionado sin comparación de revisión, borrado sin marcador cuando falta fila y alcance de aislamiento/exportación requieren corrección o exclusión explícita de la build pública; Samsung físico sigue pendiente.
- [Auth y decisión de identidad](ALPHA-31-IDENTITY.md): PKCE verificado en código. SMTP entregó la confirmación y el ingreso con contraseña funcionó en Android. El APK solicitó la URL de alta con tres barras; actualizar la lista y verificar recuperación con un correo nuevo. No se observó aún la configuración corregida. Connect reutiliza `external_identities`, `source='school'` y sesión propia de PR MOVE. No hay puente emisor ni concesiones.
- [Contrato de actividades](ALPHA-31-ACTIVITIES.md): validador de propuesta Alpha aislado. **26/26** pruebas Node pasaron desde los archivos de la rama; ocho nuevas del formato. Sin sincronización real, validación GPS deportiva ni créditos.
- FREE adultos no espera a Connect o RevenueCat; sí a las validaciones de estabilidad, privacidad, correo y requisitos de tiendas. Los bloques siguientes son históricos, no sustituyen esta revisión.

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

## Segunda misión · 4 dic 2026
| Prioridad | Implementado / verificado | Pendiente / bloqueado |
|---|---|---|
| Correo | [SMTP y plantillas](email/README.md): cuatro HTML en ES/EN/PT, 28 renders válidos con Go usando un enlace artificial. Resend ya había verificado el dominio. | El conector no configura Auth SMTP y el panel requirió iniciar sesión. No se generó clave, se guardó configuración ni se envió correo. Falta credencial de envío restringida al dominio, guardar SMTP solo en PR MOVE, aplicar tres plantillas de Auth y validar dos buzones QA y callbacks. Bienvenida posconfirmación aparte; no bloquea FREE. |
| Connect | SQLite local, por defecto inhábil en producción; nueve pruebas nuevas en `durable-fixture.test.mjs` (reapertura en disco, sesión y vinculación sintéticas, SCHOOL/TTL, revocación, aislamiento, actividades, revisiones, idempotencia y posibles duplicados). 18/18 en total al reevaluar dos suites desde GitHub. Implementación `4eb9cd1b`; prueba `60f8711c`. | No hay API, OAuth real, réplica Supabase, política real de SCHOOL ni integración Strava. [Prueba futura de inicio directo](OIDC-NEXT.md) con dos emisores sintéticos, sin coincidencia de email ni reutilización de tokens. |
| Tiendas | [Preflight Android/iOS](STORE-PREFLIGHT.md) (`225c7a61`), fichas provisionales ES/EN/PT-BR y camino crítico sin fechas artificiales. | Confirmar cuentas, tipo/antigüedad Play (12/14 solo cuando aplique), identificadores y titular de firma. Validar builds, GPS/recuperación física y aislamiento; completar privacidad, borrado, ficha con evidencia y revisión. No subida ni publicación. |
| Suscripciones | [RevenueCat Sandbox](REVENUECAT-SANDBOX.md) (`9faa017e`): tabla de productos mensual/anual, Test Store, entitlements separados y criterios de validación. | No se creó proyecto/entorno remoto ni se activaron compras. Falta acceso de titular, Test Store y pruebas de dispositivos; precios propuestos US$2.99/US$24.99, no cargos. No bloquea FREE. |
| Newly | Comparación GitHub desde `09a1ab2`: ninguna diferencia al revisar. | Evidencia Android de GPS y recuperación, seguridad A/B, PKCE y recepción de Auth. No se editó `dev`. |

**Camino crítico:** SMTP + callbacks verificados, build estable con protección de datos, identidades de firma definitivas y entregables de tiendas. Con eso se puede iniciar el proceso de una FREE adulta sin esperar Connect/RevenueCat, cuando el fundador autorice la subida. Sin cambios en PR GO, `main`, Strava, DNS ni facturación.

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
