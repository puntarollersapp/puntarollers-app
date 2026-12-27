-- 2027: allow existing authorized finance operators only; same atomic registrar and privacy scope.
begin;
CREATE OR REPLACE FUNCTION public.pr_registrar_mensualidad_2027(p_alumno_id text, p_periodo date, p_monto numeric, p_fecha_pago date, p_metodo text, p_modalidad text, p_observacion text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_periodo date:=date_trunc('month',p_periodo)::date;
begin
 if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización para modalidad 2027'; end if;
 if v_periodo is null or v_periodo < date '2027-01-01' then raise exception 'Modalidades vigentes desde enero 2027'; end if;
 if exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p_alumno_id) then raise exception 'Modalidad exclusiva de grupales adultos'; end if;
 if p_modalidad is null or p_modalidad not in ('standard','libre','vip') or p_monto is null
   or p_monto<=0 or p_monto>1000000
   or (p_modalidad='libre' and p_monto<>2000)
   or (p_modalidad='vip' and p_monto<>2200) then raise exception 'Modalidad o importe inválido'; end if;
 perform public.pr_registrar_mensualidad(p_alumno_id,v_periodo,p_monto,p_fecha_pago,p_metodo,p_observacion,null,null);
 update public.pr_mensualidades set modalidad_2027=p_modalidad
 where alumno_id=p_alumno_id and periodo=v_periodo and estado='pagado';
 if not found then raise exception 'No se pudo acreditar la modalidad; pago revertido'; end if;
end $function$;
revoke all on function public.pr_registrar_mensualidad_2027(text,date,numeric,date,text,text,text) from public,anon;
grant execute on function public.pr_registrar_mensualidad_2027(text,date,numeric,date,text,text,text) to authenticated;
CREATE OR REPLACE FUNCTION public.pr_finance_operational_snapshot(p_periodo date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_period date:=date_trunc('month',p_periodo)::date; v_end date:=(date_trunc('month',p_periodo)+interval '1 month')::date;
begin
if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
if v_period is null or (not public.pr_finance_is_director() and v_period<>date_trunc('month',timezone('America/Montevideo',now()))::date) then raise exception 'Período no autorizado'; end if;
return jsonb_build_object(
'dues',(select coalesce(jsonb_agg(jsonb_build_object('id',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.id else null end,'alumno_id',m.alumno_id,'estado',case when m.estado='acuerdo' or (m.estado='pagado' and m.metodo is distinct from 'Transferencia Lucía') then 'cubierta' else m.estado end,'monto',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.monto else null end,'metodo',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.metodo else null end,'vencimiento',m.vencimiento,'fecha_pago',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.fecha_pago else null end,'modalidad_2027',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.modalidad_2027 else null end)), '[]'::jsonb) from public.pr_mensualidades m where m.periodo=v_period),
'claudio',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Claudio' and v.fecha>=v_period and v.fecha<v_end),
'lucia',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end),
 'total',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end),
 'otros',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end and v.metodo is distinct from 'Transferencia Claudio' and v.metodo is distinct from 'Transferencia Lucía'),
 'own_payments',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'alumno_id',v.alumno_id,'monto',v.monto,'fecha',v.fecha,'metodo',v.metodo,'registrado_por_nombre',v.registrado_por_nombre) order by v.fecha desc),'[]'::jsonb) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end));
end $function$;
commit;

