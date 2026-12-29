-- Separate ledger for flexible group-class coupons. Existing memberships and personal passes untouched.
begin;
create schema if not exists pr_coupon27_private;
revoke all on schema pr_coupon27_private from public, anon, authenticated;
create table pr_coupon27_private.config (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into pr_coupon27_private.config(singleton,enabled) values(true,false);
create table pr_coupon27_private.cards (
 id uuid primary key default gen_random_uuid(),
 phone text not null check(phone ~ '^[0-9]{8,15}$'),
 full_name text not null check(length(full_name) between 3 and 100),
 age integer not null check(age between 4 and 99),
 guardian text check(age>=18 or length(guardian) between 3 and 100),
 photo text not null check(length(photo)<=140000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
 session_hash bytea not null unique check(octet_length(session_hash)=32),
 qr uuid not null unique default gen_random_uuid(),
 recovery_hash bytea unique,
 recovery_until timestamptz,
 created_at timestamptz not null default now(),
 disabled boolean not null default false
);
create index pr_coupon27_cards_phone on pr_coupon27_private.cards(phone);
create table pr_coupon27_private.packs (
 id uuid primary key default gen_random_uuid(),
 card_id uuid not null references pr_coupon27_private.cards(id),
 payment_request uuid not null unique,
 movement_id uuid not null unique references public.pr_tesoreria_movimientos(id) on delete restrict,
 amount numeric(10,2) not null check(amount=2000),
 total integer not null check(total=4),
 activated_on date not null,
 expires_on date not null check(expires_on>activated_on),
 activated_at timestamptz not null default now(),
 actor text not null
);
create index pr_coupon27_packs_card on pr_coupon27_private.packs(card_id,activated_at desc);
create table pr_coupon27_private.stamps (
 id uuid primary key default gen_random_uuid(),
 card_id uuid not null references pr_coupon27_private.cards(id),
 pack_id uuid not null references pr_coupon27_private.packs(id),
 class_id uuid not null references public.pr_check_classes(id),
 class_day date not null,
 class_title text not null,
 scanned_at timestamptz not null default now(),
 scanned_by text not null,
 voided_at timestamptz,
 voided_by text,
 void_reason text,
 check((voided_at is null and voided_by is null and void_reason is null) or (voided_at is not null and voided_by is not null and void_reason is not null))
);
create unique index pr_coupon27_one_stamp_per_class on pr_coupon27_private.stamps(card_id,class_id) where voided_at is null;
create index pr_coupon27_stamps_pack on pr_coupon27_private.stamps(pack_id);
alter table pr_coupon27_private.config enable row level security;
alter table pr_coupon27_private.cards enable row level security;
alter table pr_coupon27_private.packs enable row level security;
alter table pr_coupon27_private.stamps enable row level security;
revoke all on all tables in schema pr_coupon27_private from public, anon, authenticated;

create function pr_coupon27_private.today() returns date language sql stable set search_path='' as $$select (now() at time zone 'America/Montevideo')::date$$;
create function pr_coupon27_private.is_open() returns boolean language sql stable set search_path='' as $$select enabled and pr_coupon27_private.today()>=date '2027-01-01' from pr_coupon27_private.config where singleton$$;
create function pr_coupon27_private.normalize_phone(s text) returns text language sql immutable set search_path='' as $$
 select case when d ~ '^5989[0-9]{7}$' then '0'||substr(d,4) when d ~ '^9[0-9]{7}$' then '0'||d else d end from (select regexp_replace(coalesce(s,''),'[^0-9]','','g') d) x
$$;
create function pr_coupon27_private.hash_secret(s text) returns bytea language sql immutable strict set search_path='' as $$select sha256(convert_to(s,'UTF8'))$$;
create function pr_coupon27_private.snapshot(c uuid, include_secret boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; p pr_coupon27_private.packs%rowtype; n integer; stamps jsonb;
begin
 select * into v from pr_coupon27_private.cards where id=c;
 if not found then return null;end if;
 select * into p from pr_coupon27_private.packs where card_id=c order by activated_at desc,id desc limit 1;
 select count(*)::integer,coalesce(jsonb_agg(jsonb_build_object('id',id,'date',class_day,'title',class_title,'at',scanned_at) order by scanned_at,id),'[]'::jsonb) into n,stamps from pr_coupon27_private.stamps where pack_id=p.id and voided_at is null;
 return jsonb_build_object('id',v.id,'name',v.full_name,'age',v.age,'photo',case when include_secret then v.photo else null end,'created_at',v.created_at,'status',case when v.disabled then 'disabled' when p.id is null then 'pending' when n>=p.total then 'used' when p.expires_on<pr_coupon27_private.today() then 'expired' else 'active' end,'qr',case when include_secret and p.id is not null and not v.disabled then v.qr else null end,'pack_id',p.id,'total',coalesce(p.total,4),'remaining',case when p.id is null then 0 else greatest(p.total-n,0) end,'used',n,'expires_on',p.expires_on,'activated_on',p.activated_on,'stamps',stamps);
end $$;
revoke all on all functions in schema pr_coupon27_private from public, anon, authenticated;

create function public.pr_coupon27_config() returns jsonb language sql stable security definer set search_path='' as $$select jsonb_build_object('enabled',pr_coupon27_private.is_open(),'armed',(select enabled from pr_coupon27_private.config where singleton),'price',2000,'classes',4,'validity_months',2)$$;

-- Enrollment grants a private device credential, not access to other cards sharing a number.
create function public.pr_coupon27_register(p_phone text,p_name text,p_age integer,p_guardian text,p_photo text,p_consent boolean,p_secret text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_phone text:=pr_coupon27_private.normalize_phone(p_phone); v_id uuid; v_hash bytea;
begin
 if not pr_coupon27_private.is_open() then raise exception 'La activación 2027 todavía no está abierta';end if;
 if v_phone !~ '^[0-9]{8,15}$' or length(trim(coalesce(p_name,''))) not between 3 and 100 or p_age is null or p_age not between 4 and 99 or p_consent is distinct from true or (p_age<18 and length(trim(coalesce(p_guardian,''))) not between 3 and 100) or p_photo is null or length(p_photo)>140000 or p_photo !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' or p_secret is null or p_secret !~ '^[a-f0-9]{64}$' then raise exception 'Revisá los datos del formulario';end if;
 v_hash:=pr_coupon27_private.hash_secret(p_secret);
 select id into v_id from pr_coupon27_private.cards where session_hash=v_hash and phone=v_phone;
 if found then return pr_coupon27_private.snapshot(v_id,true);end if;
 perform pg_advisory_xact_lock(hashtext('pr_coupon27_public_register'));
 if (select count(*) from pr_coupon27_private.cards where created_at>=now()-interval '24 hours')>=200 or (select count(*) from pr_coupon27_private.cards where phone=v_phone and created_at>=now()-interval '24 hours')>=8 then raise exception 'Contactá a Punta Rollers para terminar el alta';end if;
 insert into pr_coupon27_private.cards(phone,full_name,age,guardian,photo,session_hash) values(v_phone,trim(p_name),p_age,case when p_age<18 then trim(p_guardian) else null end,p_photo,v_hash) returning id into v_id;
 return pr_coupon27_private.snapshot(v_id,true);
end $$;
create function public.pr_coupon27_my_card(p_phone text,p_secret text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
 if p_secret is null or p_secret !~ '^[a-f0-9]{64}$' then return null;end if;
 select id into v_id from pr_coupon27_private.cards where phone=pr_coupon27_private.normalize_phone(p_phone) and session_hash=pr_coupon27_private.hash_secret(p_secret) and not disabled;
 if not found then return null;end if;
 return pr_coupon27_private.snapshot(v_id,true);
end $$;
create function public.pr_coupon27_claim(p_phone text,p_recovery text,p_secret text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if p_secret is null or p_secret !~ '^[a-f0-9]{64}$' or p_recovery is null or p_recovery !~ '^[a-f0-9]{64}$' then return null;end if;
 update pr_coupon27_private.cards set session_hash=pr_coupon27_private.hash_secret(p_secret),recovery_hash=null,recovery_until=null where phone=pr_coupon27_private.normalize_phone(p_phone) and recovery_hash=pr_coupon27_private.hash_secret(p_recovery) and recovery_until>now() and not disabled returning id into v_id;
 if not found then return null;end if;
 return pr_coupon27_private.snapshot(v_id,true);
end $$;
create function public.pr_coupon27_admin_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 return coalesce((select jsonb_agg(pr_coupon27_private.snapshot(c.id,false)||jsonb_build_object('phone',c.phone,'guardian',c.guardian) order by c.created_at desc) from pr_coupon27_private.cards c),'[]'::jsonb);
end $$;
create function public.pr_coupon27_issue_recovery(p_card uuid) returns text language plpgsql security definer set search_path='' as $$
declare token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 update pr_coupon27_private.cards set recovery_hash=pr_coupon27_private.hash_secret(token),recovery_until=now()+interval '48 hours' where id=p_card and not disabled;
 if not found then raise exception 'Cuponera no disponible';end if;
 return token;
end $$;
create function public.pr_coupon27_credit(p_card uuid,p_request uuid,p_method text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; current_pack jsonb; actor public.profiles%rowtype; payment uuid; d date:=pr_coupon27_private.today();
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 if not pr_coupon27_private.is_open() then raise exception 'La cuponera 2027 todavía no está abierta';end if;
 if p_request is null or p_method is null or p_method not in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro') then raise exception 'Método inválido';end if;
 select * into v from pr_coupon27_private.cards where id=p_card and not disabled for update; if not found then raise exception 'Cuponera no disponible';end if;
 if exists(select 1 from pr_coupon27_private.packs where payment_request=p_request and card_id=p_card) then return pr_coupon27_private.snapshot(p_card,false);end if;
 current_pack:=pr_coupon27_private.snapshot(p_card,false);
 if current_pack->>'status'='active' then raise exception 'Ya tiene una cuponera vigente. No se registró otro pago.';end if;
 select * into actor from public.profiles where auth_user_id=auth.uid() limit 1;
 insert into public.pr_tesoreria_movimientos(fecha,tipo,categoria,concepto,monto,metodo,registrado_por_id,registrado_por_nombre,observacion)
 values(d,'ingreso','cuponera','Cuponera PR · '||v.full_name,2000,p_method,actor.id,trim(concat_ws(' ',actor.nombre,actor.apellido)),'4 clases grupales · 2 meses · PR 2027') returning id into payment;
 insert into pr_coupon27_private.packs(card_id,payment_request,movement_id,amount,total,activated_on,expires_on,actor) values(p_card,p_request,payment,2000,4,d,(d+interval '2 months')::date,actor.id);
 return pr_coupon27_private.snapshot(p_card,false);
end $$;
create function public.pr_coupon27_scan(p_qr uuid,p_class uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; p pr_coupon27_private.packs%rowtype; c public.pr_check_classes%rowtype; s pr_coupon27_private.stamps%rowtype; d date:=pr_coupon27_private.today(); existing boolean:=false; n integer; resolved jsonb; actor_id text;
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 if not pr_coupon27_private.is_open() then raise exception 'Cuponeras 2027 no activadas';end if;
 select * into v from pr_coupon27_private.cards where qr=p_qr and not disabled for update; if not found then raise exception 'QR de cuponera no válido';end if;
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
create function public.pr_coupon27_staff_attendance(p_class uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('attendance_id',s.id,'student_name',c.full_name,'student_type','coupon','scanned_by_name',trim(concat_ws(' ',p.nombre,p.apellido)),'scanned_at',s.scanned_at) order by s.scanned_at) from pr_coupon27_private.stamps s join pr_coupon27_private.cards c on c.id=s.card_id left join public.profiles p on p.id=s.scanned_by where s.class_id=p_class and s.voided_at is null),'[]'::jsonb);
end $$;
create function public.pr_coupon27_staff_monthly(p_month date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 if p_month is null or p_month<>date_trunc('month',p_month)::date then raise exception 'Mes inválido';end if;
 return (select jsonb_build_object('stamps',count(*),'students',count(distinct card_id)) from pr_coupon27_private.stamps where class_day>=p_month and class_day<(p_month+interval '1 month')::date and voided_at is null);
end $$;
create function public.pr_coupon27_void_stamp(p_stamp uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text; c uuid;
begin
 if coalesce(public.pr_finance_role(),'')<>'director' or length(trim(coalesce(p_reason,''))) not between 5 and 200 then raise exception 'Se requiere autorización y motivo';end if;
 select card_id into c from pr_coupon27_private.stamps where id=p_stamp;
 perform 1 from pr_coupon27_private.cards where id=c for update;
 select id into a from public.profiles where auth_user_id=auth.uid() limit 1;
 update pr_coupon27_private.stamps set voided_at=now(),voided_by=a,void_reason=trim(p_reason) where id=p_stamp and voided_at is null;
 if not found then raise exception 'Sello no disponible';end if;
 return pr_coupon27_private.snapshot(c,false);
end $$;
create function public.pr_coupon27_set_enabled(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if coalesce(public.pr_finance_role(),'')<>'director' then raise exception 'No autorizado';end if;
 update pr_coupon27_private.config set enabled=p_enabled where singleton;
 return p_enabled;
end $$;
revoke all on function public.pr_coupon27_config(),public.pr_coupon27_register(text,text,integer,text,text,boolean,text),public.pr_coupon27_my_card(text,text),public.pr_coupon27_claim(text,text,text),public.pr_coupon27_admin_list(),public.pr_coupon27_issue_recovery(uuid),public.pr_coupon27_credit(uuid,uuid,text),public.pr_coupon27_scan(uuid,uuid),public.pr_coupon27_staff_attendance(uuid),public.pr_coupon27_staff_monthly(date),public.pr_coupon27_void_stamp(uuid,text),public.pr_coupon27_set_enabled(boolean) from public,anon,authenticated;
grant execute on function public.pr_coupon27_config(),public.pr_coupon27_register(text,text,integer,text,text,boolean,text),public.pr_coupon27_my_card(text,text),public.pr_coupon27_claim(text,text,text) to anon,authenticated;
grant execute on function public.pr_coupon27_admin_list(),public.pr_coupon27_issue_recovery(uuid),public.pr_coupon27_credit(uuid,uuid,text),public.pr_coupon27_scan(uuid,uuid),public.pr_coupon27_staff_attendance(uuid),public.pr_coupon27_staff_monthly(date),public.pr_coupon27_void_stamp(uuid,text),public.pr_coupon27_set_enabled(boolean) to authenticated;
commit;
