# PR Meet Up 2027 — piloto del director

La edición de creación se monta únicamente con el permiso del propietario verificado. Las salidas reales de esta edición se muestran en RollerFeed habitual exclusivamente cuando la API autenticada autoriza al lector. No hay publicación artificial en las tablas de RollerFeed ni notificación retroactiva.

- `pr_meetup_create_2027`: mismos nueve argumentos del creador anterior, nivel oficial `todos/B1/B2/B3/B4`, audiencia `friends/members`. Respuesta `{id, notified, created}`. Un reintento exacto devuelve el mismo identificador sin duplicar avisos.
- El servidor consulta `pr_training_v2_progression.level_code` y mantiene sesión, acceso, perfil propio, vínculos, bloqueos, cupo y privacidad. Las dos campanas de avisos consultan el mismo registro de notificación.
- La función anterior y la restricción antigua de nivel permanecen vigentes. El nivel nuevo se guarda en una columna nullable; las salidas anteriores no se reclasifican.
- Verificación sintética con PostgreSQL local: los cuatro niveles exactos, todos los niveles, amistades y comunidad, rechazo anónimo/niños vinculados/familiares sin cuenta propia/no clasificados cuando se exige nivel/bloqueos, titular elegible, duplicados, permisos, inscripción y cancelación, lectura en ambos centros. No se crearon salidas ni avisos reales de prueba.
- Migración aplicada y verificada por metadatos el 26/12/2026: `20261226094709_pr_meetup_2027_level_audience_and_notices.sql`. Columna presente, RLS y permisos de tablas privadas intactos, RPC anónimo denegado, control de propietario y filtro de nivel presentes, cero salidas de la nueva edición al verificar.

## Pausar si se detecta un fallo

Revisar y aplicar una migración explícita de pausa que revoque exclusivamente EXECUTE a authenticated de `public.pr_meetup_create_2027(text,text,timestamptz,numeric,text,text,text,text,integer)`. No eliminar salidas ni notificaciones legítimas; mantener los lectores y el control de audiencia. Retirar temporalmente el acceso de creación 2027 de la interfaz. El lanzamiento general del creador requiere revisión del acceso servidor y aprobación del director; no ampliar el acceso mediante un parámetro de URL.
