-- Adult 2027 enrollment. Additive; no rewriting existing enrollments or charges.
begin;
alter table public.pr_inscripciones_2026 add column modalidad_2027 text;
alter table public.pr_inscripciones_2026 add constraint pr_inscripciones_plan_2027 check (modalidad_2027 is null or (modalidad='grupales' and modalidad_2027 in ('standard','libre','vip') and monto_original = case modalidad_2027 when 'standard' then 1700 when 'libre' then 2000 when 'vip' then 2200 end));
alter table public.pr_prestamo_patines_espera add column modalidad_2027 text;
alter table public.pr_prestamo_patines_espera add constraint pr_espera_plan_2027 check (modalidad_2027 is null or (tipo='adultos' and modalidad='grupales' and modalidad_2027 in ('standard','libre','vip')));
CREATE OR REPLACE FUNCTION public.registrar_inscripcion_grupal_2027(p_modalidad text, p_nombre_completo text, p_edad integer, p_localidad text, p_email text, p_telefono text, p_nivel text, p_turno_sabado text DEFAULT NULL::text, p_objetivo_personalizadas text DEFAULT NULL::text, p_nombre_responsable text DEFAULT NULL::text, p_quiere_remera boolean DEFAULT NULL::boolean, p_referral_code text DEFAULT NULL::text, p_plan text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_modalidad text:=trim(coalesce(p_modalidad,'')); v_nombre text:=trim(coalesce(p_nombre_completo,'')); v_email text:=lower(trim(coalesce(p_email,''))); v_tel text:=trim(coalesce(p_telefono,'')); v_nivel text:=trim(coalesce(p_nivel,'')); v_turno text:=nullif(trim(coalesce(p_turno_sabado,'')),''); v_objetivo text:=nullif(trim(coalesce(p_objetivo_personalizadas,'')),''); v_responsable text:=nullif(trim(coalesce(p_nombre_responsable,'')),''); v_personalizadas_abiertas boolean; v_base numeric; v_extra numeric:=0; v_original numeric; v_final numeric; v_ref_code text:=regexp_replace(upper(nullif(trim(coalesce(p_referral_code,'')),'')),'\s+','','g'); v_referrer text; v_scope text; v_campaign boolean:=false; v_affiliate boolean:=false; v_start_month date:=date_trunc('month',timezone('America/Montevideo',now()))::date;
begin
if v_modalidad<>'grupales' or p_plan is null or p_plan not in ('standard','libre','vip') then raise exception 'Modalidad inválida'; end if; if v_nombre='' then raise exception 'Nombre requerido'; end if; if v_email='' or position('@' in v_email)<2 then raise exception 'Email inválido'; end if; if v_tel='' then raise exception 'WhatsApp requerido'; end if; if v_nivel='' or length(v_nivel)>50 then raise exception 'Nivel inválido'; end if;
if v_modalidad='kids' then if p_edad is null or p_edad<3 or p_edad>17 then raise exception 'Edad inválida para PR Kids'; end if; if v_responsable is null then raise exception 'Adulto responsable requerido'; end if; if v_turno is null then v_turno:='Sábado 19:00–20:00 · Pista cerrada Maldonado'; end if; v_objetivo:=null; v_base:=2000; v_extra:=case when coalesce(p_quiere_remera,false) then 690 else 0 end; v_scope:='10% en las primeras 2 mensualidades de PR Kids';
elsif v_modalidad='grupales' then if p_edad is null or p_edad<5 or p_edad>100 then raise exception 'Edad inválida'; end if; if nullif(trim(coalesce(p_localidad,'')),'') is null then raise exception 'Localidad requerida'; end if; if v_turno is null then raise exception 'Turno de sábado requerido'; end if; v_objetivo:=null; v_responsable:=null; v_base:=case p_plan when 'standard' then 1700 when 'libre' then 2000 when 'vip' then 2200 end; v_scope:='10% en las primeras 2 mensualidades de Adultos';
else select personalizadas_abiertas into v_personalizadas_abiertas from public.pr_inscripciones_config where id='global'; if not coalesce(v_personalizadas_abiertas,true) then raise exception 'PERSONALIZADAS_CERRADAS'; end if; if p_edad is null or p_edad<5 or p_edad>100 then raise exception 'Edad inválida'; end if; if nullif(trim(coalesce(p_localidad,'')),'') is null then raise exception 'Localidad requerida'; end if; if v_objetivo is null then raise exception 'Objetivo requerido'; end if; v_turno:=null; v_responsable:=null; v_base:=3200; v_scope:='10% en la primera cuponera de Personalizadas'; end if;
if v_ref_code='ROLLERWEENPR' then raise exception 'CODIGO_AMIGOS_PR_INVALIDO'; end if; if v_ref_code='PRAFILIADOS' then if v_modalidad<>'grupales' then raise exception 'CODIGO_AMIGOS_PR_INVALIDO'; end if; v_affiliate:=true; v_scope:='15% en el pago inicial de Adultos · PR Afiliados'; elsif v_ref_code='SUMMER2027' then v_campaign:=true; v_scope:='10% en el pago inicial · Summer 2027'; elsif v_ref_code is not null then if v_ref_code='ROLLERWEENPR' then v_campaign:=true; if v_modalidad='personalizadas' then v_scope:='10% en la primera cuponera de Personalizadas · RollerWeen 2026'; else v_scope:='10% en las primeras 2 mensualidades · RollerWeen 2026'; end if; else select c.profile_id into v_referrer from public.pr_referral_codes c join public.profiles p on p.id=c.profile_id where c.active=true and regexp_replace(upper(trim(c.code)),'\s+','','g')=v_ref_code and coalesce(p.estado,'Activo')='Activo' limit 1; if v_referrer is null then raise exception 'CODIGO_AMIGOS_PR_INVALIDO'; end if; end if; end if;
v_original:=v_base+v_extra; v_final:=round((case when v_affiliate then v_base*.85 when v_referrer is not null or v_campaign then v_base*.90 else v_base end)+v_extra,0);
insert into public.pr_inscripciones_2026(modalidad,nombre_completo,edad,localidad,email,telefono,nivel,turno_sabado,objetivo_personalizadas,monto,metodo_pago,estado,comprobante_recibido,nombre_responsable,quiere_remera,referral_code,referral_profile_id,descuento_porcentaje,monto_original,monto_final,modalidad_2027) values(v_modalidad,v_nombre,p_edad,nullif(trim(coalesce(p_localidad,'')),''),v_email,v_tel,v_nivel,v_turno,v_objetivo,v_final,'Prex','pre_reserva',false,v_responsable,case when v_modalidad='kids' then coalesce(p_quiere_remera,false) else null end,v_ref_code,v_referrer,case when v_affiliate then 15 when v_referrer is not null or v_campaign then 10 else 0 end,v_original,v_final,p_plan) returning id into v_id;
if v_campaign and v_ref_code='ROLLERWEENPR' and v_modalidad in ('grupales','kids') then insert into public.pr_campaign_benefits(campaign_code,enrollment_id,email,modalidad,discount_percent,starts_month,months_total,active,base_amount) values('ROLLERWEENPR',v_id,v_email,v_modalidad,10,v_start_month,2,true,v_base) on conflict(enrollment_id) do nothing; end if;
if v_referrer is not null then insert into public.pr_referrals(referrer_profile_id,referral_code,referred_name,referred_email,referred_phone,enrollment_id,program,status,referred_discount_percent,referred_discount_scope,referrer_discount_percent,referrer_discount_months) values(v_referrer,v_ref_code,v_nombre,v_email,v_tel,v_id,case v_modalidad when 'grupales' then 'adultos' else v_modalidad end,'pendiente',10,v_scope,10,2) on conflict(enrollment_id) where enrollment_id is not null do nothing; end if;
return jsonb_build_object('id',v_id,'ok',true,'modalidad',v_modalidad,'modalidad_2027',p_plan,'monto',v_final,'monto_original',v_original,'descuento_porcentaje',case when v_affiliate then 15 when v_referrer is not null or v_campaign then 10 else 0 end,'referral_applied',v_referrer is not null,'campaign_applied',v_campaign or v_affiliate,'referral_code',v_ref_code,'discount_scope',v_scope); end $function$;
CREATE OR REPLACE FUNCTION public.pr_register_grupal_2027_with_equipment(p_registration jsonb, p_talle integer, p_plan text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_item uuid; v_result jsonb; v_id uuid; v_hold uuid; v_expires timestamptz;
begin
 if p_plan is null or p_plan not in ('standard','libre','vip') or p_registration->>'p_modalidad' is distinct from 'grupales' then raise exception 'INVALID_MEMBERSHIP'; end if;
 if p_talle is null or p_talle<20 or p_talle>50 then raise exception 'INVALID_SHOE_SIZE'; end if;
 select i.id into v_item from public.pr_equipment_items i where i.tipo='patines' and i.talle=p_talle::text and i.estado='disponible'
 and not exists(select 1 from public.pr_equipment_holds h where h.equipment_id=i.id and (h.status='paid' or (h.status='held' and h.expires_at>now())))
 order by i.created_at,i.id for update of i skip locked limit 1;
 if v_item is null then return jsonb_build_object('available',false); end if;
 v_result:=public.registrar_inscripcion_grupal_2027(
 p_modalidad:=p_registration->>'p_modalidad',
 p_nombre_completo:=p_registration->>'p_nombre_completo',
 p_edad:=(p_registration->>'p_edad')::integer,
 p_localidad:=p_registration->>'p_localidad',
 p_email:=p_registration->>'p_email',
 p_telefono:=p_registration->>'p_telefono',
 p_nivel:=p_registration->>'p_nivel',
 p_turno_sabado:=p_registration->>'p_turno_sabado',
 p_objetivo_personalizadas:=p_registration->>'p_objetivo_personalizadas',
 p_nombre_responsable:=p_registration->>'p_nombre_responsable',
 p_quiere_remera:=(p_registration->>'p_quiere_remera')::boolean,
 p_referral_code:=p_registration->>'p_referral_code', p_plan:=p_plan
 );
 v_id:=(v_result->>'id')::uuid;
 v_expires:=now()+interval '6 hours';
 insert into public.pr_equipment_holds(equipment_id,registration_id,status,expires_at) values(v_item,v_id,'held',v_expires) returning id into v_hold;
 return v_result||jsonb_build_object('available',true,'equipment_hold_expires_at',v_expires);
end $function$;
CREATE OR REPLACE FUNCTION public.registrar_espera_grupal_2027(p_tipo text, p_modalidad text, p_nombre_alumno text, p_nombre_responsable text, p_edad integer, p_localidad text, p_email text, p_telefono text, p_nivel text, p_talle_calzado integer, p_turno text, p_objetivo text, p_plan text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid;
begin
 if p_plan is null or p_plan not in ('standard','libre','vip') or p_tipo is distinct from 'adultos' or p_modalidad is distinct from 'grupales' or length(trim(coalesce(p_nombre_alumno,'')))<2
 or length(trim(coalesce(p_email,'')))<5 or length(trim(coalesce(p_telefono,'')))<5
 or p_talle_calzado not between 22 and 50 or p_edad not between 3 and 100
 or (p_tipo='kids' and length(trim(coalesce(p_nombre_responsable,'')))<2)
 then raise exception 'DATOS_INVALIDOS'; end if;
 insert into public.pr_prestamo_patines_espera(tipo,modalidad,nombre_alumno,nombre_responsable,edad,localidad,email,telefono,nivel,talle_calzado,turno,objetivo,modalidad_2027)
 values(p_tipo,p_modalidad,trim(p_nombre_alumno),nullif(trim(p_nombre_responsable),''),p_edad,nullif(trim(p_localidad),''),lower(trim(p_email)),trim(p_telefono),p_nivel,p_talle_calzado,p_turno,p_objetivo,p_plan)
 returning id into v_id;
 return v_id;
end $function$;
revoke all on function public.registrar_inscripcion_grupal_2027(text,text,integer,text,text,text,text,text,text,text,boolean,text,text) from public;
grant execute on function public.registrar_inscripcion_grupal_2027(text,text,integer,text,text,text,text,text,text,text,boolean,text,text) to anon, authenticated;
revoke all on function public.pr_register_grupal_2027_with_equipment(jsonb,integer,text) from public;
grant execute on function public.pr_register_grupal_2027_with_equipment(jsonb,integer,text) to anon,authenticated;
revoke all on function public.registrar_espera_grupal_2027(text,text,text,text,integer,text,text,text,text,integer,text,text,text) from public;
grant execute on function public.registrar_espera_grupal_2027(text,text,text,text,integer,text,text,text,text,integer,text,text,text) to anon,authenticated;
commit;
