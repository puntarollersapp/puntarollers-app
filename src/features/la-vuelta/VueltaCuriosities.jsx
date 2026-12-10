import { CURIOSITY_SOURCES, ROUTE_COMPARISONS, TRACK_LAP_METRES, WALKING_KMH, curiosityMetrics, formatCuriosityKm as number, walkingTime } from './curiosities.mjs'

const routeLabel = (r) => r.roundTrip ? `Punta del Este ↔ ${r.place}` : `Punta del Este → ${r.place}`

function Fact({tone,label,title,children}) {
  return <article className="vuelta-fact" data-tone={tone}><span>{label}</span><h3>{title}</h3><p>{children}</p></article>
}

export default function VueltaCuriosities({km}) {
  const d=curiosityMetrics(km)
  const compare=d.route || d.next
  return <section className="vuelta-curiosities" aria-label="Curiosidades de la distancia">
    <span className="vuelta-kicker">EL VIAJE EN NÚMEROS</span>
    <h2>¿Sabías que…?</h2>
    <p>El total de la escuela, visto de otra forma.</p>
    <div className="vuelta-facts">
      {compare && <Fact tone="map" label={d.route ? 'Hito de distancia' : 'Primera comparación'} title={routeLabel(compare)}>
        {d.route ? `Ya sumamos los ${number(compare.km)} km de esa distancia aproximada${compare.roundTrip ? ', contando ida y vuelta' : ' por ruta'}.` : `Faltan ${number(d.gap)} km para igualar esa distancia aproximada por ruta.`}
      </Fact>}
      <Fact tone="walk" label="Si lo hiciéramos a pie" title={d.km ? walkingTime(d.walkingMinutes) : 'Cada salida cuenta'}>
        {d.km ? `Ese sería el tiempo de caminata a ${WALKING_KMH} km/h, sin pausas. Es una estimación.` : 'Cuando sumemos kilómetros, acá vas a ver a cuánta caminata equivalen.'}
      </Fact>
      {d.km>0 && <Fact tone="lap" label="En una pista de atletismo" title={d.lapCount > 0 ? `${number(d.lapCount)} ${d.lapCount===1?'vuelta completa':'vueltas completas'}` : `${number(d.km*1000)} m`}>
        {d.lapCount > 0 ? `Vueltas enteras en una pista estándar de ${TRACK_LAP_METRES} m.` : `Son los primeros metros de una vuelta de ${TRACK_LAP_METRES} m.`}
      </Fact>}
    </div>
    {d.next&&d.route&&<p className="vuelta-next-fact">En <strong>{number(d.gap)} km</strong> aparece una nueva comparación.</p>}
    <details className="vuelta-fact-index">
      <summary>Ver la lista de comparaciones</summary>
      <ul>{ROUTE_COMPARISONS.map(r=><li key={r.place+String(r.roundTrip)}><span>{routeLabel(r)}</span><strong>{number(r.km)} km</strong></li>)}</ul>
      <small>Distancias aproximadas, no circuitos sugeridos. Las idas y vueltas duplican el tramo de ida. Fuentes: <a href={CURIOSITY_SOURCES.roads} target="_blank" rel="noreferrer">Intendencia de Maldonado</a> y <a href={CURIOSITY_SOURCES.athletics} target="_blank" rel="noreferrer">World Athletics</a>.</small>
    </details>
  </section>
}
