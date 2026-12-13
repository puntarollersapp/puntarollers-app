-- Member-facing benefit art can contain the student-only coupon. Do not put it in the public news bucket.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('pr-december-news-art','pr-december-news-art',false,500000,array['image/webp'])
on conflict(id) do nothing;

create policy pr_december_news_member_art on storage.objects
for select to authenticated using (
  bucket_id='pr-december-news-art'
  and name in ('cultura-slide/logo.webp','cultura-slide/powerslide-preventa.webp')
  and auth.uid() is not null
);
create policy pr_december_news_no_broad_access on storage.objects as restrictive
for select to public using (
  bucket_id<>'pr-december-news-art' or (
    auth.uid() is not null
    and name in ('cultura-slide/logo.webp','cultura-slide/powerslide-preventa.webp')
  )
);
