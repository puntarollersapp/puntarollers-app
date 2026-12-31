-- Private, read-only status for the January 2027 profile reminder.
-- Does not create, charge, reconcile or change any membership/payment row.
create function public.pr_january_membership_notice()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'eligible', true,
    'profile_id', p.id,
    'periodo', date '2027-01-01',
    'today', local_clock.today,
    'due', case when m.id is null then null else jsonb_build_object(
      'periodo', m.periodo, 'estado', m.estado, 'vencimiento', m.vencimiento,
      'gracia_hasta', m.gracia_hasta, 'fecha_pago', m.fecha_pago, 'monto', m.monto,
      'modalidad_2027', m.modalidad_2027
    ) end
  )
  from public.profiles p
  cross join (select (now() at time zone 'America/Montevideo')::date as today) local_clock
  left join public.pr_mensualidades m on m.alumno_id=p.id and m.periodo=date '2027-01-01'
  where auth.uid() is not null
    and p.id=public.pr_current_profile_id()
    and (p.auth_user_id=auth.uid() or (p.auth_user_id is null and p.id=auth.uid()::text))
    and local_clock.today>=date '2027-01-01' and local_clock.today<date '2027-02-01'
    and p.role='alumno'
    and lower(coalesce(p.estado,'Activo'))='activo'
    and coalesce(p.es_tesoreria,false)=false and coalesce(p.es_profesor,false)=false
    and coalesce(p.exento_mensualidad,false)=false
    and p.id not like 'personal_%' and coalesce(p.es_solo_personalizadas,false)=false
    and not exists(select 1 from public.pr_tesoreria_exclusiones e where e.profile_id=p.id)
    and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)
$function$;
revoke all on function public.pr_january_membership_notice() from public, anon, authenticated;
grant execute on function public.pr_january_membership_notice() to authenticated;
