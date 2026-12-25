import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {shareRoutes,shareHtml} from './share-previews.mjs'
const base=readFileSync('index.html','utf8')
const app=readFileSync('src/App.jsx','utf8')
const config=JSON.parse(readFileSync('vercel.json','utf8'))
const fsIndex=config.routes.findIndex(r=>r.handle==='filesystem')
test('all public routes exist and have distinct exact preview rewrites before SPA fallback',()=>{
  assert.equal(shareRoutes.length,4)
  assert.equal(new Set(shareRoutes.map(r=>r.slug)).size,4)
  for(const route of shareRoutes){
    assert.ok(app.includes(`path="${route.path}"`))
    const idx=config.routes.findIndex(r=>r.dest==='/share-meta/'+route.slug+'.html')
    assert.ok(idx>=0&&idx<fsIndex)
    const re=new RegExp('^(?:'+config.routes[idx].src+')$')
    assert.ok(re.test(route.path))
    if(route.path!=='/')assert.ok(re.test(route.path+'/'))
    for(const path of ['/app/perfil','/admin','/login','/pr-pass','/api/pr-go-launch-preview','/share-2027/home.jpg'])assert.equal(re.test(path),false)
  }
})
test('initial HTML carries exactly one OG/Twitter tag and actual canonical (no JS needed)',()=>{
  for(const route of shareRoutes){
    const html=shareHtml(base,route)
    for(const [attr,key] of [['property','og:title'],['property','og:description'],['property','og:url'],['property','og:image'],['property','og:image:secure_url'],['property','og:image:type'],['property','og:image:width'],['property','og:image:height'],['name','twitter:image'],['name','twitter:title'],['name','twitter:description'],['name','twitter:card'],['name','description']]){
      assert.equal((html.match(new RegExp(attr+'="'+key+'"','g'))||[]).length,1,key)
    }
    const image='https://www.puntarollers.com/share-2027/'+route.slug+'.jpg'
    assert.ok(html.includes('property="og:image" content="'+image+'"'))
    assert.ok(html.includes('name="twitter:image" content="'+image+'"'))
    assert.ok(html.includes('rel="canonical" href="https://www.puntarollers.com'+route.path+'"'))
    assert.ok(html.includes('<div id="root"></div>'))
    assert.doesNotMatch(html,/wsrv\.nl/)
  }
  const fallback=shareHtml(base,shareRoutes[0],{canonical:false})
  assert.doesNotMatch(fallback,/rel="canonical"/)
})
test('all art files are JPEG, have standard 1200x630 dimensions and <180 KiB',()=>{
  for(const route of shareRoutes){
    const bytes=readFileSync('public/share-2027/'+route.slug+'.jpg')
    assert.equal(bytes.readUInt16BE(0),0xffd8)
    assert.ok(bytes.length<180*1024)
    let p=2,width,height
    while(p<bytes.length){
      if(bytes[p++]!==0xff)break
      while(bytes[p]===0xff)p++
      const marker=bytes[p++]
      const size=bytes.readUInt16BE(p)
      if([0xc0,0xc1,0xc2,0xc3].includes(marker)){height=bytes.readUInt16BE(p+3);width=bytes.readUInt16BE(p+5);break}
      p+=size
    }
    assert.deepEqual([width,height],[1200,630],route.slug)
  }
})
