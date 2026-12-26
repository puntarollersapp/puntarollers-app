import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {EDITION_TABS, editionTab,gestureIntent,adjacentTab,tabProgress,swipeDestination} from '../src/lib/pr27Navigation.js'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('order includes the separate equal RollerFeed and Tareas halves, no Awards removal of its route',()=>{
 assert.equal(EDITION_TABS.length,8);assert.equal(editionTab('/app/pr-go?vista=lanzamiento'),1)
 assert.equal(editionTab('/app/actividad'),3);assert.equal(editionTab('/app/tareas'),4)
 assert.equal(editionTab('/pr-awards'),-1);assert.match(read('src/App.jsx'),/<Route path="\/pr-awards"/)
})
test('swipe intent rejects vertical, small diagonal and out of bounds gestures',()=>{
 assert.equal(gestureIntent(5,5),'pending');assert.equal(gestureIntent(20,50),'vertical');assert.equal(gestureIntent(120,30),'horizontal')
 assert.equal(swipeDestination(3,-25,0,390),null);assert.equal(swipeDestination(3,-90,100,390),null)
 assert.equal(swipeDestination(3,-100,15,390),'/app/tareas');assert.equal(swipeDestination(4,100,15,390),'/app/actividad')
 assert.equal(swipeDestination(0,100,0,390),null);assert.equal(swipeDestination(7,-100,0,390),null)
})
test('moving indicator follows fractional swipe and cannot wrap to the last page',()=>{
 assert.equal(adjacentTab(0,-1),-1);assert.deepEqual(tabProgress(3,-195,390),{next:4,progress:.5})
 assert.deepEqual(tabProgress(0,195,390),{next:-1,progress:0});assert.deepEqual(tabProgress(2,-500,390),{next:3,progress:1})
})
test('drawer, collectible and split quick actions only mount in verified edition and preserve real destinations',()=>{
 const shell=read('src/layouts/AppLayout.jsx'),header=read('src/components/Header.jsx'),nav=read('src/components/BottomNav.jsx')
 assert.match(shell,/drawerOpen=drawer&&summer2027&&!desktop&&!accessBlocked&&!transitionStudent/)
 assert.match(shell,/!summer2027&&<PRSideShortcut/);assert.doesNotMatch(header,/pr27-header-collectible|<Link to="\/app\/cartas"/)
 assert.match(nav,/if\(summer2027&&canPreviewPRGo&&!desktop\)return <SummerNavigation/)
 for(const path of ['/app/qr-id','/app/actividad?publicar=1','/app/tareas'])assert.ok(nav.includes(path))
 assert.match(header,/!summer2027&&pathname!=='\/app\/actividad'&&<PRWeather\/>/)
 const drawer=read('src/components/OwnerQuickProfile.jsx')
 assert.match(drawer,/cardsAllowed&&<Link to="\/app\/cartas"/);assert.match(nav,/cardsAllowed&&entry\(\{path:'\/app\/cartas'/)
 assert.match(drawer,/session\?\.user\?\.id!==user\?\.authUserId/)
 assert.match(drawer,/\.eq\('alumno_id',user.id\)/)
 assert.doesNotMatch(drawer,/localStorage|sessionStorage/)
})

test('profile moves to the header, family card to drawer, menu to lower bar, only owner edition',()=>{
 const shell=read('src/layouts/AppLayout.jsx'),header=read('src/components/Header.jsx'),nav=read('src/components/BottomNav.jsx'),drawer=read('src/components/OwnerQuickProfile.jsx'),family=read('src/lib/useOwnerFamily.js')
 assert.match(header,/summer2027\?<Link to="\/app\/perfil"/)
 assert.match(header,/!summer2027 && family && <Link to="\/kids"/)
 assert.match(shell,/onOpenProfile=\{summer2027&&!desktop\?openDrawer:undefined\}/)
 assert.match(nav,/item.icon==='profile'&&onOpenProfile/)
 assert.match(drawer,/family&&<Link to="\/kids"/)
 assert.match(family,/data\?\.ok===true/)
 assert.doesNotMatch(family,/localStorage|sessionStorage/)
})
test('Mi PR original hero and QR shortcut use verified owner gate and preserve original route',()=>{
 const mypr=read('src/pages/MyPR.jsx'),hero=read('src/components/OwnerMiPRHero.jsx')
 assert.match(mypr,/usePrGoLaunchOwner\(user,true\)/)
 assert.match(mypr,/summer2027\?<OwnerMiPRHero/)
 assert.match(mypr,/summer2027\?<OwnerMiPRQR/)
 assert.match(hero,/to="\/app\/qr-id"/)
 assert.match(hero,/to="\/app\/perfil"/)
})

test('menu navigation resets to top; only an actual swipe can restore a saved tab position',()=>{
 const code=read('src/components/OwnerNavigationGesture.jsx')
 assert.match(code,/const swiped=pending.current!==null/)
 assert.match(code,/active&&swiped&&!hash&&index>=0/)
 assert.match(code,/behavior:active\?'instant':'auto'/)
 assert.match(code,/url.pathname!==pathname/)
 assert.match(code,/behavior:'instant'/)
})
