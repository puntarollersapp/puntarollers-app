-- Director-only pending count and reversible test archive. Real cash data is not deleted.
begin;
alter table pr_coupon27_private.cards
 add column archived_at timestamptz,
 add column archived_by text,
 add column archive_reason text;
alter table pr_coupon27_private.cards add constraint coupon27_archive_metadata check((archived_at is null and archived_by is null and archive_reason is null) or (archived_at is not null and archived_by is not null and archive_reason is not null and disabled));

create function public.pr_coupon27_pending_count() returns integer language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.pr_finance_role(),'')<>'director' then raise exception 'No autorizado';end if;
 return (select count(*)::int from pr_coupon27_private.cards where approved_at is null and not disabled and archived_at is null);
end $$;
create or replace function public.pr_coupon27_admin_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.pr_finance_role(),'') not in ('director','operator') then raise exception 'No autorizado';end if;
 return coalesce((select jsonb_agg(pr_coupon27_private.snapshot(c.id,false)||jsonb_build_object('phone',c.phone,'guardian',c.guardian) order by (c.approved_at is null) desc,c.created_at desc) from pr_coupon27_private.cards c where c.archived_at is null),'[]'::jsonb);
end $$;
create function public.pr_coupon27_archive_test(p_card uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
declare v pr_coupon27_private.cards%rowtype; p pr_coupon27_private.packs%rowtype; actor text; matches integer; m public.pr_tesoreria_movimientos%rowtype;
begin
 if coalesce(public.pr_finance_role(),'')<>'director' then raise exception 'Solo dirección puede anular una prueba';end if;
 if p_reason is null or length(trim(p_reason)) not between 10 and 200 then raise exception 'Indicá el motivo de anulación';end if;
 select * into v from pr_coupon27_private.cards where id=p_card for update;
 if not found then raise exception 'Inscripción no encontrada';end if;
 if v.archived_at is not null then return true;end if;
 -- Deliberate scope: only explicitly labeled test enrollments, never students with actual scans.
 if lower(v.full_name) !~ '(^|[^[:alnum:]])(prueba|test|qa)([^[:alnum:]]|$)' or exists(select 1 from pr_coupon27_private.stamps where card_id=v.id) then raise exception 'Solo se pueden anular altas de prueba sin sellos';end if;
 select count(*) into matches from pr_coupon27_private.packs where card_id=v.id;
 if matches>1 then raise exception 'La prueba tiene más de un pago; revisar manualmente';end if;
 if matches=1 then
  select * into p from pr_coupon27_private.packs where card_id=v.id for update;
  select * into m from public.pr_tesoreria_movimientos where id=p.movement_id for update;
  if not found or m.tipo<>'ingreso' or m.categoria<>'cuponera' or m.alumno_id is not null or m.mensualidad_id is not null or m.monto<>p.amount or exists(select 1 from public.pr_tesoreria_correcciones where movimiento_id=m.id) then raise exception 'Asiento no es una prueba aislada; no se modificó';end if;
  -- Pack retains original amount and movement id; the financial audit trigger retains the old row.
  -- No physical DELETE, no fictional expense; the invalid test cannot affect either revenue or cash.
  update public.pr_tesoreria_movimientos set monto=0,categoria='cuponera_anulada',observacion=concat_ws(' · ',observacion,'ANULADO: alta de prueba sin cobro real. Importe original: '||p.amount::text||'. Motivo: '||trim(p_reason)) where id=m.id;
 end if;
 select id into actor from public.profiles where auth_user_id=auth.uid() limit 1;
 update pr_coupon27_private.cards set disabled=true,archived_at=now(),archived_by=actor,archive_reason=trim(p_reason) where id=v.id;
 return true;
end $$;
revoke all on function public.pr_coupon27_pending_count(),public.pr_coupon27_archive_test(uuid,text) from public,anon,authenticated;
grant execute on function public.pr_coupon27_pending_count(),public.pr_coupon27_archive_test(uuid,text) to authenticated;
commit;
