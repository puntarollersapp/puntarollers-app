-- Narrow teaching awards API. No additional direct table grants or role changes.
create or replace function public.pr_teacher_awards(p_action text default 'list',p_kind text default 'badge',p_student text default null,p_code text default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.profiles%rowtype; pupil public.profiles%rowtype; catalog jsonb; roster jsonb; owned jsonb; b jsonb; normalized text; inserted integer; manual_codes text[]:=array['PR-004','PR-005','PR-006','PR-007','PR-008','PR-014','PR-015','PR-023','PR-025','PR-033','PR-041','PR-042','PR-043','PR-045'];
begin
 select * into actor from public.profiles where auth_user_id=auth.uid() and ((id='profe-david' and role='profesor') or (id='admin-claudio' and role='admin')) and acceso_habilitado is distinct from false;
 if actor.id is null then raise exception 'No autorizado'; end if;
 if p_action not in ('list','owned','grant') or p_kind not in ('badge','card') then raise exception 'Acción no disponible'; end if;
 if p_kind='badge' then
 catalog:='[{"code":"Travesia La Barra 19K","title":"Travesía La Barra 19K","image":"/insignias-pr/travesia-la-barra-19k-1.png?v=2","description":"Completo la travesia Morning on Street by PR de 19 kilometros hacia La Barra el 26 de julio de 2026."},{"code":"Primer evento PR","title":"Primer evento PR","image":"/insignias-pr/primer-evento-pr.png","description":"Participo por primera vez en un evento junto a Punta Rollers."},{"code":"Rodador frecuente","title":"Rodador frecuente","image":"/insignias-pr/rodador-frecuente.png","description":"Demostro constancia y compromiso asistiendo regularmente a las clases."},{"code":"Espiritu PR","title":"Espíritu PR","image":"/insignias-pr/espiritu-pr.png","description":"Representa los valores, la energia y el sentido de pertenencia de Punta Rollers."},{"code":"Primeros 6K","title":"Primeros 6K","image":"/insignias-pr/primeros-6k.png","description":"Completo por primera vez una distancia de 6 kilometros."},{"code":"Primeros 10K","title":"Primeros 10K","image":"/insignias-pr/primeros-10k.png","description":"Completo por primera vez una distancia de 10 kilometros."},{"code":"Ya frena en T","title":"Ya frena en T","image":"/insignias-pr/frena-en-t.png","description":"Aprendio y logro aplicar correctamente el frenado en T."},{"code":"Ya frena con taco","title":"Ya frena con taco","image":"/insignias-pr/frena-con-taco.png","description":"Aprendio y logro aplicar correctamente el frenado con taco."},{"code":"Buen companero","title":"Buen compañero","image":"/insignias-pr/buen-companero.png","description":"Se destaco por acompanar, ayudar y cuidar a sus companeros."},{"code":"Actitud positiva","title":"Actitud positiva","image":"/insignias-pr/actitud-positiva.png","description":"Mantuvo una actitud positiva, entusiasta y perseverante durante las clases."},{"code":"Entrenador potencial","title":"Entrenador potencial","image":"/insignias-pr/entrenador-potencial.png","description":"Demostro liderazgo, responsabilidad y capacidad para acompanar a otros."},{"code":"Primera Clínica 2026","title":"Primera Clínica 2026","image":"/insignias-pr/primera-clinica-2026.webp?v=1","description":"Completó la primera Clínica Internacional de Patinaje Punta Rollers 2026, edición septiembre, dictada por Miguel Flores."}]'::jsonb;
 else
 select coalesce(jsonb_agg(jsonb_build_object('code',c.code,'title',c.title,'image','/pr-collectibles/'||c.code||'.png'||case when c.code='PR-006' then '?v=4124d3e9' else '' end) order by c.card_number),'[]'::jsonb) into catalog from public.pr_collectibles_catalog c where c.grant_enabled and c.code=any(manual_codes);
 end if;
 if p_action='list' then
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',trim(concat_ws(' ',p.nombre,p.apellido)),'photo',p.foto) order by p.nombre,p.apellido),'[]'::jsonb) into roster from public.profiles p where (p.role='alumno' or p.participa_como_alumno is true) and lower(coalesce(p.estado,''))='activo' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id);
 return jsonb_build_object('students',roster,'catalog',catalog);
 end if;
 select * into pupil from public.profiles p where p.id=p_student and (p.role='alumno' or p.participa_como_alumno is true) and lower(coalesce(p.estado,''))='activo' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id) for update;
 if pupil.id is null then raise exception 'Alumno activo no disponible'; end if;
 if p_action='grant' then
 select value into b from jsonb_array_elements(catalog) where value->>'code'=p_code;
 if b is null then raise exception 'Reconocimiento no habilitado para entrega manual'; end if;
 if p_kind='card' then
 if length(trim(coalesce(p_reason,''))) not between 1 and 500 then raise exception 'Escribí un motivo de hasta 500 caracteres'; end if;
 insert into public.pr_collectibles_grants(profile_id,card_code,granted_by,reason,source) values(pupil.id,p_code,actor.id,trim(p_reason),'manual') on conflict(profile_id,card_code) do nothing;
 get diagnostics inserted=row_count;
 else
 normalized:=translate(lower(trim(p_code)),'áéíóúüñ','aeiouun');
 if exists(select 1 from public.actividad_pr a where a.alumno_id=pupil.id and lower(a.tipo)='insignia' and not coalesce(a.eliminado,false) and translate(lower(trim(a.titulo)),'áéíóúüñ','aeiouun')=normalized) then inserted:=0;
 else insert into public.actividad_pr(alumno_id,tipo,titulo,descripcion,fecha,creado_por_id,creado_por_nombre,creado_por_role,creado_por_foto) values(pupil.id,'Insignia',p_code,coalesce(nullif(left(trim(p_reason),500),''),b->>'description'),now(),actor.id,trim(concat_ws(' ',actor.nombre,actor.apellido)),actor.role,coalesce(actor.foto,'')); inserted:=1; end if;
 end if;
 end if;
 if p_kind='card' then select coalesce(jsonb_agg(g.card_code),'[]'::jsonb) into owned from public.pr_collectibles_grants g where g.profile_id=pupil.id;
 else select coalesce(jsonb_agg(distinct z.value->>'code'),'[]'::jsonb) into owned from jsonb_array_elements(catalog) z join public.actividad_pr a on a.alumno_id=pupil.id and lower(a.tipo)='insignia' and not coalesce(a.eliminado,false) and translate(lower(trim(a.titulo)),'áéíóúüñ','aeiouun')=translate(lower(trim(z.value->>'code')),'áéíóúüñ','aeiouun'); end if;
 return jsonb_build_object('owned',owned,'inserted',inserted);
end $$;
revoke all on function public.pr_teacher_awards(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.pr_teacher_awards(text,text,text,text,text) to authenticated;
