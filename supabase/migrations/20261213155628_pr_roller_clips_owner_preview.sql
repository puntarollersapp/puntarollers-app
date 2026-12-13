-- Roller Clips: isolated, founder-only rehearsal; no community posts or notices.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('pr-roller-clips-preview','pr-roller-clips-preview',false,26214400,array['video/mp4','video/webm'])
on conflict (id) do nothing;
do $$
begin
  if not exists (select 1 from storage.buckets where id='pr-roller-clips-preview' and public=false and file_size_limit=26214400 and allowed_mime_types=array['video/mp4','video/webm']) then
    raise exception 'Roller Clips preview bucket does not have the expected private limits';
  end if;
end $$;

create policy pr_rc_preview_isolation on storage.objects as restrictive for all to public
using (
  bucket_id <> 'pr-roller-clips-preview' or ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and split_part(name,'/',1)=(select auth.uid())::text)
)
with check (
  bucket_id <> 'pr-roller-clips-preview' or ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and split_part(name,'/',1)=(select auth.uid())::text)
);
create policy pr_rc_preview_object_read on storage.objects for select to authenticated
using (bucket_id='pr-roller-clips-preview' and (select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](mp4|webm)$');
create policy pr_rc_preview_object_create on storage.objects for insert to authenticated
with check (bucket_id='pr-roller-clips-preview' and (select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](mp4|webm)$');

create table public.pr_roller_clips_preview(
  id uuid primary key,
  author_user_id uuid not null default auth.uid(),
  media_path text not null unique,
  caption text not null check (char_length(btrim(caption)) between 1 and 180),
  reaction text check(reaction in ('heart','fire','skate','clap')),
  created_at timestamptz not null default now(),
  check(media_path in (author_user_id::text||'/'||id::text||'.mp4',author_user_id::text||'/'||id::text||'.webm'))
);
alter table public.pr_roller_clips_preview enable row level security;
revoke all on public.pr_roller_clips_preview from public, anon, authenticated;
grant select,insert(id,media_path,caption),update(reaction) on public.pr_roller_clips_preview to authenticated;
create policy pr_rc_preview_read on public.pr_roller_clips_preview for select to authenticated
using ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid()));
create policy pr_rc_preview_create on public.pr_roller_clips_preview for insert to authenticated
with check (
  (select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid()) and exists(
    select 1 from storage.objects o
    where o.bucket_id='pr-roller-clips-preview' and o.name=media_path
      and o.metadata->>'mimetype' in ('video/mp4','video/webm')
      and case when o.metadata->>'size' ~ '^[0-9]{1,9}$' then (o.metadata->>'size')::integer between 1 and 26214400 else false end
  )
);
create policy pr_rc_preview_react on public.pr_roller_clips_preview for update to authenticated
using ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid()))
with check ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid()));

create table public.pr_roller_clips_preview_comments(
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.pr_roller_clips_preview(id) on delete restrict,
  author_user_id uuid not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 800),
  created_at timestamptz not null default now()
);
create index pr_rc_preview_comments_clip on public.pr_roller_clips_preview_comments(clip_id,created_at);
alter table public.pr_roller_clips_preview_comments enable row level security;
revoke all on public.pr_roller_clips_preview_comments from public, anon, authenticated;
grant select,insert(clip_id,body) on public.pr_roller_clips_preview_comments to authenticated;
create policy pr_rc_preview_comment_read on public.pr_roller_clips_preview_comments for select to authenticated
using ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid()));
create policy pr_rc_preview_comment_create on public.pr_roller_clips_preview_comments for insert to authenticated
with check ((select auth.uid()) = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'::uuid and author_user_id=(select auth.uid())
  and exists(select 1 from public.pr_roller_clips_preview c where c.id=clip_id and c.author_user_id=(select auth.uid())));
