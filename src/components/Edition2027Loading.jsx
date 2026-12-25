export default function Edition2027Loading({unavailable=false,onRetry,classicHref}) {
  return <div className="pr27-loading" role={unavailable?'alert':'status'} aria-label={unavailable?'No pudimos verificar la temporada 2027':'Cargando Punta Rollers'}>
    <div className="pr27-loading-mark" aria-hidden="true"><span>PR</span><i>27</i></div>
    <span className="pr27-loading-kicker">PUNTA ROLLERS · 2027</span>
    <h1>{unavailable?'No pudimos verificar tu sesión':'En movimiento.'}</h1>
    {!unavailable?<span className="pr27-loading-track" aria-hidden="true"><i/></span>:<>
      <p>Tu cuenta y tu progreso siguen intactos.</p>
      <button type="button" className="pr27-loading-retry" onClick={onRetry}>Reintentar</button>
      <a href={classicHref}>Entrar a la versión anterior</a>
    </>}
  </div>
}
