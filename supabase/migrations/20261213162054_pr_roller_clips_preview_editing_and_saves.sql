-- Extend only the authenticated, private Roller Clips rehearsal.
alter table public.pr_roller_clips_preview
  add column author_brand text not null default 'claudio' check(author_brand in ('claudio','punta_rollers')),
  add column overlay_text text not null default '' check(char_length(overlay_text)<=110),
  add column overlay_font text not null default 'impact' check(overlay_font in ('impact','editorial','sport','mono')),
  add column overlay_location text not null default 'center' check(overlay_location in ('top','center','bottom')),
  add column overlay_color text not null default 'white' check(overlay_color in ('white','mint','gold')),
  add column saved_at timestamptz,
  add column seen_at timestamptz;

grant insert(author_brand,overlay_text,overlay_font,overlay_location,overlay_color)
  on public.pr_roller_clips_preview to authenticated;
grant update(saved_at,seen_at) on public.pr_roller_clips_preview to authenticated;
