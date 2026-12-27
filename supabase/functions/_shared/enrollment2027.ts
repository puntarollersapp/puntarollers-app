// Registration metadata only, never infer membership from amount or mark payments.
export function enrollment2027Plan(row: {modalidad?: unknown; modalidad_2027?: unknown}) {
 if(row?.modalidad!=="grupales") return null;
 switch(row.modalidad_2027) {
  case "standard": return {name:"Standard",price:1700,description:"Miércoles y una clase fija los sábados, sin cambio de turno."};
  case "libre": return {name:"Pase Libre",price:2000,description:"Lunes, miércoles y una clase fija los sábados, sin cambio de turno."};
  case "vip": return {name:"Pase Libre VIP",price:2200,description:"Lunes, miércoles y una clase los sábados. Si no podés asistir de mañana al aire libre, podés ir al turno de pista de tarde/noche, o viceversa. Una sola clase por sábado."};
  default:return null;
 }
}
export function enrollment2027Detail(row: {modalidad?:unknown;modalidad_2027?:unknown}) {
 const plan=enrollment2027Plan(row);if(!plan)return "";
 return '<p><strong>Membresía elegida:</strong> '+plan.name+'</p><p>'+plan.description+'</p><p><strong>Cuota habitual:</strong> $'+plan.price.toLocaleString("es-UY")+' UYU. Ciclo mensual del 10 al 10, fecha límite día 10. Nuevos turnos desde la segunda semana de enero.</p>';
}
