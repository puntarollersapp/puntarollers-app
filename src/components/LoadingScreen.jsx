import { useId } from 'react'
import art from '../assets/pr-christmas-loader.webp'
import './LoadingScreen.css'

export default function LoadingScreen() {
  const id = useId()
  const upper = `${id}-upper`
  const lower = `${id}-lower`
  return (
    <div className="pr-holiday-loader" role="status" aria-label="Cargando temporada navideña de Punta Rollers">
      <div className="pr-holiday-loader__bokeh" aria-hidden="true" />
      <div className="pr-holiday-loader__title" aria-hidden="true">
        <span className="pr-holiday-loader__eyebrow">Cargando</span>
        <span className="pr-holiday-loader__caption">Temporada navideña</span>
      </div>
      <div className="pr-holiday-loader__body">
        <div className="pr-holiday-loader__scene" aria-hidden="true">
          <div className="pr-holiday-loader__glow" aria-hidden="true" />
        <svg className="pr-holiday-loader__art" viewBox="0 0 805 890" width="805" height="890" aria-hidden="true">
          <defs>
            <clipPath id={upper}><rect x="0" y="0" width="805" height="508" /></clipPath>
            <clipPath id={lower}><rect x="0" y="507" width="805" height="383" /></clipPath>
          </defs>
          <image href={art} width="805" height="890" clipPath={`url(#${upper})`} />
          <g className="pr-holiday-loader__swing">
            <image href={art} width="805" height="890" clipPath={`url(#${lower})`} />
          </g>
        </svg>
        <div className="pr-holiday-loader__twinkle" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></div>
        </div>
        <div className="pr-holiday-loader__progress" aria-hidden="true">
          <div className="pr-holiday-loader__rail" />
        </div>
      </div>
    </div>
  )
}
