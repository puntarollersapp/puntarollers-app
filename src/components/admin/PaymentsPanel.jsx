import EditionBrand from "../EditionBrand"
import { Link } from 'react-router-dom'

// Single source of truth: all payment registration now goes through Tesorería PR.
export default function PaymentsPanel(){
  return <section className="rounded-3xl border border-violet-300/20 bg-gradient-to-br from-[#242047] to-[#111827] p-5 text-white">
    <p className="text-xs font-black uppercase tracking-widest text-emerald-200"><EditionBrand/> / FINANZAS</p>
    <h2 className="mt-2 text-2xl font-black">Tesorería PR</h2>
    <p className="mt-2 text-sm text-white/65">Todos los cobros, estados y movimientos se gestionan desde el módulo centralizado de Tesorería.</p>
    <Link to="/tesoreria" className="mt-4 block rounded-2xl bg-violet-500 px-5 py-3 text-center font-bold text-white">Abrir Tesorería</Link>
  </section>
}
