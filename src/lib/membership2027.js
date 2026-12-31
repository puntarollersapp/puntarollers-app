export const MEMBERSHIP_START='2027-01-01'
export const MEMBERSHIP_PLANS=[
 {id:'standard',name:'Standard',price:null,days:['Miércoles','Sábado'],turn:'Sin cambio de turno',description:'Tenés acceso a la clase de los miércoles y a 1 clase los sábados, sin cambio de horario.'},
 {id:'libre',name:'Pase Libre',price:2000,days:['Lunes','Miércoles','Sábado'],turn:'Sin cambio de turno',description:'Tenés acceso a las clases de los lunes y miércoles y a 1 clase los sábados, sin cambio de turno.'},
 {id:'vip',name:'Pase Libre VIP',price:2200,days:['Lunes','Miércoles','Sábado'],turn:'Con cambio de turno',description:'Tenés acceso a las clases de los lunes y miércoles y a 1 clase los sábados. Si no podés ir de mañana al aire libre, podés asistir al turno de pista de tarde/noche, o viceversa. Siempre una sola clase por sábado.'}
]
export const membershipPlan=id=>MEMBERSHIP_PLANS.find(p=>p.id===id)||null
export function membershipForDue(due){
 if(!due||typeof due.periodo!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(due.periodo)||due.periodo<MEMBERSHIP_START||!['pagado','bonificado','acuerdo'].includes(due.estado))return null
 return membershipPlan(due.modalidad_2027)
}
// The profile is a credential, not a catalog. An explicit active due is the
// only source of a named plan; never substitute a demonstration or infer by amount.
export function membershipCardState(due,paymentStatus){
 if(paymentStatus?.personal)return {kind:'personal',plan:null}
 const plan=paymentStatus?.badge==='ACTIVA'?membershipForDue(due):null
 return plan?{kind:'active',plan}:{kind:'status',plan:null}
}
export function paymentAmountForPlan(id,standardAmount){
 const plan=membershipPlan(id);if(!plan)return null
 return plan.price??standardAmount
}
export function validMembershipAmount(id,amount){
 const plan=membershipPlan(id);return Boolean(plan&&Number.isFinite(Number(amount))&&Number(amount)>0&&Number(amount)<=1000000&&(plan.price===null||Number(amount)===plan.price))
}

// One transparent comparison basis: four weeks, all included classes attended.
// Never infer a membership from the paid amount.
export function approximateClassValue(id,amount){
 const plan=membershipPlan(id), fee=Number(amount)
 if(!plan||!Number.isFinite(fee)||fee<=0)return null
 const classes=plan.days.length*4
 return {fee,classes,value:Math.round(fee/classes)}
}

export const JANUARY_2027_PERIOD='2027-01-01'
// Only a fresh, self-scoped response from the official read RPC may create this notice.
// No missing local query, cached December payment, unknown state or amount infers a plan.
export function ownJanuaryMembership(raw,profileId){
 if(!profileId||raw?.eligible!==true||String(raw.profile_id)!==String(profileId)||raw.periodo!==JANUARY_2027_PERIOD
  ||typeof raw.today!=='string'||!/^2027-01-(0[1-9]|[12][0-9]|3[01])$/.test(raw.today))return null
 if(raw.due!==null&&(!raw.due||raw.due.periodo!==JANUARY_2027_PERIOD||!['pendiente','vencido','pagado','bonificado','acuerdo'].includes(raw.due.estado)))return null
 return {profileId:String(profileId),today:raw.today,due:raw.due}
}
export function januaryMembershipPending(snapshot){
 if(!snapshot||(snapshot.due!==null&&!['pendiente','vencido'].includes(snapshot.due?.estado)))return null
 const plan=membershipPlan(snapshot.due?.modalidad_2027)
 const amount=plan&&validMembershipAmount(plan.id,snapshot.due?.monto)?Number(snapshot.due.monto):null
 const deadlinePassed=snapshot.today>'2027-01-10'
 return {planName:plan?.name||null,amount,deadlinePassed}
}
