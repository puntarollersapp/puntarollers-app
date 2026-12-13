-- Optional outbound link, only on the existing founder-private preview.
alter table public.pr_roller_clips_preview
  add column clip_url text,
  add constraint pr_rc_preview_https_link check (
    clip_url is null or (
      char_length(clip_url) <= 500 and position(chr(92) in clip_url) = 0
      and clip_url ~ '^https://([a-z0-9]+([a-z0-9-]*[a-z0-9])?[.])+[a-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
    )
  );
grant insert(clip_url) on public.pr_roller_clips_preview to authenticated;
