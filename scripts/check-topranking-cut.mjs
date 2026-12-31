import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {isTopRankingClosed,TOP_RANKING_END,millisToRankingClose} from '../src/lib/topRankingCut.mjs'
test('Montevideo midnight closes exactly, without mixed January week',()=>{
 assert.equal(isTopRankingClosed(Date.parse('2026-12-31T23:59:59.999-03:00')),false)
 assert.equal(isTopRankingClosed(Date.parse('2027-01-01T00:00:00-03:00')),true)
 assert.equal(isTopRankingClosed(Date.parse('2027-01-01T02:59:59.999Z')),false)
 assert.equal(millisToRankingClose(TOP_RANKING_END-1),1)
 assert.equal(millisToRankingClose(TOP_RANKING_END),0)
})
test('all three podium surfaces gated and historical archive separate',()=>{
 const r=readFileSync('src/pages/PublicWeeklyRanking.jsx','utf8'),p=readFileSync('src/pages/PublicRollerFeed.jsx','utf8'),a=readFileSync('src/pages/Activity.jsx','utf8')
 assert.match(r,/showingPreview \? <Suspense[\s\S]*?topRankingClosed \? <>[\s\S]*?Archivo histórico/)
 assert.match(r,/if\(showingPreview\|\|topRankingClosed\)\{setLoading\(false\);return\}/)
 assert.match(r,/El archivo se conserva para su revisión y liquidación/)
 assert.match(r,/topRankingClosed \? Promise.resolve\(\{data:\[\]\}\) : supabase.rpc\('pr_get_inline_ranking', \{ p_start_date: ranges.week.start/)
 assert.match(r,/december.data\?\.ends_on==='2026-12-31'/)
 assert.match(p,/topRankingClosed \? <section[\s\S]*?Ver la transición 2027/)
 assert.match(a,/!topRankingClosed&&!feedDecember&&<RollerFeedTopRanking/)
 assert.match(p,/combineSkatingSources\(/)
})

