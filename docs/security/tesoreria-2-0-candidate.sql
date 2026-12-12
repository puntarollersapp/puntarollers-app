-- CANDIDATE ONLY. Not a migration. Never apply automatically.
-- Requires isolated schema parity, reconciliation, security review and acceptance tests.
-- Does not delete or rewrite historical records. Fails closed on pre-existing duplicates.
BEGIN;
DO $preflight$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.pr_tesoreria_movimientos
    WHERE tipo='ingreso' AND categoria='mensualidad' AND mensualidad_id IS NOT NULL
    GROUP BY mensualidad_id HAVING count(*)>1
  ) THEN
    RAISE EXCEPTION 'Conciliación administrativa pendiente: ingresos múltiples asociados a una mensualidad';
  END IF;
END $preflight$;
CREATE UNIQUE INDEX IF NOT EXISTS pr_tesoreria_one_income_per_due_idx
ON public.pr_tesoreria_movimientos(mensualidad_id)
WHERE tipo='ingreso' AND categoria='mensualidad' AND mensualidad_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.pr_finance_operational_snapshot(p_periodo date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_period date:=date_trunc('month',p_periodo)::date; v_end date:=(date_trunc('month',p_periodo)+interval '1 month')::date;
begin
if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if v_period is null or (not public.soy_admin() and v_period<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if;
return jsonb_build_object(
'dues',(select coalesce(jsonb_agg(jsonb_build_object('id',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.id else null end,'alumno_id',m.alumno_id,'estado',case when m.estado='acuerdo' or (m.estado='pagado' and m.metodo is distinct from 'Transferencia Lucía') then 'cubierta' else m.estado end,'monto',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.monto else null end,'metodo',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.metodo else null end,'vencimiento',m.vencimiento,'fecha_pago',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.fecha_pago else null end)), '[]'::jsonb) from public.pr_mensualidades m where m.periodo=v_period),
'claudio',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Claudio' and v.fecha>=v_period and v.fecha<v_end),
'lucia',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end),
 'total',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end),
 'otros',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end and v.metodo is distinct from 'Transferencia Claudio' and v.metodo is distinct from 'Transferencia Lucía'),
 'own_payments',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'alumno_id',v.alumno_id,'monto',v.monto,'fecha',v.fecha,'metodo',v.metodo,'registrado_por_nombre',v.registrado_por_nombre) order by v.fecha desc),'[]'::jsonb) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end));
end $function$;

CREATE OR REPLACE FUNCTION public.pr_registrar_mensualidad(p_alumno_id text, p_periodo date, p_monto numeric, p_fecha_pago date, p_metodo text, p_observacion text DEFAULT NULL::text, p_registrado_por_id text DEFAULT NULL::text, p_registrado_por_nombre text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
 v_periodo date := date_trunc('month', p_periodo)::date;
 v_due_day int;
 v_next_due date;
 v_mid uuid;
begin
 if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if v_periodo is null or (not public.soy_admin() and v_periodo<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if;
 if not public.soy_admin() and (p_fecha_pago<v_periodo or p_fecha_pago>timezone('America/Montevideo',now())::date) then raise exception 'Fecha no autorizada'; end if;
 select p.id, concat_ws(' ',p.nombre,p.apellido) into p_registrado_por_id,p_registrado_por_nombre from public.profiles p where p.auth_user_id=auth.uid() limit 1;
 if p_registrado_por_id is null then raise exception 'Sin autorización'; end if;
 if p_alumno_id is null or p_periodo is null or p_fecha_pago is null or p_monto is null or p_monto <= 0 or p_monto > 1000000 or p_metodo is null or p_metodo not in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro') then
   raise exception 'Datos de pago inválidos';
 end if;
 if not exists(select 1 from public.profiles p where p.id=p_alumno_id and p.role='alumno' and lower(coalesce(p.estado,'Activo')) in ('activo','vencido','no asistiendo') and not coalesce(p.exento_mensualidad,false) and not coalesce(p.es_solo_personalizadas,false) and not coalesce(p.es_tesoreria,false) and not exists(select 1 from public.pr_tesoreria_exclusiones e where e.profile_id=p.id)) then raise exception 'Ficha no habilitada para cobro'; end if;
 select vencimiento_dia into v_due_day from public.pr_tesoreria_config where id=1;
 if v_due_day is null then raise exception 'Configuración de vencimiento no disponible'; end if;
 v_next_due := ((v_periodo + interval '1 month')::date + (v_due_day - 1));
 insert into public.pr_mensualidades(alumno_id,periodo,monto,vencimiento,estado,fecha_pago,metodo,observacion,registrado_por_id,registrado_por_nombre,updated_at)
 values(p_alumno_id,v_periodo,p_monto,v_periodo+(v_due_day-1),'pagado',p_fecha_pago,p_metodo,p_observacion,p_registrado_por_id,p_registrado_por_nombre,now())
 on conflict(alumno_id,periodo) do update set
 monto=excluded.monto, estado='pagado', fecha_pago=excluded.fecha_pago, metodo=excluded.metodo,
 observacion=excluded.observacion, registrado_por_id=excluded.registrado_por_id,
 registrado_por_nombre=excluded.registrado_por_nombre, updated_at=now()
 WHERE public.pr_mensualidades.estado IN ('pendiente','vencido') AND public.pr_mensualidades.fecha_pago IS NULL AND NOT EXISTS(select 1 from public.pr_tesoreria_movimientos v where v.mensualidad_id=public.pr_mensualidades.id and v.tipo='ingreso')
 returning id into v_mid;
 if v_mid is null then
   raise exception 'Esta mensualidad ya se encuentra cubierta. No se generó ningún cobro adicional.';
 end if;
 insert into public.pr_tesoreria_movimientos(fecha,tipo,categoria,concepto,monto,metodo,alumno_id,mensualidad_id,observacion,registrado_por_id,registrado_por_nombre)
 values(p_fecha_pago,'ingreso','mensualidad','Mensualidad '||to_char(v_periodo,'MM/YYYY'),p_monto,p_metodo,p_alumno_id,v_mid,p_observacion,p_registrado_por_id,p_registrado_por_nombre);
 update public.profiles
 set ultimo_pago=p_fecha_pago, mensualidad_hasta=v_next_due, acceso_habilitado=true, estado='Activo',
 prcard_activa=true, estado_modificado_por=p_registrado_por_nombre, estado_modificado_en=now(), updated_at=now()
 where id=p_alumno_id;
end $function$;

CREATE OR REPLACE FUNCTION public.pr_asegurar_mensualidades(p_periodo date DEFAULT (date_trunc('month'::text, timezone('America/Montevideo'::text, now())))::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare v_periodo date:=date_trunc('month',p_periodo)::date; v_vencimiento_dia int; v_monto numeric(12,2); v_count integer; begin if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if v_periodo is null or (not public.soy_admin() and v_periodo<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if; select vencimiento_dia,monto_default into v_vencimiento_dia,v_monto from public.pr_tesoreria_config where id=1; insert into public.pr_mensualidades(alumno_id,periodo,monto,vencimiento) select p.id,v_periodo,v_monto,(v_periodo+(v_vencimiento_dia-1))::date from public.profiles p where p.role='alumno' and coalesce(p.exento_mensualidad,false)=false and p.id not like 'personal_%' and coalesce(p.es_solo_personalizadas,false)=false and not exists(select 1 from public.pr_tesoreria_exclusiones e where e.profile_id=p.id) and ((lower(coalesce(p.estado,'Activo'))='activo' and coalesce(p.es_tesoreria,false)=false) or exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)) on conflict(alumno_id,periodo) do nothing; get diagnostics v_count=row_count; return v_count; end $function$;

CREATE OR REPLACE FUNCTION public.pr_finance_create_unpaid_student(p_nombre text, p_monto numeric, p_periodo date, p_telefono text DEFAULT NULL::text, p_email text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id text:='tesoreria_'||gen_random_uuid()::text; v_due date; v_period date:=date_trunc('month',p_periodo)::date; v_day int;
begin
if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if v_period is null or (not public.soy_admin() and v_period<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if;
if nullif(btrim(p_nombre),'') is null or p_monto is null or p_monto<=0 or p_monto>1000000 or p_periodo is null then raise exception 'Datos inválidos'; end if;
if exists(select 1 from public.profiles p where lower(btrim(concat_ws(' ',p.nombre,nullif(p.apellido,''))))=lower(btrim(p_nombre)) and lower(coalesce(p.estado,''))<>'inactivo') then raise exception 'Ya existe un alumno con ese nombre; revisá la ficha'; end if;
select vencimiento_dia into strict v_day from public.pr_tesoreria_config where id=1;
v_due:=v_period+(v_day-1);
insert into public.profiles(id,nombre,telefono,email,role,estado,acceso_habilitado,prcard_activa,tracking_activo,participa_como_alumno,auth_migrado,es_tesoreria,particulares_habilitadas,es_alumno_personalizadas,es_solo_personalizadas) values(v_id,btrim(p_nombre),nullif(btrim(p_telefono),''),nullif(btrim(p_email),''),'alumno','Activo',false,false,false,false,false,false,false,false,false);
insert into public.pr_mensualidades(alumno_id,periodo,monto,vencimiento,estado) values(v_id,v_period,p_monto,v_due,case when timezone('America/Montevideo',now())::date>v_due+1 then 'vencido' else 'pendiente' end);
return jsonb_build_object('ok',true,'id',v_id);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_finance_set_unpaid_amount(p_alumno_id text, p_periodo date, p_monto numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if date_trunc('month',p_periodo)::date is null or (not public.soy_admin() and date_trunc('month',p_periodo)::date<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if;
if p_monto is null or p_monto<=0 or p_monto>1000000 or p_periodo is null then raise exception 'Importe o periodo inválido'; end if;
update public.pr_mensualidades m set monto=p_monto,updated_at=now() where m.alumno_id=p_alumno_id and m.periodo=date_trunc('month',p_periodo)::date and m.estado in ('pendiente','vencido') and m.fecha_pago is null and not exists(select 1 from public.pr_tesoreria_movimientos v where v.mensualidad_id=m.id and v.tipo='ingreso') returning m.id into v_id;
if v_id is null then raise exception 'No hay cuota impaga modificable'; end if;
return jsonb_build_object('ok',true,'id',v_id);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_actualizar_estado_mensualidades()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_count integer; v_today date := (now() AT TIME ZONE 'America/Montevideo')::date;
BEGIN
 IF NOT public.puedo_gestionar_pagos() THEN RAISE EXCEPTION 'No tenés autorización para gestionar tesorería'; END IF;
 UPDATE public.pr_mensualidades m SET estado='vencido',updated_at=now()
 FROM public.profiles p
 WHERE p.id=m.alumno_id AND m.estado='pendiente'
 AND lower(coalesce(p.estado,'Activo'))='activo'
 AND coalesce(p.exento_mensualidad,false)=false AND NOT coalesce(p.es_solo_personalizadas,false)
 AND coalesce(m.gracia_hasta,m.vencimiento) + 1 < v_today
 AND (public.soy_admin() OR m.periodo=date_trunc('month',v_today)::date);
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN v_count;
END $function$;

-- Expense writes use one authenticated, idempotent RPC. The existing UUID PK
-- is the request identifier, so retry after a lost response does not add a row.
CREATE OR REPLACE FUNCTION public.pr_finance_register_expense(
 p_request_id uuid,p_fecha date,p_categoria text,p_concepto text,p_monto numeric,
 p_metodo text,p_observacion text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $expense$
DECLARE v_actor text; v_name text; v_existing public.pr_tesoreria_movimientos%rowtype;
 v_today date:=timezone('America/Montevideo',now())::date;
BEGIN
 IF auth.uid() IS NULL OR NOT public.puedo_gestionar_pagos() THEN RAISE EXCEPTION 'Sin autorización'; END IF;
 SELECT p.id,concat_ws(' ',p.nombre,p.apellido) INTO STRICT v_actor,v_name
 FROM public.profiles p WHERE p.auth_user_id=auth.uid();
 IF p_request_id IS NULL OR p_fecha IS NULL OR p_monto IS NULL OR p_monto<=0 OR p_monto>1000000
 OR nullif(btrim(p_concepto),'') IS NULL OR nullif(btrim(p_metodo),'') IS NULL
 OR p_categoria IS NULL OR p_categoria NOT IN ('pista','equipamiento','publicidad','mantenimiento','eventos','materiales','servicios','transporte','honorarios','otro')
 THEN RAISE EXCEPTION 'Datos de gasto inválidos'; END IF;
 IF NOT public.soy_admin() AND (p_fecha<date_trunc('month',v_today)::date OR p_fecha>v_today)
 THEN RAISE EXCEPTION 'Fecha no autorizada'; END IF;
 INSERT INTO public.pr_tesoreria_movimientos(id,fecha,tipo,categoria,concepto,monto,metodo,observacion,registrado_por_id,registrado_por_nombre)
 VALUES(p_request_id,p_fecha,'gasto',p_categoria,btrim(p_concepto),p_monto,btrim(p_metodo),nullif(btrim(p_observacion),''),v_actor,v_name)
 ON CONFLICT(id) DO NOTHING;
 SELECT * INTO STRICT v_existing FROM public.pr_tesoreria_movimientos WHERE id=p_request_id;
 IF v_existing.tipo IS DISTINCT FROM 'gasto' OR v_existing.registrado_por_id IS DISTINCT FROM v_actor
 OR v_existing.fecha IS DISTINCT FROM p_fecha OR v_existing.categoria IS DISTINCT FROM p_categoria
 OR v_existing.concepto IS DISTINCT FROM btrim(p_concepto) OR v_existing.monto IS DISTINCT FROM p_monto
 OR v_existing.metodo IS DISTINCT FROM btrim(p_metodo)
 OR v_existing.observacion IS DISTINCT FROM nullif(btrim(p_observacion),'')
 THEN RAISE EXCEPTION 'Solicitud no válida'; END IF;
 RETURN jsonb_build_object('ok',true,'id',p_request_id);
END $expense$;
REVOKE ALL ON FUNCTION public.pr_finance_register_expense(uuid,date,text,text,numeric,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pr_finance_register_expense(uuid,date,text,text,numeric,text,text) TO authenticated;
-- Remove direct operational writes; the new RPC preserves the expense capability.
DROP POLICY IF EXISTS "tesorera registra gastos" ON public.pr_tesoreria_movimientos;
-- Remaining gates: dedicated director identity, review all grants and alternate
-- endpoints, Edge Function release, complete role/device/transaction tests.
COMMIT;
