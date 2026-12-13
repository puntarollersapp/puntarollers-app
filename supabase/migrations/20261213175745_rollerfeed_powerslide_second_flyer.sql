alter policy pr_december_news_member_art on storage.objects using (
 bucket_id='pr-december-news-art' and name in ('cultura-slide/logo.webp','cultura-slide/powerslide-preventa.webp','cultura-slide/powerslide-fin-preventa.webp')
 and auth.uid() is not null
);
alter policy pr_december_news_no_broad_access on storage.objects using (
 bucket_id<>'pr-december-news-art' or (auth.uid() is not null and name in ('cultura-slide/logo.webp','cultura-slide/powerslide-preventa.webp','cultura-slide/powerslide-fin-preventa.webp'))
);
