import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import postcss from 'postcss'
import edition2027 from './postcss-edition-2027.mjs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('migrate remaining decorative pink/orange while retaining warning red and original classic rules',async()=>{
 const css='.brand{background:#ff39795c;color:#ff79a5;border-color:#ff80a9;box-shadow:0 0 4px #ff875d} .warning{color:#ef4444;background:#fca5a5} .danger{color:#e62d24}'
 const result=(await postcss([edition2027()]).process(css,{from:'/test/src/styles.css'})).css
 assert.ok(result.includes(css.split(' .warning')[0]))
 assert.match(result,/background:#5263185c/)
 assert.match(result,/color:#dfff00/)
 assert.match(result,/border-color:#526318/)
 assert.doesNotMatch(result,/platform"\]\) \.warning/)
 assert.doesNotMatch(result,/platform"\]\) \.danger/)
})
test('visible brand label depends on server verified edition, not role alone or storage',()=>{
 const brand=read('src/components/EditionBrand.jsx')
 assert.match(brand,/isOwner2027Layout\(status === 'allowed', params\)/)
 assert.doesNotMatch(brand,/localStorage|admin-claudio/)
})
test('quick publish opens actual existing composer and consumes intent without publishing',()=>{
 const feed=read('src/components/RollerFeedSummer2027.jsx')
 assert.match(feed,/quickParams\.get\('publicar'\)!=='1'/)
 assert.match(feed,/pr-social2-open/)
 assert.match(feed,/else setLegacy\(true\)/)
 assert.match(feed,/next\.delete\('publicar'\)/)
 assert.match(feed,/<LegacyCreate/)
})
