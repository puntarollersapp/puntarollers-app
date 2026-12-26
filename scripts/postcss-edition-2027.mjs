// Append scoped overrides; never mutate the original selectors or declarations.
// Explicit visual tokens only: status reds/ambers, team colors, photography, maps,
// medal artwork and the already approved Summer27 components retain their identity.
import postcss from 'postcss'
const accent = {
  ff0055:['dfff00','526318'], ff477e:['dfff00','526318'], ff78ac:['dfff00','526318'],
  ff8bae:['dfff00','526318'], ff8bb0:['dfff00','526318'], ff91b5:['dfff00','526318'],
  ff9bc4:['dfff00','526318'], ff8daf:['dfff00','526318'], ff4785:['dfff00','526318'],
  // Additional decorative hot-pink / saturated brand variants, not error/status red.
  ff2777:['dfff00','526318'], ff3979:['dfff00','526318'],
  ffb3cf:['dfff00','526318'], ff729b:['dfff00','526318'], ff80a9:['dfff00','526318'],
  ff719e:['dfff00','526318'], ff72a6:['dfff00','526318'], ff5da8:['dfff00','526318'],
  ff9cbd:['dfff00','526318'], ff9aba:['dfff00','526318'], ff3c81:['dfff00','526318'],
  ff78aa:['dfff00','526318'], ff82b1:['dfff00','526318'], ff93b7:['dfff00','526318'],
  ff4d8a:['dfff00','526318'], ff82c8:['dfff00','526318'], ff609a:['dfff00','526318'],
  ffacc9:['dfff00','526318'], ff91b4:['dfff00','526318'], ff7eaa:['dfff00','526318'],
  ff79a5:['dfff00','526318'], ff9abb:['dfff00','526318'], ffdded:['dfff00','526318'],
  ff7cac:['dfff00','526318'], ff7aab:['dfff00','526318'], f50078:['dfff00','526318'],
  ff83aa:['dfff00','526318'], ff83b2:['dfff00','526318'], ffb6ce:['dfff00','526318'],
  ff6a1a:['dfff00','526318'], ff875d:['dfff00','526318'],
  '57e7da':['dfff00','526318'],
  beff37:['dfff00','526318'], bbff1f:['dfff00','526318'], c4ff24:['dfff00','526318'],
  c9fb60:['dfff00','526318'], bef264:['dfff00','526318'], a3e635:['dfff00','526318'], d9f99d:['dfff00','526318'], '84cc16':['dfff00','526318'], '65a30d':['dfff00','526318'], d6ff63:['dfff00','526318'], d4ff37:['dfff00','526318'], '48d9dc':['dfff00','526318'],
  c9a84c:['e2e6d9','3c4631'], e8d48e:['e2e6d9','3c4631'], e6d58f:['e2e6d9','3c4631'],
}
const surfaces = {
  '050508':'171b15','08080c':'171b15','09090f':'171b15','0a0a0f':'171b15',
  '0b0b10':'171b15','0d0d1a':'171b15','101016':'171b15','111120':'20251e',
  '17131b':'20251e','161622':'20251e','191a20':'20251e','23272a':'20251e',
  '101116':'171b15','15161c':'171b15','1c1d24':'20251e','13141b':'171b15',
  '111118':'20251e','101014':'171b15','18191d':'20251e','191e25':'20251e',
  '0d0d12':'171b15','1e1e35':'20251e','20242b':'20251e','22232b':'20251e',
  '192419':'20251e','101713':'171b15','090b0e':'171b15','1a2115':'20251e','1c1423':'20251e','101c20':'20251e','0d0303':'171b15','100d18':'20251e','191629':'20251e','0b090d':'171b15','09090d':'171b15','101117':'171b15','272836':'20251e','13151c':'20251e','1e2430':'20251e','22121d':'20251e','111017':'20251e','161019':'20251e','39152b':'20251e','2c141a':'20251e','4e1530':'20251e','20232d':'20251e','232a2b':'20251e','1a2b18':'20251e','14201b':'20251e','0b0f13':'171b15','24162c':'20251e','1b2515':'20251e','16151d':'20251e'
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
    if(!file.includes('/src/')||file.includes('/apps/')||/edition-2027|summer-2027|lime-2027|laVuelta|prAwards|PRGo|pr-go|kids/i.test(file))return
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
