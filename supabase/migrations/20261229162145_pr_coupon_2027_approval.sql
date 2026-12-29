-- PR FLEX: formal enrollment approval, required contact email, immediate launch on owner's command.
begin;
alter table pr_coupon27_private.cards
 add column email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 add column approved_at timestamptz,
 add column approved_by text,
 add constraint coupon27_approval_pair check((approved_at is null)=(approved_by is null));
create or replace function pr_coupon27_private.is_open() returns boolean language sql stable set search_path='' as $$select enabled from pr_coupon27_private.config where singleton$$;
create or replace function pr_coupon27_private.snapshot(c uuid, include_secret boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; p pr_coupon27_private.packs%rowtype; n integer; stamps jsonb;
begin
 select * into v from pr_coupon27_private.cards where id=c;
 if not found then return null;end if;
 select * into p from pr_coupon27_private.packs where card_id=c order by activated_at desc,id desc limit 1;
 select count(*)::integer,coalesce(jsonb_agg(jsonb_build_object('id',id,'date',class_day,'title',class_title,'at',scanned_at) order by scanned_at,id),'[]'::jsonb) into n,stamps from pr_coupon27_private.stamps where pack_id=p.id and voided_at is null;
 return jsonb_build_object('id',v.id,'name',v.full_name,'age',v.age,'photo',case when include_secret then v.photo else null end,'email',case when include_secret then v.email else null end,'phone',case when include_secret then v.phone else null end,'approved',v.approved_at is not null,'payment_received',p.id is not null,'created_at',v.created_at,'status',case when v.disabled then 'disabled' when v.approved_at is null then 'pending_approval' when p.id is null then 'pending' when n>=p.total then 'used' when p.expires_on<pr_coupon27_private.today() then 'expired' else 'active' end,'qr',case when include_secret and p.id is not null and v.approved_at is not null and not v.disabled then v.qr else null end,'pack_id',p.id,'total',coalesce(p.total,4),'remaining',case when p.id is null or v.approved_at is null then 0 else greatest(p.total-n,0) end,'used',n,'expires_on',case when v.approved_at is not null then p.expires_on else null end,'activated_on',case when v.approved_at is not null then p.activated_on else null end,'stamps',stamps);
end $$;
create or replace function public.pr_coupon27_register(p_phone text,p_name text,p_email text,p_age integer,p_guardian text,p_photo text,p_consent boolean,p_secret text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_phone text:=pr_coupon27_private.normalize_phone(p_phone); v_id uuid; v_hash bytea;
begin
 if not pr_coupon27_private.is_open() then raise exception 'La activación 2027 todavía no está abierta';end if;
 if p_email is null or length(trim(p_email))>254 or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or v_phone !~ '^[0-9]{8,15}$' or length(trim(coalesce(p_name,''))) not between 3 and 100 or p_age is null or p_age not between 4 and 99 or p_consent is distinct from true or (p_age<18 and length(trim(coalesce(p_guardian,''))) not between 3 and 100) or p_photo is null or length(p_photo)>140000 or p_photo !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' or p_secret is null or p_secret !~ '^[a-f0-9]{64}$' then raise exception 'Revisá los datos del formulario';end if;
 v_hash:=pr_coupon27_private.hash_secret(p_secret);
 select id into v_id from pr_coupon27_private.cards where session_hash=v_hash and phone=v_phone;
 if found then return pr_coupon27_private.snapshot(v_id,true);end if;
 perform pg_advisory_xact_lock(hashtext('pr_coupon27_public_register'));
 if (select count(*) from pr_coupon27_private.cards where created_at>=now()-interval '24 hours')>=200 or (select count(*) from pr_coupon27_private.cards where phone=v_phone and created_at>=now()-interval '24 hours')>=8 then raise exception 'Contactá a Punta Rollers para terminar el alta';end if;
 insert into pr_coupon27_private.cards(phone,full_name,email,age,guardian,photo,session_hash) values(v_phone,trim(p_name),lower(trim(p_email)),p_age,case when p_age<18 then trim(p_guardian) else null end,p_photo,v_hash) returning id into v_id;
 return pr_coupon27_private.snapshot(v_id,true);
end $$;
create or replace function public.pr_coupon27_credit(p_card uuid,p_request uuid,p_method text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; current_pack jsonb; actor public.profiles%rowtype; payment uuid; d date:=pr_coupon27_private.today();
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 if not pr_coupon27_private.is_open() then raise exception 'La cuponera 2027 todavía no está abierta';end if;
 if p_request is null or p_method is null or p_method not in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro') then raise exception 'Método inválido';end if;
 select * into v from pr_coupon27_private.cards where id=p_card and not disabled for update; if not found then raise exception 'Cuponera no disponible';end if;
 if exists(select 1 from pr_coupon27_private.packs where payment_request=p_request and card_id=p_card) then return pr_coupon27_private.snapshot(p_card,false);end if;
 current_pack:=pr_coupon27_private.snapshot(p_card,false);
 if current_pack->>'status'='active' or (v.approved_at is null and (current_pack->>'payment_received')::boolean) then raise exception 'Ya tiene una cuponera vigente. No se registró otro pago.';end if;
 select * into actor from public.profiles where auth_user_id=auth.uid() limit 1;
 insert into public.pr_tesoreria_movimientos(fecha,tipo,categoria,concepto,monto,metodo,registrado_por_id,registrado_por_nombre,observacion)
 values(d,'ingreso','cuponera','Cuponera PR · '||v.full_name,2000,p_method,actor.id,trim(concat_ws(' ',actor.nombre,actor.apellido)),'4 clases grupales · 2 meses · PR 2027') returning id into payment;
 insert into pr_coupon27_private.packs(card_id,payment_request,movement_id,amount,total,activated_on,expires_on,actor) values(p_card,p_request,payment,2000,4,d,(d+interval '2 months')::date,actor.id);
 return pr_coupon27_private.snapshot(p_card,false);
end $$;
create or replace function public.pr_coupon27_scan(p_qr uuid,p_class uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; p pr_coupon27_private.packs%rowtype; c public.pr_check_classes%rowtype; s pr_coupon27_private.stamps%rowtype; d date:=pr_coupon27_private.today(); existing boolean:=false; n integer; resolved jsonb; actor_id text;
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 if not pr_coupon27_private.is_open() then raise exception 'Cuponeras 2027 no activadas';end if;
 select * into v from pr_coupon27_private.cards where qr=p_qr and not disabled for update; if not found then raise exception 'QR de cuponera no válido';end if;
 if v.approved_at is null then raise exception 'Inscripción pendiente de aprobación';end if;
 if p_class is null then resolved:=public.pr_check_resolve_class(now());p_class:=(resolved->>'id')::uuid;end if;
 select * into c from public.pr_check_classes where id=p_class and not is_test and not classification_pending and status<>'cancelled' and (starts_at at time zone 'America/Montevideo')::date=d;
 if not found then raise exception 'Seleccioná una clase oficial de hoy, no de prueba ni suspendida';end if;
 select * into s from pr_coupon27_private.stamps where card_id=v.id and class_id=c.id and voided_at is null;
 if found then existing:=true;
 else
  select * into p from pr_coupon27_private.packs where card_id=v.id order by activated_at desc,id desc limit 1;
  if not found then raise exception 'Pago de cuponera pendiente';end if;
  if p.expires_on<d then raise exception 'Cuponera vencida';end if;
  select count(*)::integer into n from pr_coupon27_private.stamps where pack_id=p.id and voided_at is null;
  if n>=p.total then raise exception 'Cuponera sin clases disponibles';end if;
  select id into actor_id from public.profiles where auth_user_id=auth.uid() limit 1;
  insert into pr_coupon27_private.stamps(card_id,pack_id,class_id,class_day,class_title,scanned_by) values(v.id,p.id,c.id,d,c.title,actor_id) returning * into s;
 end if;
 return jsonb_build_object('attendance_id',s.id,'student_name',v.full_name,'student_type','coupon','already_registered',existing,'scanned_at',s.scanned_at,'remaining',(pr_coupon27_private.snapshot(v.id,false)->>'remaining')::int,'class_title',c.title,'class_id',c.id);
end $$;
create function public.pr_coupon27_admin_card(p_card uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype;
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 select * into v from pr_coupon27_private.cards where id=p_card;
 if not found then raise exception 'Inscripción no encontrada';end if;
 return pr_coupon27_private.snapshot(v.id,false)||jsonb_build_object('email',v.email,'phone',v.phone,'guardian',v.guardian,'photo',v.photo);
end $$;
create function public.pr_coupon27_approve(p_card uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; actor text; d date:=pr_coupon27_private.today();
begin
 if coalesce(public.pr_finance_role(),'')<>'director' then raise exception 'Solo dirección puede aprobar la inscripción';end if;
 if not pr_coupon27_private.is_open() then raise exception 'Cuponeras pausadas';end if;
 select * into v from pr_coupon27_private.cards where id=p_card and not disabled for update;
 if not found then raise exception 'Inscripción no disponible';end if;
 if v.approved_at is not null then return pr_coupon27_private.snapshot(v.id,false);end if;
 select id into actor from public.profiles where auth_user_id=auth.uid() limit 1;
 update pr_coupon27_private.cards set approved_at=now(),approved_by=actor where id=v.id;
 -- If Lucía already recorded the payment, validity begins when the director approves.
 update pr_coupon27_private.packs set activated_on=d,expires_on=(d+interval '2 months')::date,activated_at=now() where card_id=v.id;
 return pr_coupon27_private.snapshot(v.id,false);
end $$;
create function public.pr_coupon27_approve_and_credit(p_card uuid,p_request uuid,p_method text) returns jsonb language plpgsql security definer set search_path='' as $$
declare c jsonb;
begin
 if coalesce(public.pr_finance_role(),'')<>'director' then raise exception 'Solo dirección puede aprobar la inscripción';end if;
 c:=public.pr_coupon27_approve(p_card);
 if (c->>'payment_received')::boolean then return c;end if;
 return public.pr_coupon27_credit(p_card,p_request,p_method);
end $$;
-- Old register endpoint must never bypass the required email after launch.
revoke all on function public.pr_coupon27_register(text,text,integer,text,text,boolean,text) from public,anon,authenticated;
revoke all on function public.pr_coupon27_register(text,text,text,integer,text,text,boolean,text),public.pr_coupon27_admin_card(uuid),public.pr_coupon27_approve(uuid),public.pr_coupon27_approve_and_credit(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.pr_coupon27_register(text,text,text,integer,text,text,boolean,text) to anon,authenticated;
grant execute on function public.pr_coupon27_admin_card(uuid),public.pr_coupon27_approve(uuid),public.pr_coupon27_approve_and_credit(uuid,uuid,text) to authenticated;
-- The rollout stays off until the new form is verified in production.
commit;
