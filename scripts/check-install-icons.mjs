import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const root=resolve('public')
const manifest=JSON.parse(readFileSync(resolve(root,'manifest.webmanifest'),'utf8'))
assert.deepEqual(JSON.parse(readFileSync(resolve(root,'manifest.json'),'utf8')),manifest)
assert.equal(manifest.id,'/')
assert.equal(manifest.start_url,'/')
assert.equal(manifest.scope,'/')
assert.equal(manifest.display,'standalone')
const sw=readFileSync(resolve(root,'sw.js'),'utf8')
const html=readFileSync('index.html','utf8')
function check(src,sizes){
 const [w,h]=sizes.split('x').map(Number)
 assert.match(src,/^\/pr-app-icons-2027\//)
 const buffer=readFileSync(resolve(root,src.slice(1)))
 assert.equal(buffer.toString('hex',0,8),'89504e470d0a1a0a')
 assert.equal(buffer.readUInt32BE(16),w)
 assert.equal(buffer.readUInt32BE(20),h)
 assert.ok(sw.includes(src))
}
for(const icon of [...manifest.icons,...manifest.shortcuts.flatMap(x=>x.icons)])check(icon.src,icon.sizes)
assert(manifest.icons.some(x=>x.purpose==='maskable'&&x.sizes==='512x512'))
for(const [path,dim] of [['/pr-app-icons-2027/apple-touch-icon.png','180x180'],['/pr-app-icons-2027/favicon-64.png','64x64']]) {
 check(path,dim); assert(html.includes(path))
}
assert(sw.includes('punta-rollers-navigation-20261226-v5'))
assert(sw.includes("cache:'no-store'"))
console.log('PWA: iOS, Android, favicon, maskable, manifest identity and cache version OK.')
