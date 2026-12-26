import {approximateClassValue} from '../lib/membership2027'
import './membership-class-value.css'

const money=value=>'$ '+new Intl.NumberFormat('es-UY',{maximumFractionDigits:0,useGrouping:'always'}).format(value)
export default function MembershipClassValue({planId,amount,example=false}){
 const info=approximateClassValue(planId,amount)
 return <details className="pr27-class-value">
  <summary>Valor aprox. por clase <span aria-hidden="true">⌄</span></summary>
  <div className="pr27-class-value-body">
   {info?<><strong>{money(info.value)} <small>/ clase</small></strong>
    {example&&<small>Ejemplo con una cuota de {money(info.fee)}.</small>}
    <p>Estimado sobre {info.classes} clases incluidas en 4 semanas, asistiendo a todas. Puede variar según el calendario.</p></>:<p>Se calcula con tu cuota real cuando Tesorería la acredita.</p>}
  </div>
 </details>
}
