-- Revoke public review when displayed content changes, preserving catalog and old member screens.
create function public.prpass_invalidate_review() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if (old.commerce,old.title,old.description,old.category,old.logo_url,old.valid_until_label) is distinct from (new.commerce,new.title,new.description,new.category,new.logo_url,new.valid_until_label) then
   update public.prpass_commerce_benefits set public_visible=false,public_reviewed_at=null where benefit_id=new.id;
 end if;
 return new;
end;
$$;
revoke all on function public.prpass_invalidate_review() from public,anon,authenticated;
grant execute on function public.prpass_invalidate_review() to service_role;
create trigger prpass_invalidate_review_after_benefit_change after update of commerce,title,description,category,logo_url,valid_until_label on public.prcard_benefits for each row execute function public.prpass_invalidate_review();
-- New benefits start inactive and unpublished, with no duplicate catalog.
create function public.prpass_admin_create_benefit(p_actor uuid,p_commerce uuid,p_title text,p_description text,p_category text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare merchant public.prpass_commerce_access%rowtype; new_id bigint;
begin
 if not exists(select 1 from public.profiles where auth_user_id=p_actor and role='admin' and acceso_habilitado is distinct from false) then return jsonb_build_object('status','denied'); end if;
 if p_title is null or length(trim(p_title)) not between 1 and 200 or length(coalesce(p_description,''))>2000 or length(coalesce(p_category,''))>120 then return jsonb_build_object('status','invalid'); end if;
 select * into merchant from public.prpass_commerce_access where id=p_commerce for update;
 if not found or merchant.state='retired' then return jsonb_build_object('status','invalid'); end if;
 insert into public.prcard_benefits(commerce,title,description,category,active)
 values(merchant.name,trim(p_title),nullif(trim(p_description),''),nullif(trim(p_category),''),false) returning id into new_id;
 insert into public.prpass_commerce_benefits(benefit_id,commerce_id) values(new_id,merchant.id);
 return jsonb_build_object('status','ok','benefit_id',new_id);
end;
$$;
revoke all on function public.prpass_admin_create_benefit(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.prpass_admin_create_benefit(uuid,uuid,text,text,text) to service_role;
