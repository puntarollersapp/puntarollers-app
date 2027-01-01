import { useMemo } from 'react'
import VueltaCuriosities from './VueltaCuriosities'
import { VueltaCommunity } from './VueltaCommunity'
import VueltaRewardLine, {VueltaGuide} from './VueltaRewardLine'
import './laVueltaExpansion.css'
import VueltaHistory from './VueltaHistory'
import {JourneyMap,PersonalDistance} from './RankingExperience'
import './laVuelta.css'
import './laVuelta2027.css'
import './vueltaOrbit2027.css'

const GOAL = 1200
const COMMUNITY_GOAL = 25
const MILESTONES = [400, 800, GOAL]
export default function LaVueltaPreview({ participants = [], liveReady = false, viewer, profileId, periodDay, showHistory = false }) {
  const roster = useMemo(()=>liveReady
    ? participants.filter(row=>Number.isFinite(Number(row.km)) && Number(row.km)>0).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'es-UY'))
    : [],[participants,liveReady])
  const km = roster.reduce((sum,row)=>sum+Number(row.km),0)
  return <div className="vuelta">
    <header className="vuelta-hero">
      <span className="vuelta-kicker">PUNTA ROLLERS / DESAFÍO COLECTIVO</span>
      <h1>La Vuelta<span>.</span></h1>
      <p>Cada salida nos lleva más lejos.</p><span className="vuelta-tag">Mes en curso · Punta Rollers</span>
    </header>
    {!liveReady ? <p className="vuelta-notice" role="status">Esperando los kilómetros confirmados del mes. No mostramos datos de ejemplo.</p> : <>
      <p className="vuelta-notice">Kilómetros confirmados y compartidos del mes calendario · edición 2027.</p>
      <JourneyMap roster={roster} km={km} goal={GOAL} countGoal={COMMUNITY_GOAL}/>
      {profileId && <PersonalDistance viewer={viewer} profileId={profileId} periodDay={periodDay}/>}
      <VueltaRewardLine km={km} milestones={MILESTONES} people={roster.length} countGoal={COMMUNITY_GOAL}/>
      <details className="rk27-alternates"><summary>En órbita y energía colectiva ↗</summary><VueltaCommunity roster={roster} km={km} goal={GOAL} isDemo={false} countGoal={COMMUNITY_GOAL}/></details>
      {showHistory && <VueltaHistory/>}
      <details className="lv-discover"><summary><span>01</span><div><strong>Cómo participar</strong><small>Reglas de distancia y participación</small></div><b aria-hidden="true">+</b></summary><VueltaGuide/></details>
      <details className="lv-discover"><summary><span>02</span><div><strong>Curiosidades</strong><small>El viaje en números y reacciones</small></div><b aria-hidden="true">+</b></summary><VueltaCuriosities km={km} viewer={viewer}/></details>
    </>}
    {!liveReady && <>{profileId && <PersonalDistance viewer={viewer} profileId={profileId} periodDay={periodDay}/>}{showHistory && <VueltaHistory/>}</>}
  </div>
}

