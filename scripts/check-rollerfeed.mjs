import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')
const social = read('src/components/RollerFeedCommunity.jsx')
const comments = read('src/components/RollerFeedComments.jsx')
const activity = read('src/pages/Activity.jsx')
const legacyEvent = read('src/components/RollerweenAttendanceBanner.jsx')
const rsvp = social.slice(social.indexOf('function ChristmasRSVP'),social.indexOf('function DecemberResultsEditorial'))
assert.ok(rsvp.includes('pr_christmas_2026_rsvp_event'),'Christmas must use the attendance RPC')
assert.ok(rsvp.includes('people.map') && rsvp.includes('anonymousCount'),'One avatar per confirmed attendance')
assert.ok(rsvp.includes('data-rf-attendee-name') && rsvp.includes('p.nombre,p.apellido'),'Attendees must have visible names, not just avatar tooltips')
assert.ok(rsvp.includes('/app/comunidad/perfil/'),'Attendee profiles must use the existing access-controlled profile route')
assert.ok(!rsvp.includes('Opciones de asistencia') && !rsvp.includes('sin foto publicada'),'Keep the attendance card simple')
assert.ok(social.includes('function RollerFeedParticipantAvatar') && social.includes(':initials'),'Photo fallback must remain available')
for(const [name,source] of [['community feed',social],['comments',comments],['activity',activity],['legacy events',legacyEvent]]) {
  assert.ok(source.includes('profiles_feed'),name+' must use shared feed identities')
}
assert.ok(social.includes('interactionProfiles[c.profile_id]'),'Comments must resolve member identity')
assert.ok(social.includes('Ver nombres de quienes reaccionaron'),'Reactions must offer a list of participants')
console.log('RollerFeed identity wiring checks passed. Live permissions still require integration tests.')

// RClips is part of the owner-only 2027 preview, not the running feed or profiles.
for (const legacySurface of [activity,read('src/pages/Profile2026.jsx'),read('src/pages/FriendProfile.jsx')]) {
  assert.doesNotMatch(legacySurface,/RollerClipsPreview|RollerClipsButton|rc-community-launch/,'Do not mount RClips on the current platform')
}
assert.match(activity,/summerOwner\s*&&\s*summerParams\.get\('vista'\)\s*===\s*'verano-2027'/)
assert.match(read('src/components/RollerFeedSummer2027.jsx'),/clipsOnPhone&&<><RollerClipsPreview/)
assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/view==='RClips'&&clipsOnPhone/)
console.log('RClips 2027 preview isolation checks passed.')

// Keep December changes scoped to the classic feed and keep member assets private.
const december = read('src/components/RollerFeedSeasonal.jsx')
const entry = read('src/pages/Login.jsx')
assert.match(activity,/RollerFeedSeasonal currentOnly/)
assert.match(activity,/Recordatorio de la rolleada navideña[^\n]+PiriapolisChristmasEvent/)
assert.doesNotMatch(activity,/aria-label="Celebraciones PR"|aria-label="Hamburguesada PR en Parque Indígena"|<SecretSantaNotice|<SocialDaily/)
assert.ok(activity.indexOf('<section id="rollerfeed-actividades"')<activity.indexOf('<RollerFeedCommunity initialPosts='))
assert.match(activity,/if\s*\(summerView\)/)
assert.match(entry,/if \(user\?\.role === 'alumno'\) return '\/app\/actividad'/)
assert.match(december,/from\('pr-december-news-art'\)\.createSignedUrls/)
assert.doesNotMatch(december,/PUNTAROLLERS10/)
console.log('Current RollerFeed December layout, entry and isolated newsletter checks passed.')
const hero = activity.indexOf('<h1 className="mt-4 font-display')
const online = activity.indexOf('<RollerFeedOnline/>',hero)
const announcements = activity.indexOf('<section id="rollerfeed-novedades"',online)
assert.ok(hero >= 0 && online > hero && announcements > online && announcements < activity.indexOf('<section id="rollerfeed-actividades"'))
const newsCard=read('src/components/RollerFeedNewsInteractive.jsx')
assert.match(newsCard,/to="\/ranking-semanal"/)
assert.match(newsCard,/podio individual de alumnos por kilómetros/)
assert.match(newsCard,/PowerSlideFlyerCarousel/)
assert.match(read('src/components/RollerFeedDecemberArt.jsx'),/powerslide-logo\.webp/)


// PR Awards reminder is featured only during voting and the closed page never mounts the public awards content.
const { PR_AWARDS_VOTING_DEADLINE, isPRAwardsVotingClosed } = await import('../src/lib/prAwardsDeadline.js')
const { getCurrentNewsIds, AWARDS_REMINDER_NEWS_ID, CURRENT_NEWS_IDS } = await import('../src/lib/rollerfeedDecemberNews.js')
assert.equal(new Date(PR_AWARDS_VOTING_DEADLINE).toISOString(),'2026-12-21T03:00:00.000Z')
assert.equal(isPRAwardsVotingClosed(PR_AWARDS_VOTING_DEADLINE-1),false)
assert.equal(isPRAwardsVotingClosed(PR_AWARDS_VOTING_DEADLINE),true)
assert.equal(getCurrentNewsIds(PR_AWARDS_VOTING_DEADLINE-1)[0],AWARDS_REMINDER_NEWS_ID)
assert.deepEqual(getCurrentNewsIds(PR_AWARDS_VOTING_DEADLINE),CURRENT_NEWS_IDS)
const awardPage=read('src/pages/PRAwards.jsx')
assert.match(awardPage,/return closed\?<AwardsClosed\/>:<PRAwardsOpen\/>/)
assert.match(awardPage,/if\(phase==='closed'\|\|isPRAwardsVotingClosed\(\)\)return <AwardsClosed\/>/)
assert.doesNotMatch(awardPage,/getAwardsRevealedWinners/)
const closedPage=awardPage.slice(awardPage.indexOf('function AwardsClosed'),awardPage.indexOf('export default function PRAwards'))
assert.match(closedPage,/Votaciones cerradas/)
assert.doesNotMatch(closedPage,/AwardsFinalCards|MyAwardsNominations|Ganadores · PR Awards|AwardsCountdown/)
console.log('PR Awards voting boundary, closed display and reminder ordering checks passed.')


// Presence is grouped with the hero, before seasonal cards, and uses an isolated classic theme.
const opening=activity.indexOf('className="rf-feed-opening"')
const seasonal=activity.indexOf('aria-label="Recordatorio de la rolleada navideña"',opening)
assert.ok(opening>=0 && opening<hero && hero<online && online<seasonal,'Presence must immediately follow the hero before seasonal cards')
assert.match(activity.slice(online,seasonal),/^<RollerFeedOnline\/>\s*<\/div>\s*{feedDecember&&<section className="rf-dc-holiday" /)
assert.match(read('src/styles/rollerfeed-hero.css'),/\.pr-desktop-shell \.pr-desktop-feed>\.rf-feed-opening\{grid-column:1\/-1;grid-row:1/)
assert.match(read('src/components/RollerFeedOnline.jsx'),/rf-presence-classic/)
assert.match(closedPage,/pr-awards-hourglass-stage" aria-hidden="true"/)
assert.match(read('src/pages/prAwardsEffects.css'),/prefers-reduced-motion:reduce\)\{\.pr-awards-hourglass/)
console.log('Presence position across layouts and reduced-motion awards hourglass checks passed.')
