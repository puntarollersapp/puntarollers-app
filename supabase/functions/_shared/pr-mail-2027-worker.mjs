import {renderReceipt,receiptEligible} from './pr-mail-2027.mjs';
const safeEmail=e=>typeof e==='string'&&e.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e)&&!/@[^@]*\.(invalid|test|example|local)$/i.test(e)&&!/[\r\n]/.test(e);
export function receiptMessage(source,job){
 if(!source||source.status!=='ok'||source.profile_id!==job.profile_id||!safeEmail(source.email)||source.verified!==true)return null;
 const d=source.payment,p=job.source;
 if(!receiptEligible(d)||d.periodo!==job.period||d.payment_id!==p.payment_id||
 d.modalidad_2027!==p.modalidad_2027||Number(d.monto)!==Number(p.monto)||d.fecha_pago!==p.fecha_pago||
 (d.family_payment_id??null)!==(p.family_payment_id??null)||
 (d.family_payment_id!=null&&Number(d.family_base_amount)!==Number(p.family_base_amount)))return null;
 return {to:source.email,...renderReceipt({...d,nombre:source.nombre,club_active:source.club_active===true,chips_delivered:source.chips_delivered===true})};
}
export async function processReceipt(job,io){
 if(job.kind!=='receipt')return 'ignored';
 const complete=(state,provider=null,reason=null)=>io.complete(job,state,provider,reason);
 try{
  const proposed=receiptMessage(await io.source(job),job);
  if(!proposed){await complete('review',null,'source_or_contact_unverified');return 'review';}
  const frozen=await io.prepare(job,proposed);
  if(!frozen||['to','subject','html','text'].some(k=>frozen[k]!==proposed[k])){
   await complete('review',null,'source_changed');return 'review';
  }
  // Revalidate on every attempt immediately before delivery.
  const current=receiptMessage(await io.source(job),job);
  if(!current||['to','subject','html','text'].some(k=>current[k]!==frozen[k])){
   await complete('review',null,'source_changed');return 'review';
  }
  const result=await io.send(frozen,'pr-mail-2027/'+job.id);
  if(result?.id){return await complete('sent',result.id)?'sent':'unknown';}
  const review=result?.permanent===true;
  await complete(review?'review':'retry',null,review?'provider_rejected':'provider_uncertain');
  return review?'review':'retry';
 }catch{
  // A failure to mark completion after the provider accepts is ambiguous; same
  // persisted payload / idempotency key is reused within the bounded lease window.
  try{await complete('retry',null,'worker_uncertain');}catch{}
  return 'retry';
 }
}
