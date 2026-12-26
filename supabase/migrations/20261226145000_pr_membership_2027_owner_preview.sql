-- Additive only: existing payments, amounts, access rights and statuses remain unchanged.
begin;
alter table public.pr_mensualidades add column modalidad_2027 text;
alter table public.pr_mensualidades add constraint pr_mensualidades_modalidad_2027_valid
check (modalidad_2027 is null or
  (periodo >= date '2027-01-01' and
   (modalidad_2027 = 'standard' or (modalidad_2027 = 'libre' and monto=2000)
    or (modalidad_2027 = 'vip' and monto=2200))));
-- Keep current registration's authorization, atomic duplicate guard, ledger and access logic.
-- INVOKER: the director's existing RLS only, no new table grants or expanded roles.
create function public.pr_registrar_mensualidad_2027(
 p_alumno_id text,p_periodo date,p_monto numeric,p_fecha_pago date,p_metodo text,
 p_modalidad text,p_observacion text default null)
returns void language plpgsql security invoker set search_path='' as $$
declare v_periodo date:=date_trunc('month',p_periodo)::date;
begin
 if auth.uid() is null or public.pr_current_profile_id() is distinct from 'admin-claudio'
    or not public.pr_finance_is_director() then raise exception 'Sin autorización para modalidad 2027'; end if;
 if v_periodo is null or v_periodo < date '2027-01-01' then raise exception 'Modalidades vigentes desde enero 2027'; end if;
 if p_modalidad is null or p_modalidad not in ('standard','libre','vip') or p_monto is null
   or p_monto<=0 or p_monto>1000000
   or (p_modalidad='libre' and p_monto<>2000)
   or (p_modalidad='vip' and p_monto<>2200) then raise exception 'Modalidad o importe inválido'; end if;
 perform public.pr_registrar_mensualidad(p_alumno_id,v_periodo,p_monto,p_fecha_pago,p_metodo,p_observacion,null,null);
 update public.pr_mensualidades set modalidad_2027=p_modalidad
 where alumno_id=p_alumno_id and periodo=v_periodo and estado='pagado';
 if not found then raise exception 'No se pudo acreditar la modalidad; pago revertido'; end if;
end $$;
revoke all on function public.pr_registrar_mensualidad_2027(text,date,numeric,date,text,text,text) from public,anon;
grant execute on function public.pr_registrar_mensualidad_2027(text,date,numeric,date,text,text,text) to authenticated;
commit;
