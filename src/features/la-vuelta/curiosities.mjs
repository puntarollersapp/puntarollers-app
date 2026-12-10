export const WALKING_KMH=5
const nf = (n,d=1)=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:d}).format(n)
const positive=n=>Number.isFinite(Number(n))?Math.max(0,Number(n)):0
const fmtLength=k=>k<1?`${nf(k*1000,2)} m`:`${nf(k,2)} km`
const formatRatio=n=>n>=1000?nf(n,0):nf(n,2)
const ref=(name,url)=>({name,url})
const sources={
  golden:ref('Golden Gate Bridge District','https://www.goldengate.org/bridge/history-research/statistics-data/design-construction-stats/'),
  eiffel:ref('Torre Eiffel','https://www.toureiffel.paris/es/el-monumento/cifras-clave'),
  noaa:ref('NOAA Ocean Service','https://oceanservice.noaa.gov/facts/oceandepth.html'),
  tunnel:ref('Getlink / Eurotunnel','https://www.getlinkgroup.com/en/our-group/eurotunnel/channel-tunnel/'),
  fai:ref('Federación Aeronáutica Internacional','https://www.fai.org/news/statement-about-karman-line'),
  iss:ref('NASA · altitud de la EEI','https://fireballs.ndc.nasa.gov/mem/library/iss.html'),
  orbit:ref('NASA · órbita de la EEI','https://www.nasa.gov/missions/station/spot-the-station-frequently-asked-questions/'),
  moon:ref('NASA / JPL','https://www.jpl.nasa.gov/edu/resources/lesson-plan/modeling-the-earth-moon-system/'),
  intestine:ref('NCBI Bookshelf · Physiology, Small Bowel','https://www.ncbi.nlm.nih.gov/books/NBK532263/'),
  cells:ref('NCBI Bookshelf · Peripheral Blood Smear','https://www.ncbi.nlm.nih.gov/books/NBK263/'),
  skin:ref('Sender y cols., PLOS Biology','https://pmc.ncbi.nlm.nih.gov/articles/PMC4991899/'),
  water:ref('Servicio Geológico de EE. UU. (USGS)','https://www.usgs.gov/water-science-school/science/water-you-water-and-human-body'),
  light:ref('Instituto Nacional de Estándares y Tecnología (NIST)','https://www.nist.gov/si-redefinition/meet-constants'),
}
export const DISTANCES=[
  {id:'eiffel',km:.330,name:'la altura de la Torre Eiffel',source:sources.eiffel},
  {id:'golden',km:2.737,name:'cruzar el puente Golden Gate de punta a punta',source:sources.golden},
  {id:'challenger',km:10.935,name:'la profundidad del abismo Challenger',source:sources.noaa},
  {id:'tunnel',km:50.5,name:'ir de Inglaterra a Francia por el Eurotúnel',source:sources.tunnel},
  {id:'karman',km:100,name:'la altura que se usa como límite entre la Tierra y el espacio',headline:'Hasta el borde del espacio',source:sources.fai},
  {id:'iss',km:400,name:'subir hasta la órbita de la Estación Espacial Internacional',source:sources.iss},
  {id:'moon',km:3475,name:'cruzar la Luna de lado a lado por su centro',source:sources.moon},
]
const timeText=minutes=>{
  if(minutes<1) return 'Menos de 1 min'
  const min=Math.round(minutes)%60
  const h=Math.floor(Math.round(minutes)/60)
  return h?`${nf(h,0)} h${min?' '+min+' min':''}`:`${min} min`
}

export function factPicks(rawKm,edition=0) {
  const k=positive(rawKm)
  if(!k)return []
  const pick=(arr,index=edition)=>arr[((index%arr.length)+arr.length)%arr.length]
  const reached=DISTANCES.filter(d=>d.km<=k).reverse()
  // Default shows the latest reached comparison. Manual rotation also reveals upcoming ones.
  const geographic=[...reached,...DISTANCES.filter(d=>d.km>k)]
  const d=pick(geographic)
  const distance=k>=d.km
    ? {title:d.headline || `${formatRatio(k/d.km)} × esa distancia`,detail:d.headline ? `Si subiéramos en línea recta en vez de rodar, cruzaríamos el límite que se usa para decir «acá empieza el espacio»: 100 km de altura. Rodamos ${formatRatio(k/d.km)} veces esa distancia.` : `Comparalo con ${d.name}: ${fmtLength(d.km)}.`}
    : {title:`Nos separan ${fmtLength(d.km-k)}`,detail:`Eso falta para igualar esta referencia: ${d.name} (${fmtLength(d.km)}).`}
  const howLong=k*60/WALKING_KMH
  const ms=k/299792.458*1000
  const rows=[
    {id:'walk',title:timeText(howLong),detail:'Ese sería el tiempo caminando a 5 km/h, sin pausas. Es una estimación, no el tiempo real de patinaje.'},
    {id:'orbit',title:`${formatRatio(howLong/90)} órbitas`,detail:'Las vueltas a la Tierra que daría la Estación Espacial en el tiempo que tardaríamos caminando a 5 km/h. Una órbita tarda unos 90 min.',source:sources.orbit},
    {id:'light',title:ms<1?`${nf(ms*1000,2)} µs`:`${nf(ms,2)} ms`,detail:'Eso tarda la luz en recorrer nuestros kilómetros en el vacío. µs son microsegundos; ms son milisegundos.',source:sources.light},
  ]
  const cells = k*1e9/7.5
  const body=[
    {id:'cells',title:cells>=1e9?`${nf(cells/1e9,2)} mil millones`:`${nf(cells/1e6,2)} millones`,detail:'De glóbulos rojos puestos en fila, borde con borde. Uno mide unos 7,5 micrómetros de diámetro.',source:sources.cells},
    {id:'intestine',title:`${formatRatio(k/.007)} intestinos delgados`,detail:'Así de larga sería la fila si los estiráramos uno detrás de otro. Cada uno ronda 7 m según la referencia; la longitud varía.',source:sources.intestine},
    {id:'skin',title:`${formatRatio(k*1000/1.8)} superficies de piel`,detail:'Si nuestros kilómetros fueran una franja de 1 m de ancho, tendría esa área. Tomamos 1,8 m² de piel por adulto de referencia.',source:sources.skin},
    {id:'water',title:`${nf(k*1000/42,0)} personas de referencia`,detail:`Si pusiéramos una botella de 1 L por cada metro recorrido, juntaríamos ${nf(k*1000,0)} litros: tanta agua como contienen aproximadamente esas personas de 70 kg, usando 60 % de agua corporal como ejemplo.`,source:sources.water},
  ]
  return [
    {id:d.id,tone:'map',label:'Mundo insólito',...distance,source:d.source},
    {...pick(rows),tone:'walk',label:'Cuestión de tiempo'},
    {...pick(body),tone:'lap',label:'El cuerpo en números'},
  ]
}

export const FACT_EDITIONS=84 // ciclo común para 7 lugares, 3 tiempos y 4 comparaciones del cuerpo

