const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const db=new PGlite();
await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema pr_social_internal;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table public.profiles(id text primary key,role text,estado text,acceso_habilitado boolean,auth_user_id uuid,fecha_nacimiento text,nombre text,apellido text);
create table public.pr_kids_children(treasury_profile_id text);
create table public.community_posts(id uuid primary key,author_id text,body text,deleted_at timestamptz,visibility text);
create table pr_social_internal.rclips(post_id uuid primary key references public.community_posts(id),brand text,overlay_text text,overlay_font text,overlay_location text,overlay_color text,featured_at timestamptz);
create table pr_social_internal.videos(post_id uuid primary key,object_path text);
create table public.community_post_reactions(post_id uuid,profile_id text,reaction text);
create function public.pr_current_profile_id() returns text language sql stable security definer as $$select id from public.profiles where auth_user_id=auth.uid()$$;
create function public.community_is_active_member(p text) returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=p and auth_user_id=auth.uid() and estado='Activo' and acceso_habilitado)$$;
create function pr_social_internal.is_owner() returns boolean language sql stable as $$select public.pr_current_profile_id()='admin-claudio'$$;
create function pr_social_internal.rclip_visible(p_clip uuid,p_viewer text) returns boolean language sql stable as $$select exists(select 1 from public.community_posts where id=p_clip and deleted_at is null and visibility='members')$$;
insert into profiles values
('admin-claudio','admin','Activo',true,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,'A','Owner'),
('adult','alumno','Activo',true,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','1990-01-01','Member','A'),
('minor','alumno','Activo',true,'cccccccc-cccc-4ccc-8ccc-cccccccccccc','2010-01-01','Member','B'),
('no-dob','alumno','Activo',true,'dddddddd-dddd-4ddd-8ddd-dddddddddddd',null,'Member','C');
insert into community_posts values
('11111111-1111-4111-8111-111111111111','admin-claudio','Synthetic school clip',null,'members'),
('22222222-2222-4222-8222-222222222222','adult','Synthetic personal clip',null,'members'),
('33333333-3333-4333-8333-333333333333','minor','Synthetic minor clip',null,'members'),
('44444444-4444-4444-8444-444444444444','no-dob','Synthetic unknown age clip',null,'members');
insert into pr_social_internal.rclips select id,case when author_id='admin-claudio' then 'punta_rollers' else 'profile' end,'','impact','center','white',null from community_posts;
insert into pr_social_internal.videos select id,author_id||'/'||id||'.mp4' from community_posts;
grant usage on schema auth to authenticated;
`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261228171900_pr_rclip_public_share.sql',import.meta.url),'utf8'));
const one='11111111-1111-4111-8111-111111111111',two='22222222-2222-4222-8222-222222222222',three='33333333-3333-4333-8333-333333333333',four='44444444-4444-4444-8444-444444444444';
const user=async(letter)=>{await db.exec("reset role; set role authenticated; set request.jwt.claim.sub='"+(letter.repeat(8)+'-'+letter.repeat(4)+'-4'+letter.repeat(3)+'-8'+letter.repeat(3)+'-'+letter.repeat(12))+"'")};
const service=async()=>db.exec("reset role; set role service_role; set request.jwt.claim.sub=''");
const admin=async()=>db.exec("reset role; set request.jwt.claim.sub=''");
const manage=async(clip,action='status')=>(await db.query('select public.pr_rclips_share_manage($1,$2) as data',[clip,action])).rows[0].data;
const guest=async(token,action='load',reaction=null,hash='a'.repeat(64),network='b'.repeat(64))=>(await db.query('select public.pr_rclips_guest_access($1,$2,$3,$4,$5) as data',[token,hash,network,action,reaction])).rows[0].data;
await service();assert.equal(await guest(one),null);
await user('a');let s=await manage(one);assert.equal(s.token,null);assert(s.can_enable);
s=await manage(one,'enable');const old=s.token;assert(old);assert.equal((await manage(one,'enable')).token,old);
await user('b');s=await manage(one);assert.equal(s.token,old);assert.equal(s.can_manage,false);
await assert.rejects(()=>manage(one,'enable'));await assert.rejects(()=>manage(one,'revoke'));
const adult=(await manage(two,'enable')).token;assert(adult);
await user('c');assert.equal((await manage(three)).can_enable,false);await assert.rejects(()=>manage(three,'enable'));
await user('d');assert.equal((await manage(four)).can_enable,false);await assert.rejects(()=>manage(four,'enable'));
await db.exec("reset role;set role anon");await assert.rejects(()=>manage(one));await assert.rejects(()=>guest(old));await assert.rejects(()=>db.query('select * from pr_social_internal.rclip_public_links'));
await user('b');await assert.rejects(()=>guest(old));await assert.rejects(()=>db.query('select * from pr_social_internal.rclip_public_guests'));
await service();let g=await guest(old);assert.equal(g.author_name,'Punta Rollers');assert.equal(g.media_path,'admin-claudio/'+one+'.mp4');assert(!Object.keys(g).includes('author_id'));assert(!Object.keys(g).includes('photo'));
await guest(old,'view');g=await guest(old,'view');assert.equal(g.views,1);assert.equal(g.media_path,null);
g=await guest(old,'react','heart');assert.equal(g.counts.heart,1);
g=await guest(old,'react','heart');assert.equal(g.counts.heart,1);assert(g.limited);
await admin();await db.exec("update pr_social_internal.rclip_public_guests set reacted_at=now()-interval '3 seconds'");await service();
g=await guest(old,'react','fire');assert.equal(g.counts.heart,undefined);assert.equal(g.counts.fire,1);
assert.equal(await guest(old,'react','other'),null);
for(let i=1;i<=28;i++)await guest(old,'view',null,i.toString(16).padStart(64,'0'));
g=await guest(old);assert.equal(g.views,25);
const cap=await guest(old,'load',null,'e'.repeat(64));assert.equal(cap.media_path,null);assert(cap.limited);
await admin();assert.equal((await db.query('select count(*)::int n from public.community_post_reactions')).rows[0].n,0);
assert.equal((await db.query('select count(*)::int n from pr_social_internal.rclips where featured_at is not null')).rows[0].n,0);
await user('a');await manage(one,'revoke');await service();assert.equal(await guest(old),null);
await user('a');const rotated=(await manage(one,'enable')).token;assert.notEqual(rotated,old);
await service();assert.equal(await guest(old),null);assert((await guest(rotated,'load',null,'d'.repeat(64),'f'.repeat(64))).media_path);
await admin();await db.exec("update public.community_posts set deleted_at=now() where id='"+one+"'");await service();assert.equal(await guest(rotated),null);
await admin();await db.exec("update public.profiles set acceso_habilitado=false where id='adult'");await service();assert.equal(await guest(adult),null);
console.log('PGlite: 38+ assertions passed (auth, owner, adult, private member links, revoke/rotate, deleted/inactive, separate guest counts, rate limits)');
await db.close();
