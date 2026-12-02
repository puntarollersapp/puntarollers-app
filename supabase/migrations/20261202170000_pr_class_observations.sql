-- Reuse legacy private Nota records; restricted teacher RPC with server-side author and atomic notification.
create or replace function public.pr_class_observations(p_action text default 'mine',p_student text default null,p_title text default null,p_comment text default null,p_note uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me public.profiles%rowtype; pupil public.profiles%rowtype; staff boolean; roster jsonb; notes jsonb; target text; new_id uuid;
begin
 select * into me from public.profiles where auth_user_id=auth.uid() and auth.uid() is not null;
 if me.id is null then raise exception 'No autorizado'; end if;
 staff:=((me.id='admin-claudio' and me.role='admin') or (me.id='profe-david' and me.role='profesor')) and me.acceso_habilitado is distinct from false;
 if p_action not in ('mine','roster','history','create','read') then raise exception 'Acción inválida'; end if;
 if p_action in ('roster','history','create') and not staff then raise exception 'No autorizado'; end if;
 if p_action='roster' then
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',trim(concat_ws(' ',p.nombre,p.apellido)),'photo',p.foto,'state',p.estado) order by p.nombre,p.apellido),'[]'::jsonb) into roster from public.profiles p where (p.role='alumno' or p.participa_como_alumno is true) and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id);
 return jsonb_build_object('students',roster);
 end if;
 target:=me.id;
 if p_action in ('history','create') then
 select * into pupil from public.profiles p where p.id=p_student and (p.role='alumno' or p.participa_como_alumno is true) and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id);
 if pupil.id is null then raise exception 'Alumno no disponible'; end if;
 target:=pupil.id;
 end if;
 if p_action='create' then
 if length(trim(coalesce(p_title,''))) not between 1 and 120 or length(trim(coalesce(p_comment,''))) not between 1 and 3000 then raise exception 'Completá el título y comentario (máximo 120 y 3000 caracteres)'; end if;
 insert into public.actividad_pr(alumno_id,tipo,titulo,descripcion,fecha,creado_por_id,creado_por_nombre,creado_por_role,creado_por_foto,leida,eliminado)
 values(target,'Nota',trim(p_title),trim(p_comment),now(),me.id,trim(concat_ws(' ',me.nombre,me.apellido)),me.role,coalesce(me.foto,''),false,false) returning id into new_id;
 insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text)
 values(target,me.id,'pr_general_class_observation','class_observation',new_id,'Tenés una nueva observación privada de tu profesor.');
 elsif p_action='read' then
 update public.actividad_pr set leida=true,leida_en=coalesce(leida_en,now()) where id=p_note and alumno_id=me.id and lower(tipo)='nota' and not coalesce(eliminado,false);
 if not found then raise exception 'Observación no disponible'; end if;
 update public.community_notifications set read_at=coalesce(read_at,now()) where recipient_id=me.id and kind='pr_general_class_observation' and entity_id=p_note;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',a.titulo,'comment',a.descripcion,'date',a.fecha,'read',coalesce(a.leida,false),'author_id',a.creado_por_id,'author',coalesce(nullif(trim(a.creado_por_nombre),''),nullif(trim(concat_ws(' ',p.nombre,p.apellido)),''),'Equipo Punta Rollers'),'photo',coalesce(nullif(p.foto,''),nullif(a.creado_por_foto,''))) order by a.fecha desc nulls last,a.created_at desc),'[]'::jsonb) into notes from public.actividad_pr a left join public.profiles p on p.id=a.creado_por_id where a.alumno_id=target and lower(a.tipo)='nota' and not coalesce(a.eliminado,false);
 return jsonb_build_object('notes',notes,'created_id',new_id);
end $$;
revoke all on function public.pr_class_observations(text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.pr_class_observations(text,text,text,text,uuid) to authenticated;
