-- DRAFT: apply only after family-specific receipt pipeline and isolated end-to-end checks.
-- A single request credits exactly two adult accounts in the same transaction.
-- No recurring discounts, no plan inference, and no direct access to family pairing metadata.
begin;
create table pr_finance_private.family_payments_2027 (
 id uuid primary key,
 actor uuid not null,
 periodo date not null check (periodo>=date '2027-01-01' and extract(day from periodo)=1),
 fecha_pago date not null,
 metodo text not null check(metodo in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro')),
 motivo text not null check(length(trim(motivo)) between 5 and 250),
 members jsonb not null check(jsonb_typeof(members)='array' and jsonb_array_length(members)=2),
 total numeric(12,2) not null check(total>0),
 created_at timestamptz not null default now()
);
alter table pr_finance_private.family_payments_2027 enable row level security;
revoke all on table pr_finance_private.family_payments_2027 from public,anon,authenticated;


create table pr_finance_private.family_corrections_2027 (
 id uuid primary key, family_id uuid not null references pr_finance_private.family_payments_2027(id) on delete restrict,
 revision int not null check(revision>0), actor uuid not null, old_members jsonb not null, new_members jsonb not null,
 old_method text not null,new_method text not null, old_total numeric(12,2) not null,new_total numeric(12,2) not null,
 motivo text not null check(length(trim(motivo)) between 5 and 250),created_at timestamptz not null default now(),
 unique(family_id,revision)
);
alter table pr_finance_private.family_corrections_2027 enable row level security;
revoke all on table pr_finance_private.family_corrections_2027 from public,anon,authenticated;
-- Only a private, per-transaction authorization created by the director-only RPC
-- permits a paired correction. No user-settable session GUC bypass.
create table pr_finance_private.family_correction_authorizations_2027 (
 family_id uuid not null, tx bigint not null, correction_id uuid not null references pr_finance_private.family_corrections_2027(id),
 primary key(family_id,tx)
);
alter table pr_finance_private.family_correction_authorizations_2027 enable row level security;
revoke all on table pr_finance_private.family_correction_authorizations_2027 from public,anon,authenticated;
create function pr_finance_private.family_current_2027(p_family_id uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('family_id',f.id,'periodo',f.periodo,'fecha_pago',f.fecha_pago,'revision',coalesce(c.revision,0),
 'members',coalesce(c.new_members,f.members),'method',coalesce(c.new_method,f.metodo),'total',coalesce(c.new_total,f.total))
 from pr_finance_private.family_payments_2027 f left join lateral (
 select revision,new_members,new_method,new_total from pr_finance_private.family_corrections_2027 c where c.family_id=f.id order by revision desc limit 1
 ) c on true where f.id=p_family_id
$$;
revoke all on function pr_finance_private.family_current_2027(uuid) from public,anon,authenticated;

alter table public.pr_mensualidades add column family_payment_id uuid references pr_finance_private.family_payments_2027(id) on delete restrict;
alter table public.pr_mensualidades add column family_base_amount numeric(12,2);
alter table public.pr_mensualidades drop constraint pr_mensualidades_modalidad_2027_valid;
alter table public.pr_mensualidades add constraint pr_mensualidades_modalidad_2027_valid check (
 (family_payment_id is null and family_base_amount is null and (
   modalidad_2027 is null or (periodo>=date '2027-01-01' and
   (modalidad_2027='standard' or (modalidad_2027='libre' and monto=2000) or (modalidad_2027='vip' and monto=2200)))))
 or
 (family_payment_id is not null and family_base_amount is not null and estado='pagado' and periodo>=date '2027-01-01'
  and modalidad_2027 in ('standard','libre','vip') and monto>0 and monto<=family_base_amount and family_base_amount<=1000000
  and (modalidad_2027='standard' or (modalidad_2027='libre' and family_base_amount=2000) or (modalidad_2027='vip' and family_base_amount=2200)))
);
create index pr_mensualidades_family_payment_idx on public.pr_mensualidades(family_payment_id) where family_payment_id is not null;

-- This helper is private; its only caller is an authorized finance RPC.
create function pr_finance_private.family_eligible_2027(p_id text,p_day date) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=p_id and p.auth_user_id is not null
  and p.role='alumno' and lower(coalesce(p.estado,'')) in ('activo','vencido','no asistiendo')
  and not coalesce(p.exento_mensualidad,false) and not coalesce(p.es_solo_personalizadas,false)
  and not coalesce(p.es_tesoreria,false) and not coalesce(p.es_profesor,false)
  and p.id not like 'personal_%' and p.id not like 'tesoreria_%'
  and not exists(select 1 from public.pr_tesoreria_exclusiones e where e.profile_id=p.id)
  and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)
  and case when pg_catalog.pg_input_is_valid(trim(p.fecha_nacimiento),'date')
       then trim(p.fecha_nacimiento)::date <= (p_day-interval '18 years')::date else false end)
$$;
revoke all on function pr_finance_private.family_eligible_2027(text,date) from public,anon,authenticated;

create function public.pr_finance_family_candidates_2027(p_periodo date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_today date:=timezone('America/Montevideo',now())::date; v_period date:=date_trunc('month',p_periodo)::date;
begin
 if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización'; end if;
 if v_period is null or v_period<date '2027-01-01' or (not public.pr_finance_is_director() and v_period<>date_trunc('month',v_today)::date) then raise exception 'Período no autorizado';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',concat_ws(' ',p.nombre,p.apellido),'photo',p.foto,'standard_base',m.monto,'plan',coalesce(r.plan,m.modalidad_2027)) order by p.nombre,p.apellido),'[]'::jsonb)
  from public.pr_mensualidades m join public.profiles p on p.id=m.alumno_id
  left join pr_membership_choice_private.requests r on r.profile_id=m.alumno_id and r.periodo=m.periodo
  where m.periodo=v_period and m.estado in ('pendiente','vencido') and m.fecha_pago is null and m.family_payment_id is null
  and (r.plan is null or m.modalidad_2027 is null or r.plan=m.modalidad_2027)
  and m.monto>0 and m.monto<=1000000 and not exists(select 1 from public.pr_tesoreria_movimientos v where v.mensualidad_id=m.id and v.tipo='ingreso')
  and pr_finance_private.family_eligible_2027(p.id,v_today));
end $$;
revoke all on function public.pr_finance_family_candidates_2027(date) from public,anon,authenticated;
grant execute on function public.pr_finance_family_candidates_2027(date) to authenticated;

-- Protected family accounting: only a paired director correction can change paid amounts.
create function pr_finance_private.protect_family_due_2027() returns trigger
language plpgsql security definer set search_path='' as $$
declare expected jsonb; parent jsonb;
begin
 if tg_op='DELETE' then
   if old.family_payment_id is not null then raise exception 'Mensualidad familiar: requiere conciliación conjunta de Dirección'; end if;
   return old;
 end if;
 if tg_op='UPDATE' and old.family_payment_id is not null then
   if (new.family_payment_id,new.family_base_amount,new.alumno_id,new.periodo,new.modalidad_2027,new.estado,new.fecha_pago)
      is distinct from (old.family_payment_id,old.family_base_amount,old.alumno_id,old.periodo,old.modalidad_2027,old.estado,old.fecha_pago)
   then raise exception 'Identidad, modalidad y período familiar protegidos';end if;
   if (new.monto,new.metodo) is distinct from (old.monto,old.metodo)
     and not exists(select 1 from pr_finance_private.family_correction_authorizations_2027 a where a.family_id=old.family_payment_id and a.tx=txid_current())
   then raise exception 'Mensualidad familiar: requiere corrección conjunta de Dirección';end if;
 end if;
 if new.family_payment_id is not null then
   parent:=pr_finance_private.family_current_2027(new.family_payment_id);
   if parent is null then raise exception 'Vínculo familiar inválido';end if;
   select e.value into expected from jsonb_array_elements(parent->'members') as e(value) where e.value->>'id'=new.alumno_id;
   if not found or new.periodo is distinct from (parent->>'periodo')::date or new.fecha_pago is distinct from (parent->>'fecha_pago')::date or new.metodo is distinct from parent->>'method'
      or new.modalidad_2027 is distinct from expected->>'plan' or new.monto is distinct from (expected->>'amount')::numeric
      or new.family_base_amount is distinct from (expected->>'base')::numeric then raise exception 'Vínculo familiar inválido';end if;
 end if;
 return new;
end $$;
revoke all on function pr_finance_private.protect_family_due_2027() from public,anon,authenticated;
create trigger pr_family_due_protection_2027 before insert or update or delete on public.pr_mensualidades for each row execute function pr_finance_private.protect_family_due_2027();

create function pr_finance_private.protect_family_move_2027() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_family uuid; v_parent jsonb; v_expected jsonb;
begin
 if tg_op='INSERT' then
  if exists(select 1 from public.pr_mensualidades m where m.id=new.mensualidad_id and m.family_payment_id is not null) then raise exception 'Movimiento familiar: no se puede sumar otro cobro';end if; return new;
 end if;
 select m.family_payment_id into v_family from public.pr_mensualidades m where m.id=old.mensualidad_id;
 if v_family is not null then
   if tg_op='DELETE' then raise exception 'Movimiento familiar: requiere conciliación conjunta de Dirección';end if;
   if not exists(select 1 from pr_finance_private.family_correction_authorizations_2027 a where a.family_id=v_family and a.tx=txid_current()) then raise exception 'Movimiento familiar: requiere corrección conjunta de Dirección';end if;
   v_parent:=pr_finance_private.family_current_2027(v_family);
   select e.value into v_expected from jsonb_array_elements(v_parent->'members') as e(value) where e.value->>'id'=old.alumno_id;
   if not found or (to_jsonb(new)-'monto'-'metodo') is distinct from (to_jsonb(old)-'monto'-'metodo')
      or new.monto is distinct from (v_expected->>'amount')::numeric or new.metodo is distinct from v_parent->>'method'
   then raise exception 'Movimiento familiar: corrección inválida';end if;
   return new;
 end if;
 if tg_op='UPDATE' then
   if exists(select 1 from public.pr_mensualidades m where m.id=new.mensualidad_id and m.family_payment_id is not null) then raise exception 'Movimiento familiar: vínculo protegido';end if;return new;
 end if;
 return old;
end $$;
revoke all on function pr_finance_private.protect_family_move_2027() from public,anon,authenticated;
create trigger pr_family_move_protection_2027 before insert or update or delete on public.pr_tesoreria_movimientos for each row execute function pr_finance_private.protect_family_move_2027();

-- Validate after both legacy payment registrations and their final plan update.
create function pr_finance_private.assert_family_pair_2027(p_family uuid,p_total numeric,p_method text,p_fecha date) returns void
language plpgsql security definer set search_path='' as $$
declare due_count int; move_count int; paid_total numeric; all_moves int;
begin
 select count(*) into due_count from public.pr_mensualidades m where m.family_payment_id=p_family;
 select count(*) into all_moves from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id where m.family_payment_id=p_family;
 select count(*),coalesce(sum(v.monto),0) into move_count,paid_total
  from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id
 where m.family_payment_id=p_family and v.tipo='ingreso' and v.categoria='mensualidad'
  and v.alumno_id=m.alumno_id and v.monto=m.monto and v.metodo=p_method and m.metodo=p_method and v.fecha=p_fecha
  and m.estado='pagado';
 if due_count<>2 or move_count<>2 or all_moves<>2 or paid_total<>p_total then raise exception 'La acreditación familiar no concilia; se revirtieron ambos cobros';end if;
end $$;
revoke all on function pr_finance_private.assert_family_pair_2027(uuid,numeric,text,date) from public,anon,authenticated;
create function pr_finance_private.verify_family_pair_2027() returns trigger
language plpgsql security definer set search_path='' as $$
declare family uuid; current_snapshot jsonb;
begin
 family:=case when tg_table_name='family_payments_2027' then (to_jsonb(new)->>'id')::uuid else (to_jsonb(new)->>'family_id')::uuid end;
 current_snapshot:=pr_finance_private.family_current_2027(family);
 perform pr_finance_private.assert_family_pair_2027(family,(current_snapshot->>'total')::numeric,current_snapshot->>'method',(current_snapshot->>'fecha_pago')::date);
 return new;
end $$;
revoke all on function pr_finance_private.verify_family_pair_2027() from public,anon,authenticated;
create constraint trigger pr_family_pair_2027 after insert on pr_finance_private.family_payments_2027 deferrable initially deferred for each row execute function pr_finance_private.verify_family_pair_2027();
create constraint trigger pr_family_correction_pair_2027 after insert on pr_finance_private.family_corrections_2027 deferrable initially deferred for each row execute function pr_finance_private.verify_family_pair_2027();

create function public.pr_registrar_mensualidad_familiar_2027(
 p_request_id uuid,p_periodo date,p_fecha_pago date,p_metodo text,p_integrantes jsonb,p_motivo text,p_total_pagado numeric
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_actor uuid:=auth.uid(); v_today date:=timezone('America/Montevideo',now())::date; v_period date:=date_trunc('month',p_periodo)::date;
 v_members jsonb; v_id text; v_plan text; v_amount numeric; v_base numeric; v_expected_base numeric; v_item jsonb;
 v_due public.pr_mensualidades%rowtype; v_existing pr_finance_private.family_payments_2027%rowtype;
 v_total numeric:=0; v_discount numeric:=0; v_count int;
begin
 if v_actor is null or not public.puedo_gestionar_pagos() then raise exception 'Sin autorización';end if;
 if p_request_id is null or v_period is null or v_period<date '2027-01-01' or p_fecha_pago is null
   or p_fecha_pago<v_period or p_fecha_pago>=v_period+interval '1 month' or p_fecha_pago>v_today
   or (not public.pr_finance_is_director() and v_period<>date_trunc('month',v_today)::date)
   then raise exception 'Fecha o período no autorizado';end if;
 if p_metodo is null or p_metodo not in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro')
   or length(trim(coalesce(p_motivo,''))) not between 5 and 250
   or p_total_pagado is null or p_total_pagado<=0 or p_total_pagado>2000000 or p_total_pagado<>round(p_total_pagado,2)
   then raise exception 'Confirmá importe total, método y motivo del descuento';end if;
 if jsonb_typeof(p_integrantes) is distinct from 'array' or jsonb_array_length(p_integrantes)<>2 then raise exception 'Seleccioná exactamente dos integrantes';end if;
 foreach v_item in array array(select jsonb_array_elements(p_integrantes)) loop
   if jsonb_typeof(v_item) is distinct from 'object' or jsonb_typeof(v_item->'id') is distinct from 'string'
      or jsonb_typeof(v_item->'plan') is distinct from 'string' or jsonb_typeof(v_item->'base') is distinct from 'number'
      or jsonb_typeof(v_item->'amount') is distinct from 'number' then raise exception 'Integrante inválido';end if;
   v_id:=v_item->>'id';v_plan:=v_item->>'plan';v_base:=(v_item->>'base')::numeric;v_amount:=(v_item->>'amount')::numeric;
   if length(trim(v_id))=0 or v_plan not in ('standard','libre','vip') or v_base<=0 or v_base>1000000 or v_amount<=0 or v_amount>v_base
     or v_base<>round(v_base,2) or v_amount<>round(v_amount,2) then raise exception 'Revisá modalidad, importe base e importe final';end if;
   v_total:=v_total+v_amount;v_discount:=v_discount+(v_base-v_amount);
 end loop;
 if (p_integrantes->0->>'id')=(p_integrantes->1->>'id') then raise exception 'Los integrantes deben ser distintos';end if;
 if v_total<>p_total_pagado or v_discount<=0 then raise exception 'El total recibido debe coincidir con ambos importes y tener un descuento explícito';end if;
 select jsonb_agg(jsonb_build_object('id',e.value->>'id','plan',e.value->>'plan','base',(e.value->>'base')::numeric,'amount',(e.value->>'amount')::numeric) order by e.value->>'id')
 into v_members from jsonb_array_elements(p_integrantes) as e(value);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pr-family-2027:'||p_request_id::text,0));
 select * into v_existing from pr_finance_private.family_payments_2027 where id=p_request_id;
 if found then
   if (v_existing.actor,v_existing.periodo,v_existing.fecha_pago,v_existing.metodo,v_existing.motivo,v_existing.members,v_existing.total)
      is distinct from (v_actor,v_period,p_fecha_pago,p_metodo,trim(p_motivo),v_members,p_total_pagado)
   then raise exception 'Solicitud ya utilizada con otros datos';end if;
   return jsonb_build_object('ok',true,'family_payment_id',p_request_id,'total',v_total,'count',2,'duplicate',true);
 end if;
 -- Lock existing unpaid dues in stable order; legacy individual credit also locks the due first.
 perform 1 from public.pr_mensualidades m where m.periodo=v_period and m.alumno_id in (v_members->0->>'id',v_members->1->>'id') order by m.alumno_id for update;
 get diagnostics v_count=row_count;
 if v_count<>2 then raise exception 'Faltan mensualidades pendientes; actualizá Tesorería';end if;
 -- Validate both before writing anything.
 for v_item in select e.value from jsonb_array_elements(v_members) as e(value) loop
   v_id:=v_item->>'id';v_plan:=v_item->>'plan';v_base:=(v_item->>'base')::numeric;
   if not pr_finance_private.family_eligible_2027(v_id,v_today) then raise exception 'Una ficha no es de un adulto habilitado con cuenta vinculada';end if;
   select * into strict v_due from public.pr_mensualidades m where m.alumno_id=v_id and m.periodo=v_period;
   if v_due.estado not in ('pendiente','vencido') or v_due.fecha_pago is not null or v_due.family_payment_id is not null
   or exists(select 1 from public.pr_tesoreria_movimientos v where v.mensualidad_id=v_due.id and v.tipo='ingreso') then
     raise exception 'Una mensualidad ya se encuentra cubierta; no se generó ningún cobro';end if;
   if (v_due.modalidad_2027 is not null and v_due.modalidad_2027<>v_plan) or exists(select 1 from pr_membership_choice_private.requests r where r.profile_id=v_id and r.periodo=v_period and r.plan<>v_plan) then raise exception 'La modalidad registrada cambió; actualizá Tesorería';end if;
   v_expected_base:=case v_plan when 'standard' then v_due.monto when 'libre' then 2000 when 'vip' then 2200 end;
   if v_base is distinct from v_expected_base then raise exception 'Cambió el importe base; actualizá Tesorería antes de confirmar';end if;
 end loop;
 insert into pr_finance_private.family_payments_2027(id,actor,periodo,fecha_pago,metodo,motivo,members,total)
 values(p_request_id,v_actor,v_period,p_fecha_pago,p_metodo,trim(p_motivo),v_members,p_total_pagado);
 for v_item in select e.value from jsonb_array_elements(v_members) as e(value) loop
   v_id:=v_item->>'id';v_plan:=v_item->>'plan';v_base:=(v_item->>'base')::numeric;v_amount:=(v_item->>'amount')::numeric;
   -- Existing legacy function creates the authoritative movement, paid row and profile access.
   -- Clear a pending plan only inside this locked transaction to accommodate a discounted fixed-price plan.
   update public.pr_mensualidades set modalidad_2027=null where alumno_id=v_id and periodo=v_period;
   perform public.pr_registrar_mensualidad(v_id,v_period,v_amount,p_fecha_pago,p_metodo,'Núcleo familiar · descuento confirmado',null,null);
   update public.pr_mensualidades set modalidad_2027=v_plan,family_payment_id=p_request_id,family_base_amount=v_base
   where alumno_id=v_id and periodo=v_period and estado='pagado';
   if not found then raise exception 'No se pudo acreditar el núcleo familiar; ambos pagos revertidos';end if;
 end loop;
 return jsonb_build_object('ok',true,'family_payment_id',p_request_id,'total',v_total,'count',2,'duplicate',false);
end $$;
revoke all on function public.pr_registrar_mensualidad_familiar_2027(uuid,date,date,text,jsonb,text,numeric) from public,anon,authenticated;
grant execute on function public.pr_registrar_mensualidad_familiar_2027(uuid,date,date,text,jsonb,text,numeric) to authenticated;

-- Director-only detail and correction. No new collection, only exact paired reconciliation.
create function public.pr_finance_family_correction_detail_2027(p_mensualidad_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare family uuid; v_snapshot jsonb; v_members jsonb;
begin
 if auth.uid() is null or not public.pr_finance_is_director() then raise exception 'Solo dirección';end if;
 select family_payment_id into family from public.pr_mensualidades where id=p_mensualidad_id and estado='pagado';
 if family is null then return null;end if;
 v_snapshot:=pr_finance_private.family_current_2027(family);
 select jsonb_agg(e.value||jsonb_build_object('name',concat_ws(' ',p.nombre,p.apellido)) order by e.value->>'id') into v_members
 from jsonb_array_elements(v_snapshot->'members') as e(value) join public.profiles p on p.id=e.value->>'id';
 return v_snapshot||jsonb_build_object('members',v_members);
end $$;
revoke all on function public.pr_finance_family_correction_detail_2027(uuid) from public,anon,authenticated;
grant execute on function public.pr_finance_family_correction_detail_2027(uuid) to authenticated;

create function public.pr_finance_correct_family_2027(
 p_request_id uuid,p_family_id uuid,p_revision int,p_amounts jsonb,p_total numeric,p_metodo text,p_motivo text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_actor uuid:=auth.uid();v_snapshot jsonb;v_before jsonb;v_after jsonb:='[]'::jsonb;v_canonical jsonb;
 v_item jsonb;v_expected jsonb;v_id text;v_amount numeric;v_total numeric:=0;v_count int;
 v_due public.pr_mensualidades%rowtype;v_mov public.pr_tesoreria_movimientos%rowtype;v_existing pr_finance_private.family_corrections_2027%rowtype;
begin
 if v_actor is null or not public.pr_finance_is_director() then raise exception 'Solo dirección puede corregir un pago familiar';end if;
 if p_request_id is null or p_family_id is null or p_revision is null or p_revision<0 or p_total is null or p_total<=0 or p_total>2000000 or p_total<>round(p_total,2)
  or p_metodo is null or p_metodo not in ('Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro')
  or length(trim(coalesce(p_motivo,''))) not between 5 and 250 then raise exception 'Completá la corrección familiar';end if;
 if jsonb_typeof(p_amounts) is distinct from 'array' or jsonb_array_length(p_amounts)<>2 then raise exception 'Se requieren exactamente los dos integrantes';end if;
 for v_item in select e.value from jsonb_array_elements(p_amounts) as e(value) loop
  if jsonb_typeof(v_item) is distinct from 'object' or jsonb_typeof(v_item->'id') is distinct from 'string' or jsonb_typeof(v_item->'amount') is distinct from 'number'
   then raise exception 'Importe inválido';end if;
  v_amount:=(v_item->>'amount')::numeric;
  if v_amount<=0 or v_amount>1000000 or v_amount<>round(v_amount,2) then raise exception 'Importe inválido';end if;
  v_total:=v_total+v_amount;
 end loop;
 if (p_amounts->0->>'id')=(p_amounts->1->>'id') or v_total<>p_total then raise exception 'Importes no conciliados';end if;
 select jsonb_agg(jsonb_build_object('id',e.value->>'id','amount',(e.value->>'amount')::numeric) order by e.value->>'id') into v_canonical
 from jsonb_array_elements(p_amounts) as e(value);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pr-family-correction:'||p_request_id::text,0));
 select * into v_existing from pr_finance_private.family_corrections_2027 where id=p_request_id;
 if found then
  if (v_existing.actor,v_existing.family_id,v_existing.revision,v_existing.new_total,v_existing.new_method,v_existing.motivo)
   is distinct from (v_actor,p_family_id,p_revision+1,p_total,p_metodo,trim(p_motivo))
  or v_canonical is distinct from (select jsonb_agg(jsonb_build_object('id',e.value->>'id','amount',(e.value->>'amount')::numeric) order by e.value->>'id') from jsonb_array_elements(v_existing.new_members) as e(value))
  then raise exception 'Solicitud ya utilizada con otros datos';end if;
  return jsonb_build_object('ok',true,'family_payment_id',p_family_id,'revision',v_existing.revision,'duplicate',true);
 end if;
 perform 1 from pr_finance_private.family_payments_2027 where id=p_family_id for update;
 if not found then raise exception 'Pago familiar no encontrado';end if;
 v_snapshot:=pr_finance_private.family_current_2027(p_family_id);
 if p_revision<>(v_snapshot->>'revision')::int then raise exception 'El pago familiar cambió. Actualizá antes de corregir';end if;
 v_before:=v_snapshot->'members';
 perform 1 from public.pr_mensualidades m where m.family_payment_id=p_family_id order by m.alumno_id for update;
 get diagnostics v_count=row_count;
 if v_count<>2 then raise exception 'Vínculo familiar incompleto; no se modificó nada';end if;
 perform pr_finance_private.assert_family_pair_2027(p_family_id,(v_snapshot->>'total')::numeric,v_snapshot->>'method',(v_snapshot->>'fecha_pago')::date);
 for v_item in select e.value from jsonb_array_elements(v_canonical) as e(value) loop
  v_id:=v_item->>'id';v_amount:=(v_item->>'amount')::numeric;
  select e.value into v_expected from jsonb_array_elements(v_before) as e(value) where e.value->>'id'=v_id;
  if not found or v_amount>(v_expected->>'base')::numeric then raise exception 'Integrante o importe no autorizado';end if;
  v_after:=v_after||jsonb_build_array(v_expected||jsonb_build_object('amount',v_amount));
 end loop;
 if v_after=v_before and p_metodo=v_snapshot->>'method' then raise exception 'No hay cambios en la acreditación familiar';end if;
 insert into pr_finance_private.family_corrections_2027(id,family_id,revision,actor,old_members,new_members,old_method,new_method,old_total,new_total,motivo)
 values(p_request_id,p_family_id,p_revision+1,v_actor,v_before,v_after,v_snapshot->>'method',p_metodo,(v_snapshot->>'total')::numeric,p_total,trim(p_motivo));
 insert into pr_finance_private.family_correction_authorizations_2027(family_id,tx,correction_id) values(p_family_id,txid_current(),p_request_id);
 for v_item in select e.value from jsonb_array_elements(v_after) as e(value) loop
  v_id:=v_item->>'id';v_amount:=(v_item->>'amount')::numeric;
  select * into strict v_due from public.pr_mensualidades where family_payment_id=p_family_id and alumno_id=v_id and estado='pagado';
  select * into strict v_mov from public.pr_tesoreria_movimientos v where v.mensualidad_id=v_due.id and v.tipo='ingreso' and v.categoria='mensualidad' for update;
  if (v_due.monto,v_due.metodo) is distinct from (v_amount,p_metodo) then
   insert into public.pr_tesoreria_correcciones(mensualidad_id,movimiento_id,monto_anterior,monto_nuevo,metodo_anterior,metodo_nuevo,motivo,corregido_por)
   values(v_due.id,v_mov.id,v_mov.monto,v_amount,v_mov.metodo,p_metodo,'Núcleo familiar · '||trim(p_motivo),v_actor);
   update public.pr_mensualidades set monto=v_amount,metodo=p_metodo,updated_at=now() where id=v_due.id;
   update public.pr_tesoreria_movimientos set monto=v_amount,metodo=p_metodo where id=v_mov.id;
  end if;
 end loop;
 perform pr_finance_private.assert_family_pair_2027(p_family_id,p_total,p_metodo,(v_snapshot->>'fecha_pago')::date);
 delete from pr_finance_private.family_correction_authorizations_2027 where family_id=p_family_id and tx=txid_current();
 return jsonb_build_object('ok',true,'family_payment_id',p_family_id,'revision',p_revision+1,'duplicate',false);
end $$;
revoke all on function public.pr_finance_correct_family_2027(uuid,uuid,int,jsonb,numeric,text,text) from public,anon,authenticated;
grant execute on function public.pr_finance_correct_family_2027(uuid,uuid,int,jsonb,numeric,text,text) to authenticated;


-- Preserve existing service-only ACL and capture/recipient verification. Each member sees only their own amount, plan and discount; partner information never leaves the private finance schema.
CREATE OR REPLACE FUNCTION public.pr_mail_2027_capture_receipt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.pr_mensualidades%rowtype;
begin
 if tg_op='UPDATE' then
  if old.estado is not distinct from new.estado and old.modalidad_2027 is not distinct from new.modalidad_2027 then return new;end if;
 end if;
 if not exists(select 1 from public.pr_mail_2027_config where singleton and capture_payments and (receipt_scope_profile_id is null or receipt_scope_profile_id=new.alumno_id)) then return new; end if;
 select * into m from public.pr_mensualidades where id=new.id;
 if not found then return new;end if;
 if m.estado='pagado' and m.modalidad_2027 in ('standard','libre','vip')
  and m.periodo>=date '2027-01-01' and extract(day from m.periodo)=1 and m.fecha_pago is not null and m.monto>0 and m.monto<=1000000
  and ((m.family_payment_id is null and m.family_base_amount is null and
        (m.modalidad_2027='standard' or (m.modalidad_2027='libre' and m.monto=2000) or (m.modalidad_2027='vip' and m.monto=2200)))
      or (m.family_payment_id is not null and m.family_base_amount is not null and m.monto<=m.family_base_amount
          and (m.modalidad_2027='standard' or (m.modalidad_2027='libre' and m.family_base_amount=2000) or (m.modalidad_2027='vip' and m.family_base_amount=2200))))
 then
 insert into public.pr_mail_2027_outbox(kind,profile_id,period,source) values('receipt',m.alumno_id,m.periodo,jsonb_build_object('payment_id',m.id,'estado',m.estado,'modalidad_2027',m.modalidad_2027,'periodo',m.periodo,'monto',m.monto,'fecha_pago',m.fecha_pago,'family_payment_id',m.family_payment_id,'family_base_amount',m.family_base_amount))
 on conflict(kind,profile_id,period) do nothing;
 end if;return new;
end $function$;
CREATE OR REPLACE FUNCTION public.pr_mail_2027_receipt_source(p_id uuid, p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j public.pr_mail_2027_outbox%rowtype; m public.pr_mensualidades%rowtype; p public.profiles%rowtype; recipient text; club boolean; chips boolean;
begin
 select o.* into j from public.pr_mail_2027_outbox o join public.pr_mail_2027_config c on c.singleton and c.receipt_delivery_enabled and (c.receipt_scope_profile_id is null or c.receipt_scope_profile_id=o.profile_id)
 where o.id=p_id and o.kind='receipt' and o.state='leased' and o.lease_token=p_token and o.lease_until>now();
 if not found then return jsonb_build_object('status','blocked');end if;
 select * into m from public.pr_mensualidades where id=(j.source->>'payment_id')::uuid and alumno_id=j.profile_id and periodo=j.period and estado='pagado';
 if not found then return jsonb_build_object('status','blocked');end if;
 select * into p from public.profiles where id=j.profile_id and role='alumno' and auth_user_id is not null;
 if not found then return jsonb_build_object('status','blocked');end if;
 if exists(select 1 from public.pr_kids_children where treasury_profile_id=p.id) or (select count(*) from public.profiles where auth_user_id=p.auth_user_id)<>1 then return jsonb_build_object('status','blocked');end if;
 select u.email into recipient from auth.users u where u.id=p.auth_user_id and u.email_confirmed_at is not null and lower(trim(u.email))=lower(trim(p.email))
 and (select count(*) from public.profiles x where lower(trim(x.email))=lower(trim(u.email)))=1;
 if recipient is null then
 select c.email into recipient from public.pr_mail_2027_contacts c where c.profile_id=p.id and c.auth_user_id=p.auth_user_id and c.email=lower(trim(p.email)) and (select count(*) from public.profiles x where lower(trim(x.email))=c.email)=1;
 end if;
 if recipient is null or length(recipient)>254 or recipient ~* '(@usuarios[.]puntarollers[.]app$|[.](invalid|test|example|local)$)' then return jsonb_build_object('status','contact_unverified');end if;
 select coalesce(p.prcard_activa,false) and (select count(*) from public.prcard_membership_links where profile_id=p.id)=1
 and exists(select 1 from public.prcard_membership_links where profile_id=p.id and review_status='verified' and lower(card_status)='active' and (expires_date is null or expires_date>=(now() at time zone 'America/Montevideo')::date))
 and exists(select 1 from public.pr_smart_pass_credentials c join public.pr_check_ids i on i.id=c.identity_id where i.profile_id=p.id and i.child_id is null and i.enabled and c.active and c.revoked_at is null)
 into club;
 select exists(select 1 from public.pr_check_ids i join public.pr_setup_2027 s on s.identity_id=i.id where i.profile_id=p.id and i.child_id is null and i.enabled and s.delivered_at is not null and
 (select count(*) from public.pr_setup_2027_slots ss join public.pr_track_items t on t.id=ss.item_id and t.alumno_id=p.id and t.estado='active' join public.pr_track_tags g on g.id=ss.tag_id and g.item_id=t.id and g.estado='active' where ss.identity_id=i.id and ss.programmed_at is not null)=2) into chips;
 return jsonb_build_object('status','ok','verified',true,'profile_id',p.id,'email',recipient,'nombre',p.nombre,'club_active',club,'chips_delivered',chips,'payment',jsonb_build_object('payment_id',m.id,'estado',m.estado,'modalidad_2027',m.modalidad_2027,'periodo',m.periodo,'monto',m.monto,'fecha_pago',m.fecha_pago,'family_payment_id',m.family_payment_id,'family_base_amount',m.family_base_amount));
end $function$;

-- Existing staff/operator mask preserved; the family marker and base are limited to amounts already visible under the same per-row rights. Never expose partner or pair id.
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
'dues',(select coalesce(jsonb_agg(jsonb_build_object('id',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.id else null end,'alumno_id',m.alumno_id,'estado',case when m.estado='acuerdo' or (m.estado='pagado' and m.metodo is distinct from 'Transferencia Lucía') then 'cubierta' else m.estado end,'monto',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.monto else null end,'metodo',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.metodo else null end,'vencimiento',m.vencimiento,'fecha_pago',case when m.estado='pagado' and m.metodo='Transferencia Lucía' then m.fecha_pago else null end,'modalidad_2027',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.modalidad_2027 else null end, 'is_family',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.family_payment_id is not null else null end,'family_base_amount',case when m.estado in ('pendiente','vencido') or (m.estado='pagado' and m.metodo='Transferencia Lucía') then m.family_base_amount else null end)), '[]'::jsonb) from public.pr_mensualidades m where m.periodo=v_period),
'claudio',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Claudio' and v.fecha>=v_period and v.fecha<v_end),
'lucia',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end),
 'total',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end),
 'otros',(select coalesce(sum(v.monto),0) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.fecha>=v_period and v.fecha<v_end and v.metodo is distinct from 'Transferencia Claudio' and v.metodo is distinct from 'Transferencia Lucía'),
 'own_payments',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'alumno_id',v.alumno_id,'monto',v.monto,'fecha',v.fecha,'metodo',v.metodo,'registrado_por_nombre',v.registrado_por_nombre) order by v.fecha desc),'[]'::jsonb) from public.pr_tesoreria_movimientos v join public.pr_mensualidades m on m.id=v.mensualidad_id and m.estado='pagado' where v.tipo='ingreso' and v.categoria='mensualidad' and v.metodo='Transferencia Lucía' and v.fecha>=v_period and v.fecha<v_end));
end $function$;
-- Own profile scopes and membership choice guards remain exactly as deployed; only own individual family marker/base projected.
CREATE OR REPLACE FUNCTION public.pr_membership_choice_2027()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_today date:=(now() at time zone 'America/Montevideo')::date;
 v_period date:=date_trunc('month',v_today::timestamp)::date;
 v_profile text; m public.pr_mensualidades%rowtype; r pr_membership_choice_private.requests%rowtype;
begin
 v_profile:=pr_membership_choice_private.eligible_profile();
 if v_profile is null or v_period<date '2027-01-01' then return null;end if;
 select * into m from public.pr_mensualidades where alumno_id=v_profile and periodo=v_period;
 select * into r from pr_membership_choice_private.requests where profile_id=v_profile and periodo=v_period;
 return jsonb_build_object('eligible',true,'profile_id',v_profile,'periodo',v_period,'today',v_today,
 'can_request',m.id is null or (m.estado in ('pendiente','vencido') and m.fecha_pago is null),
 'due',case when m.id is null then null else jsonb_build_object(
  'periodo',m.periodo,'estado',m.estado,'vencimiento',m.vencimiento,'gracia_hasta',m.gracia_hasta,
  'fecha_pago',m.fecha_pago,'monto',m.monto,'modalidad_2027',m.modalidad_2027,'is_family',m.family_payment_id is not null,'family_base_amount',m.family_base_amount) end,
 'request',case when r.profile_id is null then null else pr_membership_choice_private.request_json(r) end,
 'turns',coalesce((select jsonb_agg(pr_membership_choice_private.schedule_json(s) order by s.weekday,s.start_time)
  from public.pr_check_schedule s where s.enabled and s.audience<>'kids' and s.weekday in(1,3,6)
   and s.effective_from<(v_period+interval '1 month')::date),'[]'::jsonb),
 'assigned',coalesce((select jsonb_agg(pr_membership_choice_private.schedule_json(s) order by s.weekday,s.start_time)
  from public.pr_check_turn_memberships t join public.pr_check_schedule s on s.id=t.schedule_id
  where t.subject_key='p:'||v_profile and t.profile_id=v_profile and t.child_id is null
   and s.enabled and s.audience<>'kids' and s.weekday in(1,3,6)
   and s.effective_from<(v_period+interval '1 month')::date),'[]'::jsonb)
 );
end $function$;
CREATE OR REPLACE FUNCTION public.pr_january_membership_notice()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'eligible', true,
    'profile_id', p.id,
    'periodo', date '2027-01-01',
    'today', local_clock.today,
    'due', case when m.id is null then null else jsonb_build_object(
      'periodo', m.periodo, 'estado', m.estado, 'vencimiento', m.vencimiento,
      'gracia_hasta', m.gracia_hasta, 'fecha_pago', m.fecha_pago, 'monto', m.monto,
      'modalidad_2027', m.modalidad_2027,'is_family',m.family_payment_id is not null,'family_base_amount',m.family_base_amount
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
commit;
