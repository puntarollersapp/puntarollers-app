import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MEETUP_LEVELS_2027,meetupLevelLabel,upcomingMeetups,meetupAudienceText} from '../src/components/community/meetupEdition2027.js'
const now=Date.parse('2026-12-26T09:00:00Z')
const rows=[{id:'x',starts_at:'2026-12-27',edition_2027:true},{id:'old',starts_at:'2026-12-28'},{id:'cancel',starts_at:'2026-12-27',edition_2027:true,cancelled:true},{id:'expired',starts_at:'2026-12-24',edition_2027:true},{id:'next',starts_at:'2026-12-26T10:00:00Z',edition_2027:true}]
test('new feed only shows eligible future 2027 rows already authorized by list RPC',()=>{
 assert.deepEqual(upcomingMeetups(rows,now).map(m=>m.id),['next','x'])
 assert.deepEqual(upcomingMeetups(rows,now,true).map(m=>m.id),['next','x','old'])
 assert.deepEqual(upcomingMeetups(null,now),[])
})
test('exact official level codes, legacy labels and audience explanation',()=>{
 assert.deepEqual(MEETUP_LEVELS_2027.map(([key])=>key),['todos','B1','B2','B3','B4'])
 assert.equal(meetupLevelLabel('B4'),'B4 · Rendimiento')
 assert.equal(meetupLevelLabel('principiante'),'Principiante')
 assert.match(meetupAudienceText('members','B2'),/B2 confirmado/)
 assert.doesNotMatch(meetupAudienceText('friends','todos'),/nivel/)
})
