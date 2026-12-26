import './seal-entry-edition-2027.css'

// While verifying identity, show only an unbranded neutral status. The edition
// artwork is allowed exclusively after the owner has been confirmed.
export default function Edition2027Loading({verified=false, unavailable=false,onRetry,classicHref}) {
 if(!verified) return <div className="pr27-entry-neutral" role={unavailable?'alert':'status'} aria-label={unavailable?'No pudimos verificar tu sesión':'Verificando sesión'}>
  <div className="pr27-entry-neutral-inner">
   <span className="pr27-entry-neutral-dot" aria-hidden="true"/>
   <p>{unavailable?'No pudimos verificar tu sesión':'Cargando…'}</p>
   {unavailable&&<><small>Tu cuenta y tu progreso siguen intactos.</small><button type="button" onClick={onRetry}>Reintentar</button><a href={classicHref}>Entrar a la versión anterior</a></>}
  </div>
 </div>
 return <div className="pr27-seal-entry" role="status" aria-label="Cargando Punta Rollers 2027">
  <div className="pr27-seal-aurora" aria-hidden="true"><i/><i/><i/></div>
  <div className="pr27-seal-entry-top"><span>PR / EST. 2016</span><span>SEASON <b>27</b></span></div>
  <div className="pr27-seal-entry-center">
   <div className="pr27-seal-orbit" aria-hidden="true"><i/><i/></div>
   <figure className="pr27-seal-logo"><img src="/pr-app-icons-2027/icon-512.png" width="512" height="512" alt="Punta Rollers" fetchPriority="high"/></figure>
   <div className="pr27-seal-wordmark">PUNTA<span>ROLLERS</span></div>
   <p className="pr27-seal-year">T E M P O R A D A &nbsp; 2 0 2 7</p>
  </div>
  <div className="pr27-seal-footer"><span>Preparando tu experiencia</span><div className="pr27-seal-progress" aria-hidden="true"><i/></div><small>DESDE 2016 · UNA NUEVA ETAPA</small></div>
 </div>
}
