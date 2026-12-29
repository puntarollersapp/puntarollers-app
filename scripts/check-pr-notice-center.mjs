import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {noticeCategory,mergeNotices,centerNoticeTarget} from '../src/lib/prNoticeCenter2027.js'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('notification families and real shared IDs are grouped and deduplicated',()=>{
 for(const [kind,category] of [['duo_invite','training'],['training_review','training'],['pr_general_class_observation','classes'],['payment_confirmed','classes'],['prgo_conquest','go'],['meetup_invite','community'],['friend_request','community']])assert.equal(noticeCategory({kind}),category)
 const a={id:'a',kind:'meetup_invite',created_at:'2027-01-01T12:00:00Z',read_at:null}
 const b={id:'b',kind:'duo_invite',created_at:'2027-01-02T12:00:00Z',read_at:null}
 const merged=mergeNotices([a,b],[{...a,read_at:'2027-01-02T12:00:00Z'}])
 assert.deepEqual(merged.map(n=>n.id),['b','a']);assert.equal(merged[1].source,'social');assert.ok(merged[1].read_at)
})
test('known notice routes and existing read permissions remain authoritative',()=>{
 const legacy=()=>'/app/tareas'
 assert.equal(centerNoticeTarget({source:'social',kind:'meetup_invite',entity_type:'meetup',entity_id:'a'},legacy),'/app/comunidad?tab=meetup&meetup=a')
 assert.equal(centerNoticeTarget({source:'social',kind:'friend_request'},legacy),'/app/comunidad?tab=solicitudes')
 assert.equal(centerNoticeTarget({kind:'prgo_conquest'},legacy),'/app/pr-go?vista=lanzamiento')
 assert.equal(centerNoticeTarget({kind:'duo_invite'},legacy),'/app/tareas')
 const component=read('src/components/profile/OwnerNoticeCenter2027.jsx')
 assert.match(component,/useRollerFeedNotices\(profileId\)/);assert.match(component,/pr_social_notifications/);assert.match(component,/pr_social_mark_notifications_read/);assert.doesNotMatch(component,/insert\(|delete\(|localStorage/)
 assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/profileHash==='#pr-avisos'/)
 assert.match(read('src/components/RollerFeedSummer2027.jsx'),/centerHref=\{\(membershipOwnerPreview\|\|membershipReleased\)\?/);assert.match(read('src/pages/Activity.jsx'),/const summerView = isOwner2027Layout\(edition.status==='allowed', summerParams\)/)
})
