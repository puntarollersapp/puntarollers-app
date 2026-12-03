import { gymSnapshots, gymSnapshotMembership } from './pr-go-gym-snapshots.mjs'

const GYMS = [['blue', 'BLUE', 'Claudio'], ['green', 'GREEN', 'David'], ['pink', 'PINK', 'Lucía']]
const leaderText = {
  snapshot_unavailable: 'Instantánea no disponible',
  not_in_gym_snapshot: 'Sin registro en este gimnasio',
  identity_unavailable: 'Identidad no incluida en el resumen',
}
const date = new Intl.DateTimeFormat('es-UY', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Montevideo',
})

export default function PRGoGymComparison({ summary }) {
  const snapshots = gymSnapshots(summary)
  return <section className="prgcc-panel prgcc-gym-comparison">
    <div className="prgcc-head"><div>
      <p className="prgcc-kicker">GYMS · SOLO LECTURA</p>
      <h3>Gimnasios oficiales</h3>
      <p>La beta y la prueba móvil guardan registros separados. No se suman ni representan al piloto original.</p>
    </div></div>
    <div className="prgcc-gym-sources" aria-label="Fuentes consultadas">
      {snapshots.map(snapshot => <div key={snapshot.id}>
        <strong>{snapshot.label}</strong>
        <small>{snapshot.id}</small>
        <small>{snapshot.available
          ? <>{snapshot.updatedAt ? <>Última escritura: <time dateTime={snapshot.updatedAt}>{date.format(new Date(snapshot.updatedAt))}</time></> : 'Fecha no disponible'} · Revisión {snapshot.revision ?? '—'}</>
          : 'Sin instantánea disponible'}</small>
        {snapshot.available && <small>Perfiles: {snapshot.players ?? '—'} · Sin gimnasio: {snapshot.unassigned ?? '—'}</small>}
      </div>)}
    </div>
    <div className="prgcc-gym-grid prgcc-gym-compare-grid">
      {GYMS.map(([id, name, leader]) => <article key={id} data-gym={id}>
        <img className="prgcc-gym-art" src={'/prgo-art/' + id + '.webp'} alt="" loading="lazy" />
        <h3>{name}</h3>
        <p>Líder oficial: <b>{leader}</b></p>
        {snapshots.map(snapshot => {
          const view = gymSnapshotMembership(snapshot, id)
          return <div className="prgcc-gym-source-row" key={snapshot.id}>
            <h4>{snapshot.label}</h4>
            <dl>
              <div><dt>Miembros registrados</dt><dd>{view.members ?? '—'}</dd></div>
              <div><dt>Alumnos registrados</dt><dd>{view.students ?? 'Sin desglose'}</dd></div>
              <div><dt>Líder sincronizado</dt><dd>{leaderText[view.leader]}</dd></div>
            </dl>
          </div>
        })}
      </article>)}
    </div>
    <p>Cuando hay miembros, el resumen no identifica cuáles son alumnos o líderes. El balance se calcula en el backend de juego y no se modifica desde acá.</p>
  </section>
}
