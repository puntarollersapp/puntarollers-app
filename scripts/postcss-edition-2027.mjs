// Append scoped overrides; never mutate the original selectors or declarations.
// Explicit visual tokens only: status reds/ambers, team colors, photography, maps,
// medal artwork and the already approved Summer27 components retain their identity.
import postcss from 'postcss'
const accent = {
  ff0055:['a876e9','7c4bc2'], ff477e:['bca0ff','8954c9'], ff78ac:['c8afff','a67ddd'],
  ff8bae:['ceb9ff','a67ddd'], ff8bb0:['ceb9ff','a67ddd'], ff91b5:['d0beff','a67ddd'],
  ff9bc4:['d6c5ff','a67ddd'], ff8daf:['ccb6ff','a67ddd'], ff4785:['bf9bff','914ad0'],
  // Additional decorative hot-pink / saturated brand variants, not error/status red.
  ff2777:['ad9bff','8055d1'], ff3979:['b79fff','8662d5'],
  ffb3cf:['e4d9ff','b4a0ed'], ff729b:['cdb9ff','a88ce5'], ff80a9:['d2bfff','ab8ce9'],
  ff719e:['cdb9ff','a78be2'], ff72a6:['cdbeff','9d82da'], ff5da8:['c3b0ff','9072d8'],
  ff9cbd:['d7c8ff','ad96eb'], ff9aba:['d8ceff','a98be7'], ff3c81:['bba2ff','9167d5'],
  ff78aa:['cbb9ff','a384e2'], ff82b1:['d1c3ff','a68ee9'], ff93b7:['d8caff','b19be5'],
  ff4d8a:['bfa6ff','9374df'], ff82c8:['d6ccff','a98ded'], ff609a:['c7b2ff','9778d6'],
  ffacc9:['e2d5ff','b5a5ec'], ff91b4:['d6c6ff','a995e5'], ff7eaa:['cbbdff','a18be0'],
  ff79a5:['c7b6ff','a085d8'], ff9abb:['d9caff','ad96e8'], ffdded:['ebe5ff','d4c8ee'],
  ff7cac:['cebbff','a88ee7'], ff7aab:['cebcff','a78be2'], f50078:['bba5ff','8250ca'],
  ff83aa:['d0beff','a68ee0'], ff83b2:['d3c1ff','ab91e9'], ffb6ce:['e0d6ff','b6a6eb'],
  ff6a1a:['c8bdff','795dba'], ff875d:['d3c5ff','9a83d2'],
  '57e7da':['7fffd4','7fffd4'],
  beff37:['7fffd4','7fffd4'], bbff1f:['7fffd4','7fffd4'], c4ff24:['8bffe0','8bffe0'],
  c9fb60:['91f4d6','91f4d6'], bef264:['7fffd4','7fffd4'], a3e635:['83f1d2','65d8b9'], d9f99d:['baffea','b9f5e4'], '84cc16':['8de8d3','49b7ad'], '65a30d':['81dace','3a8a8a'], d6ff63:['c9ffdd','a1f5c7'], d4ff37:['a4ffe4','a4ffe4'], '48d9dc':['83e9e7','65d8dc'],
  c9a84c:['a6e4dc','71b9c1'], e8d48e:['d0eeeb','9bd1d2'], e6d58f:['d0eeeb','9bd1d2'],
}
const surfaces = {
  '050508':'090c24','08080c':'0b1030','09090f':'0c1030','0a0a0f':'0c1030',
  '0b0b10':'101634','0d0d1a':'12183b','101016':'141b3d','111120':'161f44',
  '17131b':'1d2348','161622':'1b2249','191a20':'1a2248','23272a':'202c4e',
  '101116':'111735','15161c':'141c3e','1c1d24':'1c254d','13141b':'131b3d',
  '111118':'151d41','101014':'131b3b','18191d':'1b2348','191e25':'1b264b',
  '0d0d12':'101735','1e1e35':'29365a','20242b':'202a50','22232b':'232c52',
  '192419':'19284d','101713':'131e40','090b0e':'101532','1a2115':'1c2747','1c1423':'252047','101c20':'152747','0d0303':'121536','100d18':'171d3e','191629':'20234b','0b090d':'0e1331','09090d':'0e1536','101117':'11183a','272836':'243259','13151c':'151c41','1e2430':'232f58','22121d':'211b45','111017':'151a3b','161019':'201b43','39152b':'2c2257','2c141a':'211b45','4e1530':'33235b','20232d':'1e2951','232a2b':'23355a','1a2b18':'183653','14201b':'1b2b4c','0b0f13':'111b38','24162c':'292656','1b2515':'1b3354','16151d':'1b2349'
}
const scope=':where(html.pr-edition-2027[data-pr-edition-scope="platform"])'
const convert = (value,prop) => {
  if(/(?:url\(|!important)/i.test(value))return value
  const surfaceProp=/background|--tw-gradient|box-shadow|fill/i.test(prop)
  const foreground=/^(color|fill|stroke|text-decoration-color)$/.test(prop)
  function mapped(hex){
    const k=hex.toLowerCase()
    return accent[k]?.[foreground?0:1] || (surfaceProp?surfaces[k]:undefined)
  }
  return value.replace(/#([\da-f]{6})([\da-f]{2})?\b/gi,(whole,hex,alpha)=>mapped(hex)?'#'+mapped(hex)+(alpha||''):whole)
    .replace(/rgba?\(\s*(\d+)\s*(?:,\s*|\s+)(\d+)\s*(?:,\s*|\s+)(\d+)(?=\s*[,/)])/gi,(whole,r,g,b)=>{
      const hex=[r,g,b].map(n=>Number(n).toString(16).padStart(2,'0')).join('')
      const next=mapped(hex)
      if(!next) return whole
      let vals=next.match(/../g).map(n=>parseInt(n,16))
      return whole.replace(/(\d+)\s*(?:,\s*|\s+)(\d+)\s*(?:,\s*|\s+)(\d+)$/,vals.join(whole.includes(',')?', ':' '))
    })
}
export default function edition2027() {
 return {
  postcssPlugin:'pr-edition-2027',
  OnceExit(root){
    const file=root.source?.input?.file||''
    if(!file.includes('/src/')||file.includes('/apps/')||/edition-2027|summer-2027|laVuelta|prAwards|PRGo|pr-go|kids/i.test(file))return
    const rules=[]
    root.walkRules(rule=>{
      if(rule.selector.includes('pr-edition-2027')||rule.selector.includes(':root')||/^html(?:[ .:#]|$)/.test(rule.selector))return
      let parent=rule.parent
      while(parent){if(parent.type==='atrule'&&/keyframes/i.test(parent.name))return;parent=parent.parent}
      const changes=[]
      rule.nodes?.forEach(node=>{
        if(node.type!=='decl')return
        const value=convert(node.value,node.prop)
        if(value!==node.value)changes.push(node.clone({value}))
      })
      if(!changes.length)return
      const selector=postcss.list.comma(rule.selector).map(s=>scope+' '+s).join(', ')
      rules.push({rule,selector,changes})
    })
    for(const {rule,selector,changes} of rules){
      const clone=postcss.rule({selector})
      clone.append(...changes)
      rule.after(clone)
    }
  }
 }
}
