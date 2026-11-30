const hours={common:null,rare:null,epic:48,legendary:12,mythic:2}
export const preparationFields=[['description','Descripción'],['front','Frente'],['back','Reverso universal'],['location','Coordenadas'],['safety','Confirmación del lugar'],['reference','Foto de referencia'],['hint','Pista'],['schedule','Ventana prevista válida']]
export function preparation(row,back,now=Date.now()){
 const e=row.entry||{},duration=hours[e.rarity],loc=e.location,start=Date.parse(e.startsAt),end=Date.parse(e.endsAt)
 const location=!!loc&&Number.isFinite(loc.lat)&&Number.isFinite(loc.lon)&&Math.abs(loc.lat)<=90&&Math.abs(loc.lon)<=180
 return {description:typeof e.description==='string'&&!!e.description.trim(),front:!!e.imageKey,back:!!back,location,safety:e.locationSafetyConfirmed===true&&location,reference:!!e.referenceImageKey,hint:typeof e.hint==='string'&&!!e.hint.trim(),schedule:duration===null?e.endsAt==null:Number.isFinite(duration)&&Number.isFinite(start)&&Number.isFinite(end)&&end-start===duration*3600000&&end>now}
}
export const prepared=(row,back,now=Date.now())=>Object.values(preparation(row,back,now)).every(Boolean)
