import {PersonalDistance} from './RankingExperience'
import './laVueltaExpansion.css'
import './laVuelta.css'
import './laVuelta2027.css'
import './vueltaOrbit2027.css'

// This launch deliberately excludes shared Strava-derived results, history and roster.
// Keep personal activity accessible without dummy collective figures.
export default function LaVueltaPreview({ viewer, profileId, periodDay }) {
  return <div className="vuelta">
    <header className="vuelta-hero">
      <span className="vuelta-kicker">PUNTA ROLLERS / DESAFÍO COLECTIVO</span>
      <h1>La Vuelta<span>.</span></h1>
      <p>Cada salida nos lleva más lejos.</p><span className="vuelta-tag">Edición 2027 · Punta Rollers</span>
    </header>
    <section className="vuelta-notice" role="status"><strong>Mapa y aportes colectivos · Próximamente</strong><p>Estamos preparando una fuente de datos compatible para compartir los desafíos. Tus registros personales siguen disponibles.</p></section>
    {profileId && <PersonalDistance viewer={viewer} profileId={profileId} periodDay={periodDay}/>}
  </div>
}
