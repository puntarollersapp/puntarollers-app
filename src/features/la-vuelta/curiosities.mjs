export const CURIOSITY_SOURCES = Object.freeze({
  roads:'https://www.maldonado.gub.uy/sites/default/files/2024-03/Caminos%20de%20la%20Vid%20y%20los%20Olivos.pdf',
  athletics:'https://worldathletics.org/disciplines/sprintes/400-metres',
})
const destinations = [
  ['Maldonado',5.67,18,false], ['José Ignacio',34,19,true],
  ['Piriápolis',46.7,41,true], ['Garzón',67.6,19,true], ['Aiguá',91.2,19,true],
  ['Montevideo',138,42,true], ['Chuy',220,42,true], ['Colonia',305,42,true], ['Fray Bentos',426,42,false],
]
export const ROUTE_COMPARISONS = destinations.flatMap(([place,km,page,roundTrip])=> [
  {place,km,page,roundTrip:false},
  ...(roundTrip ? [{place,km:Math.round(km*200)/100,page,roundTrip:true}] : []),
]).sort((a,b)=>a.km-b.km)
export const WALKING_KMH = 5
export const TRACK_LAP_METRES = 400
const number = new Intl.NumberFormat('es-UY',{maximumFractionDigits:2})
export const formatCuriosityKm = n => number.format(n)
export function curiosityMetrics(rawKm) {
  const n = Number(rawKm)
  const km = Number.isFinite(n) && n > 0 ? n : 0
  const distance = Math.floor(km*1e6+1e-6)/1e6
  const route = ROUTE_COMPARISONS.findLast(entry=>entry.km <= distance) || null
  const next = ROUTE_COMPARISONS.find(entry=>entry.km > distance) || null
  const walkingMinutes = Math.round(distance*60/WALKING_KMH)
  return {km:distance,route,next,gap:next ? Math.ceil((next.km-distance)*100-1e-7)/100 : null,walkingMinutes,lapCount:Math.floor(distance*1000/TRACK_LAP_METRES+1e-8)}
}
export function walkingTime(minutes) {
  if (minutes===0) return 'Menos de 1 min'
  const hours = Math.floor(minutes/60)
  const rest = minutes%60
  return hours ? `${number.format(hours)} h${rest ? ` ${rest} min` : ''}` : `${rest} min`
}
