// Pure transactional email renderer. No network, storage or provider access.
const plans={
 standard:['Standard','Miércoles y 1 clase los sábados, sin cambio de horario.','#D9DFD2'],
 libre:['Pase Libre','Lunes, miércoles y 1 clase los sábados, sin cambio de turno.','#DFFF00'],
 vip:['Pase Libre VIP','Lunes, miércoles y 1 clase los sábados. Si no podés ir al turno de mañana al aire libre, podés ir al turno de pista de tarde/noche, o al revés. Siempre una sola clase por sábado.','#F1F6D4']
}
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const validPeriod=p=>typeof p==='string'&&/^2027-\d{2}-01$/.test(p)&&Number(p.slice(5,7))>=1&&Number(p.slice(5,7))<=12
const dateLabel=d=>new Intl.DateTimeFormat('es-UY',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(d+'T12:00:00Z'))
const periodLabel=p=>new Intl.DateTimeFormat('es-UY',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(p+'T12:00:00Z'))
const currency=v=>new Intl.NumberFormat('es-UY',{style:'currency',currency:'UYU',currencyDisplay:'code',minimumFractionDigits:0,maximumFractionDigits:2}).format(v)
const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0
const count=v=>num(v)&&Number.isInteger(v)
const icon='https://www.puntarollers.com/pr-app-icons-2027/icon-192.png'
const origin='https://www.puntarollers.com'
function familyDiscount(d){
 const marked=d?.family_payment_id!=null||d?.family_base_amount!=null
 if(!marked)return null
 const base=Number(d.family_base_amount),amount=Number(d.monto)
 if(typeof d.family_payment_id!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(d.family_payment_id)
  ||!Number.isFinite(base)||base<=0||base>1000000||amount<=0||amount>base
  ||(d.modalidad_2027==='libre'&&base!==2000)||(d.modalidad_2027==='vip'&&base!==2200))return false
 return {base,discount:Math.round((base-amount)*100)/100}
}
export function receiptEligible(d){
 const family=familyDiscount(d)
 const priceOk=family!==false&&(family!==null||d?.modalidad_2027==='standard'||Number(d?.monto)===(d?.modalidad_2027==='libre'?2000:2200))
 return d?.estado==='pagado'&&validPeriod(d.periodo)&&Object.hasOwn(plans,d.modalidad_2027)&&
 num(Number(d.monto))&&Number(d.monto)>0&&Number(d.monto)<=1000000&&
 priceOk&&
 /^\d{4}-\d{2}-\d{2}$/.test(d.fecha_pago)&&!Number.isNaN(Date.parse(d.fecha_pago+'T12:00:00Z'))
}
function wrap({tag,title,intro,inner,foot,link,cta,preview=false,subjectSuffix='',plain}){
 const subject=(preview?'[PRUEBA] ':'')+title+subjectSuffix+' | Punta Rollers'
 const previewLabel=preview?'<tr><td bgcolor="#DFFF00" style="padding:9px 20px;text-align:center;color:#111411;font-size:11px;letter-spacing:1px;font-weight:800;">MUESTRA DE DISEÑO · DATOS FICTICIOS · SOLO REVISIÓN</td></tr>':''
 const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(subject)+'</title></head><body style="margin:0;background:#e8ebe5;color:#111411;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#e8ebe5;"><tr><td align="center" style="padding:22px 10px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#111411;border-radius:22px;overflow:hidden;color:#f5f6f3;"><tr><td style="padding:24px 25px 17px;background:#171c16;border-bottom:1px solid #3a4234;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="58"><img width="50" height="50" src="'+icon+'" alt="PR" style="display:block;border-radius:12px"></td><td><p style="margin:0;color:#f5f6f3;font-size:16px;font-weight:bold;letter-spacing:.5px">PUNTA ROLLERS</p><p style="margin:5px 0 0;color:#dfff00;font-size:10px;font-weight:bold;letter-spacing:2px">TEMPORADA 2027</p></td><td align="right" style="font-size:11px;font-weight:bold;color:#b1bbab">PR MAIL</td></tr></table></td></tr>'+previewLabel+'<tr><td style="padding:28px 25px 16px;"><p style="font-size:11px;letter-spacing:2px;font-weight:bold;color:#dfff00;margin:0 0 12px">'+h(tag)+'</p><h1 style="font-size:34px;font-weight:900;line-height:1.08;letter-spacing:-1px;margin:0 0 16px;color:#f5f6f3">'+h(title)+'</h1><p style="font-size:15px;line-height:1.6;color:#d7dfd3;margin:0 0 21px">'+h(intro)+'</p>'+inner+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0 16px;"><tr><td align="center" bgcolor="#DFFF00" style="border-radius:12px"><a href="'+h(origin+link)+'" style="display:block;color:#111411;padding:15px 16px;font-size:15px;font-weight:bold;text-decoration:none">'+h(cta)+' &nbsp;↗</a></td></tr></table><p style="font-size:11px;color:#b1bbab;line-height:1.6;margin:17px 0 5px">'+h(foot)+'</p></td></tr><tr><td style="padding:16px 25px;border-top:1px solid #3a4234;background:#191f17;color:#d0d8cb;font-size:12px;line-height:1.5;"><strong style="color:#dfff00">Menos vueltas buscando, más vueltas rodando.</strong><br>Punta Rollers · Punta del Este, Uruguay</td></tr></table></td></tr></table></body></html>'
 return {subject,html,text:[preview?'MUESTRA DE DISEÑO · DATOS FICTICIOS · SOLO REVISIÓN':'',tag,title,intro,...plain,foot,origin+link].filter(Boolean).join('\n\n')}
}
function benefit(label,text){return '<tr><td valign="top" width="22" style="padding:12px 0 10px;color:#dfff00;font-size:17px;font-weight:bold">✓</td><td style="padding:11px 0;border-bottom:1px solid #394235"><p style="margin:0 0 4px;font-size:14px;font-weight:bold;color:#fff">'+h(label)+'</p><p style="margin:0;font-size:13px;color:#cbd4c7;line-height:1.5">'+h(text)+'</p></td></tr>'}
function stat(label,v){return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0;background:#252c23;border:1px solid #3f4a39;border-radius:14px;"><tr><td style="padding:16px 18px"><p style="font-size:11px;color:#dfff00;letter-spacing:1px;font-weight:bold;margin:0 0 8px">'+h(label)+'</p><p style="font-size:26px;font-weight:bold;line-height:1.25;color:#f5f6f3;margin:0;overflow-wrap:anywhere">'+h(v)+'</p></td></tr></table>'}
export function renderReceipt(d){
 if(!receiptEligible(d))throw Error('receipt_not_eligible')
 const [plan,classes,accent]=plans[d.modalidad_2027]
 const chips=d.chips_delivered===true?'Tu kit de 2 chips NFC gratuitos ya figura entregado.':'Tu membresía incluye 2 chips NFC gratuitos de PR Tracking para identificar tus pertenencias. La entrega se coordina con la escuela.'
 const club='Tu PR Club 2027 está activa. Consultá los beneficios disponibles en tu perfil.'
 const benefits=[['Entrená con '+plan,classes],['PR Tracking',chips]]
 if(d.club_active===true)benefits.push(['Tarjeta PR Club 2027',club])
 const amount=currency(Number(d.monto)),period=periodLabel(d.periodo),paid=dateLabel(d.fecha_pago)
 const family=familyDiscount(d),familyLabel=family?'Núcleo familiar · importe individual'+(family.discount>0?' · descuento '+currency(family.discount):''):''
 const inner='<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid '+accent+';border-radius:16px;background:#242c21"><tr><td style="padding:18px 17px"><p style="font-size:10px;letter-spacing:2px;color:'+accent+';font-weight:bold;margin:0 0 8px">MEMBRESÍA ACREDITADA · ✓</p><p style="font-size:30px;line-height:1.1;font-weight:bold;letter-spacing:-.7px;color:#f5f6f3;margin:0 0 12px">'+h(plan)+'</p><p style="font-size:34px;line-height:1;font-weight:bold;color:'+accent+';margin:0 0 6px">'+h(amount)+'</p><p style="font-size:11px;color:#abb6a5;letter-spacing:1px;margin:0 0 16px">IMPORTE REGISTRADO</p>'+ (familyLabel?'<p style="font-size:12px;color:#dfff00;margin:0 0 14px">'+h(familyLabel)+'</p>':'') +'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #46503e"><tr><td style="padding-top:12px;font-size:11px;color:#abb6a5;">PERÍODO<br><strong style="display:block;margin-top:5px;font-size:13px;color:#f5f6f3">'+h(period)+'</strong></td><td align="right" style="padding-top:12px;font-size:11px;color:#abb6a5">FECHA DE PAGO<br><strong style="display:block;margin-top:5px;font-size:13px;color:#f5f6f3">'+h(paid)+'</strong></td></tr></table></td></tr></table><p style="margin:25px 0 2px;color:#dfff00;letter-spacing:1.5px;font-size:11px;font-weight:bold">LO QUE INCLUYE TU MEMBRESÍA</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0">'+benefits.map(([k,v])=>benefit(k,v)).join('')+'</table>'
 return wrap({tag:'CONFIRMACIÓN DE TESORERÍA',title:'Mensualidad abonada',subjectSuffix:' · '+plan,intro:'¡Hola, '+(d.nombre||'roller')+'! Ya registramos tu mensualidad. Te esperamos sobre ruedas.',inner,plain:['Tu membresía: '+plan,'Importe registrado: '+amount,'Período: '+period,'Fecha de pago: '+paid,...(familyLabel?[familyLabel]:[]),...benefits.map(([k,v])=>k+': '+v)],link:'/app/perfil#pr-membresia',cta:'Ver mi membresía',foot:'Este correo confirma el pago registrado; no solicita transferencias ni datos. Consultá tu cuenta para ver el estado actualizado.',preview:d.preview===true})
}
export function renderRecap(d){
 if(!validPeriod(d.period_start)||typeof d.cutoff_label!=='string'||!d.cutoff_label)throw Error('bad_recap')
 const rows=[],s=d.strava
 if(s?.status==='ok'&&num(s.km))rows.push(['Kilómetros Strava',new Intl.NumberFormat('es-UY',{maximumFractionDigits:2}).format(s.km)+' km'])
 else if(s?.status==='not_connected')rows.push(['Strava','Sin conexión'])
 else rows.push(['Strava','Datos no disponibles'])
 const a=d.homework
 if(a?.status==='ok'&&count(a.completed)&&count(a.assigned)&&a.completed<=a.assigned){
  const label=a.assigned===0?'Sin deberes asignados':a.completed===0?'Este mes no completaste tus deberes ('+a.assigned+' asignados)':a.completed+' de '+a.assigned+' completados'+(a.completed<a.assigned?' · '+(a.assigned-a.completed)+' pendientes':' · ¡Todos listos!')
  rows.push(['Deberes PR Training',label])
 }else rows.push(['Deberes PR Training','Datos no disponibles'])
 const c=d.attendance
 rows.push(['Asistencias',c?.status==='ok'&&count(c.count)?String(c.count)+' '+(c.count===1?'clase registrada':'clases registradas'):'Datos no disponibles'])
 const inner='<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#dfff00;border-radius:15px;"><tr><td style="padding:18px;color:#111411;"><p style="margin:0;font-size:11px;font-weight:bold;letter-spacing:2px">TU TEMPORADA EN MOVIMIENTO</p><p style="margin:7px 0 0;font-size:27px;font-weight:bold;letter-spacing:-.5px;text-transform:capitalize">'+h(periodLabel(d.period_start))+'</p></td></tr></table>'+rows.map(([k,v])=>stat(k,v)).join('')+'<p style="color:#d6dfd1;font-size:14px;line-height:1.5;margin:19px 0 0;">Cada salida, cada clase y cada intento cuentan. ¡A seguir rodando!</p>'
 return wrap({tag:'PR MONTHLY RECAP',title:'Así fue tu mes en PR',intro:'¡Hola, '+(d.nombre||'roller')+'! Mirá lo que registraste durante '+periodLabel(d.period_start)+'.',inner,plain:rows.map(([k,v])=>k+': '+v),link:'/app/mi-pr#pr-weekly',cta:'Ver mi resumen',foot:'Datos registrados al '+d.cutoff_label+' (hora de Uruguay). Las sincronizaciones posteriores pueden modificar tus estadísticas. Podés gestionar estos resúmenes en tu perfil cuando estén habilitados.',preview:d.preview===true})
}
export function endOfMonthWindow(now){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]))
 const year=+p.year,month=+p.month,last=new Date(Date.UTC(year,month,0)).getUTCDate()
 if(year!==2027||+p.day!==last||+p.hour<21||(+p.hour===21&&+p.minute<30))return null
 const next=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10)
 return {period_start:p.year+'-'+p.month+'-01',period_end:next,cutoff_label:p.day+'/'+p.month+'/'+p.year+' '+p.hour+':'+p.minute}
}
