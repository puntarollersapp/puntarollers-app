import './seal-entry-edition-2027.css'

// Resolve identity without showing the new campaign to unverified accounts.
export default function Edition2027Loading({verified=false, unavailable=false,onRetry,classicHref}) {
 if(!verified) return <div className="pr27-entry-neutral" role={unavailable?'alert':'status'} aria-label={unavailable?'No pudimos verificar tu sesión':'Verificando sesión'}>
  <div className="pr27-entry-neutral-inner">
   <span className="pr27-entry-neutral-dot" aria-hidden="true"/>
   <p>{unavailable?'No pudimos verificar tu sesión':'Cargando…'}</p>
   {unavailable&&<><small>Tu cuenta y tu progreso siguen intactos.</small><button type="button" onClick={onRetry}>Reintentar</button><a href={classicHref}>Entrar a la versión anterior</a></>}
  </div>
 </div>
 return <div className="pr27-seal-entry" role="status" aria-label="Cargando Punta Rollers 2027">
  <div className="pr27-seal-aurora" aria-hidden="true"><i/><i/></div>
  <div className="pr27-seal-entry-top"><span>PUNTA DEL ESTE · URUGUAY</span><span>EST. 2016</span></div>
  <div className="pr27-seal-entry-center">
   <div className="pr27-seal-orbit" aria-hidden="true"/>
   <figure className="pr27-seal-logo"><img src="/pr-app-icons-2027/icon-512.png" width="512" height="512" alt="Punta Rollers" fetchPriority="high"/></figure>
   <div className="pr27-seal-wordmark">PUNTA<span>ROLLERS</span></div>
   <p className="pr27-seal-year"><span/> TEMPORADA 2027 <span/></p>
  </div>
  <div className="pr27-seal-footer"><span>Cargando tu experiencia</span><div className="pr27-seal-progress" aria-hidden="true"><i/></div><small>UNA NUEVA VUELTA EMPIEZA ACÁ</small></div>
 </div>
}
