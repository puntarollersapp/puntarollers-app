import {supabase} from '../../lib/supabase'
import QRCode from 'qrcode'
export const PREFIX='PRCUPON27:'
export const SAMPLE={id:'preview',name:'Alumno PR',age:25,status:'active',total:4,remaining:2,used:2,activated_on:'2027-01-11',expires_on:'2027-03-11',stamps:[{id:'demo1',date:'2027-01-11',title:'Clase grupal'},{id:'demo2',date:'2027-01-13',title:'Clase grupal'}]}
const KEY='pr-cuponeras-2027-devices'
export const normalizePhone=s=>{const d=String(s||'').replace(/\D/g,'');return /^5989\d{7}$/.test(d)?'0'+d.slice(3):/^9\d{7}$/.test(d)?'0'+d:d}
export const makeSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
export const prettyDate=s=>s?new Date(s.slice(0,10)+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'short',year:'numeric'}):'—'
export async function couponRpc(name,args={}){const {data,error}=await supabase.rpc('pr_coupon27_'+name,args);if(error)throw new Error(error.message);return data}
export function savedCards(phone){try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');return data.filter(d=>d.phone===normalizePhone(phone)&&/^[a-f0-9]{64}$/.test(d.secret))}catch{return []}}
export function rememberCard(phone,secret,id){
 try{const prev=JSON.parse(localStorage.getItem(KEY)||'[]');localStorage.setItem(KEY,JSON.stringify([...prev.filter(x=>x.id!==id),{phone:normalizePhone(phone),secret,id}]))}catch{}
}
export function forgetPhone(phone){try{const prev=JSON.parse(localStorage.getItem(KEY)||'[]');localStorage.setItem(KEY,JSON.stringify(prev.filter(x=>x.phone!==normalizePhone(phone))))}catch{}}
export async function qrImage(card){
 if(!card?.qr)return null;
 // The server issues one immutable token; the raster is built once on this device and reused.
 const key='pr-cuponera-static-qr:'+card.id+':'+card.qr;
 try{const cached=localStorage.getItem(key);if(cached?.startsWith('data:image/png;base64,'))return cached}catch{}
 const img=await QRCode.toDataURL(PREFIX+card.qr,{errorCorrectionLevel:'M',margin:3,width:512,color:{dark:'#0c1110',light:'#ffffff'}})
 try{localStorage.setItem(key,img)}catch{}
 return img
}
export async function resizePhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||file.size>15*1024*1024)throw new Error('Elegí una fotografía válida de hasta 15 MB.')
 const url=URL.createObjectURL(file)
 try{const img=new Image();img.src=url;await img.decode();let scale=Math.min(1,480/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);let ctx=canvas.getContext('2d');ctx.fillStyle='#eff7df';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let result=canvas.toDataURL('image/jpeg',.86);for(let q=.72;result.length>130000&&q>.25;q-=.12)result=canvas.toDataURL('image/jpeg',q);if(result.length>130000)throw new Error('No pude reducir la foto. Probá con otra.');return result}finally{URL.revokeObjectURL(url)}
}
