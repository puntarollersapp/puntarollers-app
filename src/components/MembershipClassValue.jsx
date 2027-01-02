import './membership-class-value.css'

export default function MembershipClassValue(){
 return <details className="pr27-class-value">
  <summary>Valor efectivo por clase <span aria-hidden="true">⌄</span></summary>
  <div className="pr27-class-value-body">
   <p>Al cierre del mes, calculamos el valor de cada clase con la mensualidad que realmente abonaste y las asistencias registradas con tu QR.</p>
   <p>Si todavía no tenés una mensualidad acreditada o no registraste asistencias, no se calcula. Es informativo y no implica ningún cargo adicional.</p>
  </div>
 </details>
}
