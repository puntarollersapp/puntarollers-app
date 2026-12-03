import { preparationGuide } from './pr-go-setup-guide.mjs'

export default function PRGoSetupGuide({ catalog, onChange }) {
  const guide = preparationGuide(catalog)
  const next = guide.steps.find(step => step.id === guide.next)
  return <section className="prgcc-panel prgcc-setup" aria-labelledby="prgo-setup-title">
    <div className="prgcc-head">
      <div><p className="prgcc-kicker">PREPARACIÓN PRIVADA</p>
        <h3 id="prgo-setup-title">Por dónde seguir</h3>
        <p>Estos pasos preparan contenido. No publican Items, habilitan canjes ni activan recompensas.</p>
      </div>
      <button type="button" className="prgcc-primary" onClick={() => onChange(next.id)}>{next.title} ›</button>
    </div>
    {guide.known && !guide.validCatalog && <p className="prgcc-error">No se pudo confirmar la estructura del catálogo. Revisá Conexión antes de cargar contenido.</p>}
    <details className="prgcc-setup-details">
      <summary>Ver guía y lista previa al lanzamiento</summary>
      <ol>{guide.steps.map(step => <li key={step.id}>
        <div><strong>{step.title}</strong><p>{step.detail}</p>
          {step.total !== null && <small>{step.value === null ? 'Sin datos confirmados' : step.value + '/' + step.total + ' con esos datos'}</small>}
        </div>
        <button type="button" onClick={() => onChange(step.id)} aria-label={'Abrir módulo: ' + step.title}>Abrir ›</button>
      </li>)}</ol>
      <p><strong>Antes de lanzar:</strong> comprobar una carga y descarga reales; probar APK y regreso en Android; verificar identidad, Tesorería y recompensas sin duplicados; autorizar publicación. Estos pasos requieren evidencia por separado.</p>
    </details>
  </section>
}
