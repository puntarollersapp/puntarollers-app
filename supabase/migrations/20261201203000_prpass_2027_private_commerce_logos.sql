-- Private commercial artwork, independent of student images.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('prpass-commerce-logos','prpass-commerce-logos',false,1048576,array['image/png']);
create policy prpass_logos_deny_client_select on storage.objects as restrictive for select to anon,authenticated using (bucket_id<>'prpass-commerce-logos');
create policy prpass_logos_deny_client_insert on storage.objects as restrictive for insert to anon,authenticated with check (bucket_id<>'prpass-commerce-logos');
create policy prpass_logos_deny_client_update on storage.objects as restrictive for update to anon,authenticated using (bucket_id<>'prpass-commerce-logos') with check(bucket_id<>'prpass-commerce-logos');
create policy prpass_logos_deny_client_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'prpass-commerce-logos');
alter table public.prpass_commerce_benefits add column logo_path text check(logo_path is null or logo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.png$');
create or replace function public.prpass_catalog() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'commerce',c.name,'title',b.title,'description',b.description,'category',b.category,'logo',b.logo_url,'logo_path',m.logo_path,'until',m.valid_until) order by b.featured desc,b.sort_order,b.id),'[]'::jsonb)
 from public.prcard_benefits b join public.prpass_commerce_benefits m on m.benefit_id=b.id join public.prpass_commerce_access c on c.id=m.commerce_id
 where (select catalog_enabled from public.prpass_config where singleton)
 and b.active and m.public_visible and m.public_reviewed_at is not null and c.state='enabled'
 and (m.valid_from is null or m.valid_from<=(now() at time zone 'America/Montevideo')::date)
 and (m.valid_until is null or m.valid_until>=(now() at time zone 'America/Montevideo')::date)
 and (b.valid_until_label is null or m.valid_until is not null);
$$;
revoke all on function public.prpass_catalog() from public,anon,authenticated;
grant execute on function public.prpass_catalog() to service_role;
create function public.prpass_admin_logo(p_actor uuid,p_commerce uuid,p_benefit bigint,p_path text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare old_path text;
begin
 if not exists(select 1 from public.profiles where auth_user_id=p_actor and role='admin' and acceso_habilitado is distinct from false) then return jsonb_build_object('status','denied'); end if;
 if p_path is null or p_path !~ ('^'||p_commerce::text||'/[0-9a-f-]{36}\.png$') then return jsonb_build_object('status','invalid'); end if;
 perform 1 from public.prpass_commerce_access where id=p_commerce and state<>'retired' for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 select logo_path into old_path from public.prpass_commerce_benefits where commerce_id=p_commerce and benefit_id=p_benefit for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 update public.prpass_commerce_benefits set logo_path=p_path,public_visible=false,public_reviewed_at=null where commerce_id=p_commerce and benefit_id=p_benefit;
 return jsonb_build_object('status','ok','old_path',old_path);
end;
$$;
revoke all on function public.prpass_admin_logo(uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.prpass_admin_logo(uuid,uuid,bigint,text) to service_role;
