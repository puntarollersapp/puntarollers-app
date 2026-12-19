import {supabase} from './supabase'
import {withQrDeadline} from './prCheckQrCache'

async function groupRpc(args){
 const {data,error}=await withQrDeadline(signal=>supabase.rpc('pr_check_scan_group_decision',args).abortSignal(signal),7000)
 if(error)throw error
 return data
}
const label=t=>t.title+' · '+String(t.start).slice(0,5)+'–'+String(t.end).slice(0,5)
function choose(message,items,format){
 if(!items.length)throw Error('No hay turnos disponibles para esta categoría.')
 const raw=window.prompt(message+'\n\n'+items.map((t,i)=>(i+1)+'. '+format(t)).join('\n'))
 if(raw===null)throw Error('Escaneo cancelado: no se registró asistencia.')
 const n=Number(raw.trim())
 if(!Number.isInteger(n)||n<1||n>items.length)throw Error('Elegí una opción válida y volvé a escanear.')
 return items[n-1]
}
export async function prepareScanGroup({token,kind,classId}){
 const base={p_token:token,p_kind:kind,p_class:classId}
 const d=await groupRpc(base)
 if(d?.decision==='none')return null
 if(!['first','change'].includes(d?.decision))throw Error('No se pudo verificar el grupo.')
 const context=d.name+'\nAsistencia de hoy: '+d.class_title+(d.pending?' (pendiente de aprobación)':'')
 const optionLabel=t=>label(t)+(t.recommended?' · turno de hoy':t.current?' · en horario':'')+(t.assigned?' · ya asignado':'')
 if(d.decision==='first'){
  const t=choose(context+'\nTodavía no tiene grupo. Elegí su turno habitual. La asistencia se registra en la sesión indicada arriba.',d.options||[],optionLabel)
  return {...base,p_action:'first',p_schedule:t.id}
 }
 const assigned=d.assigned||[]
 const alternatives=(d.options||[]).filter(t=>!t.assigned)
 const actions=[{id:'once',label:'Cambio puntual · solo por hoy (no modificar grupos)'}]
 if(alternatives.length){actions.push({id:'add',label:'Agregar otro grupo habitual (conservar los anteriores)'},{id:'replace',label:'Cambiar de grupo definitivamente (sustituir uno)'})}
 const action=choose(context+'\nFuera de su turno habitual.\nGrupos actuales: '+assigned.map(label).join(' / '),actions,x=>x.label)
 if(action.id==='once')return null
 const t=choose('Elegí el nuevo turno habitual. La asistencia de hoy sigue en '+d.class_title,alternatives,optionLabel)
 const previous=action.id==='replace'?choose('¿Qué grupo anterior querés sustituir por '+label(t)+'? Los demás se conservan.',assigned,label):null
 return {...base,p_action:action.id,p_schedule:t.id,p_previous:previous?.id||null}
}
export async function saveScanGroup(decision,attendanceId){
 if(!decision)return ''
 if(!attendanceId)throw Error('No hay asistencia confirmada para guardar el grupo.')
 const r=await groupRpc({...decision,p_attendance:attendanceId})
 if(!r?.saved)throw Error('No se pudo confirmar el cambio de grupo.')
 return ' · Grupo guardado: '+r.title
}

