-- PR Check: honor the monthly payment deadline and existing reminder window.
CREATE OR REPLACE FUNCTION public.pr_check_register(p_class uuid, p_token uuid, p_method text DEFAULT 'qr'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i public.pr_check_ids%rowtype; c public.pr_check_classes%rowtype; a public.pr_check_attendance%rowtype;
 v_profile public.profiles%rowtype; inserted_count integer; student_name text; pid text; current_period date; paid boolean; v_solidarity boolean:=false; v_event uuid;
begin
 if not public.pr_check_staff() then raise exception 'Sin permiso'; end if;
 if p_method not in ('qr','manual') then raise exception 'Método inválido'; end if;

 if p_method='qr' and (now() at time zone 'America/Montevideo')::date=date '2026-11-25' then
  select id into v_event from public.pr_check_classes where title='Rodada solidaria · Juntos por Valentino · 6 km' and (starts_at at time zone 'America/Montevideo')::date=date '2026-11-25' and not is_test and status<>'cancelled' limit 1;
  if v_event is not null then p_class:=v_event; v_solidarity:=true; end if;
 end if;
 select * into c from public.pr_check_classes where id=p_class;
 if not found or c.status='cancelled' then raise exception 'Clase no disponible'; end if;
 if not v_solidarity and (now()<c.starts_at-interval '6 hours' or now()>coalesce(c.ends_at,c.starts_at+interval '6 hours')) then raise exception 'Clase fuera de horario'; end if;
 select * into i from public.pr_check_ids where qr_token=p_token and enabled;
 if not found then raise exception 'Credencial inválida'; end if;
 pid:=i.profile_id;
 if i.child_id is not null then select treasury_profile_id into pid from public.pr_kids_children where id=i.child_id; end if;
 select * into v_profile from public.profiles where id=pid;
 if not found then raise exception 'Perfil de tesorería no encontrado'; end if;
 if v_profile.estado is distinct from 'Activo' then raise exception 'Acceso denegado: alumno no activo'; end if;
 if v_solidarity or v_profile.exento_mensualidad is true or v_profile.es_solo_personalizadas is true or v_profile.role in ('admin','profesor') then
   paid:=true;
 else
   current_period:=date_trunc('month',timezone('America/Montevideo',now()))::date;
   select exists(select 1 from public.pr_mensualidades m where m.alumno_id=v_profile.id and m.periodo=current_period
     and (m.estado in ('pagado','bonificado') or m.gracia_hasta>=timezone('America/Montevideo',now())::date)) into paid;
   if not paid and v_profile.mensualidad_hasta>=timezone('America/Montevideo',now())::date and coalesce(v_profile.acceso_habilitado,false) then paid:=true; end if;
   -- Respect the monthly due date and the existing one-day reminder window.
   if not paid and coalesce(v_profile.acceso_habilitado,false) then
     select exists(
       select 1 from public.pr_mensualidades m
       where m.alumno_id=v_profile.id and m.periodo=current_period
         and m.estado='pendiente'
         and timezone('America/Montevideo',now())::date <= m.vencimiento + 1
     ) into paid;
   end if;
 end if;
 if not paid then raise exception 'Acceso denegado: mensualidad pendiente o vencida'; end if;
 student_name:=coalesce(nullif(trim(concat_ws(' ',v_profile.nombre,v_profile.apellido)),''),'Alumno PR');
 if i.child_id is not null then
   select coalesce(nullif(trim(k.nombre_confirmado),''),student_name) into student_name from public.pr_kids_children k where k.id=i.child_id;
 end if;
 insert into public.pr_check_attendance(class_id,identity_id,scanned_by,method)
 values(p_class,i.id,auth.uid(),p_method) on conflict(class_id,identity_id) do nothing;
 get diagnostics inserted_count=row_count;
 select * into a from public.pr_check_attendance where class_id=p_class and identity_id=i.id;
 return jsonb_build_object('attendance_id',a.id,'scanned_at',a.scanned_at,'student_name',student_name,'identity_id',i.id,'profile_id',i.profile_id,'child_id',i.child_id,'student_type',case when i.child_id is not null then 'kids' else 'adulto' end,'already_registered',inserted_count=0);
end $function$

