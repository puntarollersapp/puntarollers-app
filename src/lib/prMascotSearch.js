// Local member navigation directory. Never enumerate application routes, private
// data or admin actions. Links continue to use their existing access controls.
const entries = [
 ['qr','QR de clase','Registrá tu asistencia con tu QR personal.','Identidad','/app/qr-id','qr codigo clave asistencia escanear tarjeta identificar clase'],
 ['workshop','Tu Taller','Aprendé a rotar tus ruedas y registrá su mantenimiento.','Patinaje','/app/perfil#pr-taller','ruedas patines rotar rotacion rulemanes mantenimiento desgaste fecha taller cambiar'],
 ['tasks','Tareas','Encontrá los deberes del mes y tus desafíos Dúo.','Entrenamiento','/app/tareas','tarea deber ejercicio duo desafio completar entrenar codigo'],
 ['feed','RollerFeed','Mirá las novedades y publicaciones de la comunidad.','Comunidad','/app/actividad','noticias publicaciones feed rollerfeed fotos historias comunidad novedades'],
 ['rclips','RClips','Descubrí videos de Punta Rollers y compartí tus propios clips.','Comunidad','/app/actividad?rclips=1','rclip rclips clip clips video videos cortos swipe subir guardar'],
 ['publish','Publicar en RollerFeed','Compartí una foto o una publicación.','Comunidad','/app/actividad?publicar=1','publicar compartir subir foto post video crear publicacion'],
 ['profile','Mi perfil','Tu identidad, foto, datos y membresía.','Identidad','/app/perfil','perfil foto nombre datos cuenta miembro mensualidad membresia cuota pago cambiar contraseña pin'],
 ['membership','Mi membresía','Consultá tu modalidad y cuota en tu perfil.','Identidad','/app/perfil#pr-membresia','membresia pago mensualidad cuota precio importe pase libre vip standard estandar vencimiento'],
 ['mypr','Mi PR','Tus herramientas y beneficios en un solo lugar.','Identidad','/app/mi-pr','mi pr herramientas identidad credenciales beneficios'],
 ['go','PR GO','Descubrí el juego, gimnasios y conquistas.','Patinaje','/app/pr-go?vista=lanzamiento','pr go prgo juego gimnasios equipo conquista territorio xp monedas niveles roller dex cromos postales'],
 ['ranking','La Vuelta y metas','Seguí los kilómetros y objetivos compartidos.','Entrenamiento','/ranking-semanal','ranking vuelta kilometros km metas energia colectiva grupo distancia participacion'],
 ['activity','Mi actividad','Revisá tus recorridos y el registro de actividad.','Entrenamiento','/app/entrenamiento','actividad salida recorrido gps historial kilometros km strava calorias distancia entrenamientos'],
 ['ecosystem','Ecosistema','Explorá tu progreso y estadísticas.','Entrenamiento','/app/ecosistema','ecosistema graficas estadisticas progreso calendario actividad'],
 ['active','PR Active','Consultá tu actividad y evolución.','Entrenamiento','/app/ecosistema/active','active actividad evolucion graficas progreso'],
 ['orbit','PR Orbit','Explorá tu conexión con la comunidad.','Comunidad','/app/ecosistema/orbit','orbit orbita red comunidad conexiones'],
 ['patch','PR Patch','Explorá marcos y logros.','Identidad','/app/ecosistema/patch','patch marcos insignias logros'],
 ['community','Comunidad','Encontrá amigos y organizá salidas.','Comunidad','/app/comunidad','amigos personas patinar salida meetup invitar crear encuentro comunidad niveles grupos'],
 ['messages','Mis mensajes','Abrí tus conversaciones.','Comunidad','/app/mensajes','mensajes chat conversar conversaciones contacto'],
 ['map','RollerMap','Explorá lugares y grupos para patinar.','Patinaje','/app/rollermap','mapa lugares skatepark donde patinar escuela ciudad rollermap'],
 ['pass','PR Pass','Conocé los beneficios de tu membresía.','Identidad','/app/prcard','pr pass pr card tarjeta descuentos comercios beneficios credencial'],
 ['collectibles','Coleccionables','Accedé a tus cartas y colección.','Identidad','/app/cartas','coleccionables cartas album stickers cromos coleccion tarjetas','cards'],
 ['badges','Insignias','Revisá tus reconocimientos y logros.','Identidad','/app/insignias','insignias logros premios medallas reconocimientos'],
 ['kids','Mis hijos','Accedé a los perfiles familiares autorizados.','Identidad','/kids','hijos niños kids familia perfil familiar parental','family'],
 ['music','PR Music','Encontrá música para rodar.','Patinaje','/app/musica','musica playlist canciones escuchar'],
 ['store','PR Store','Explorá los productos de Punta Rollers.','Patinaje','/app/tienda','tienda store comprar productos accesorios equipo patines'],
 ['personal','Clases personalizadas','Consultá horarios y reservá tu clase.','Patinaje','/personalizadas','personalizada particulares individual turno horario reserva reservar clase cuponera'],
 ['services','Servicios PR','Encontrá servicios y actividades de la escuela.','Patinaje','/app/servicios','servicios clase horario actividad escuela'],
 ['content','Contenido PR','Explorá el contenido de la escuela.','Comunidad','/app/contenido','contenido tutorial videos aprendizaje'],
 ['moments','PR Moments','Volvé a vivir los momentos de Punta Rollers.','Comunidad','/app/moments','moments recuerdos fotos album momentos eventos'],
 ['enrol','Inscripciones Adultos','Abrí el formulario de inscripción.','Patinaje','/inscripciones-2026','inscripcion inscripciones adultos anotarme registrarme'],
 ['enrolkids','Inscripciones PR Kids','Abrí el formulario para PR Kids.','Patinaje','/inscripciones-kids-2026','inscripcion inscripciones niños kids infantil anotarme'],
 ['coupons','Cuponeras','Conocé las opciones de clases personalizadas.','Patinaje','/cuponeras','cuponeras cupones clases personalizadas'],
 ['uniform','Uniformes','Consultá la indumentaria de la escuela.','Patinaje','/uniformes','uniforme uniforme ropa indumentaria remera'],
 ['evolution','Mi evolución','Consultá tu evolución deportiva.','Entrenamiento','/app/evolucion','evolucion nivel progreso entrenamiento'],
 ['voice','PR Voice','Explorá PR Voice.','Comunidad','/app/voice','voz voice audio'],
 ['strava','Conectar Strava','Consultá tu conexión en Apps, dentro del perfil.','Entrenamiento','/app/perfil','strava sincronizar vincular conexion conectar desvincular'],
 ['move','PR MOVE','Conocé el estado de nuestra futura app de actividad.','Entrenamiento','/app/perfil','pr move prmove app gps desarrollo'],
 ['notices','Centro de notificaciones','Revisá tus avisos y encontrá la acción que corresponde.','Comunidad','/app/perfil#pr-avisos','notificaciones avisos campana alertas mensaje invitacion leidos sin leer'],
 ['observations','Observaciones de clase','Revisá las devoluciones de tus profes en el perfil.','Entrenamiento','/app/perfil','observaciones devoluciones profesor profe correccion clase'],
 ['referral','Amigos PR','Consultá tu código y beneficios por invitar amigos en el perfil.','Identidad','/app/perfil','amigos pr referido referidos invitar codigo descuento'],
 ['editprofile','Editar mi perfil','Abrí las opciones de edición de tu cuenta.','Identidad','/app/perfil?editar=1','editar cambiar modificar foto nombre datos perfil'],
 ['weekly','Mi semana en PR','Consultá tus clases, progreso, tareas y mantenimiento desde Mi PR.','Entrenamiento','/app/mi-pr#pr-weekly','mi semana resumen semanal agenda proxima clase resumen personal asistencia deberes progreso mi mes recap mensual mes'],
 ['tracking','PR Tracking','Identificá y protegé tus cosas con tus chips NFC.','Identidad','/app/tracking','chip chips nfc track tracking equipo mochila identificar objeto perdida perdido cosas patines'],
 ['terms','Términos de uso','Consultá las condiciones de uso de la plataforma.','Identidad','/terminos','terminos condiciones privacidad'],
].map(([id,title,description,category,path,keywords,feature])=>Object.freeze({id,title,description,category,path,keywords,feature}))
export const MEMBER_DIRECTORY=Object.freeze(entries)
export const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const stop=new Set('pr el la las los un una unos unas a al con de del en por para y o mi mis tu tus me como donde puedo quiero necesito saber hacer ver tengo que cual cuanto cuando es esta estan buscar busca buscame encontrar encuentro funciona usar ayuda explicame dime decime mostrar mostrame hago'.split(' '))
export const isAdminQuery=q=>/\b(?:admin\w*|administraci\w*|tesoreri\w*|superadmin\w*|panel de control|pr control|base de datos|supabase|service role|sql|credenciales de otros|datos de otros|contrasena de otro)\b/.test(fold(q))
export const queryWords=q=>fold(q).split(/\s+/).filter(w=>w&&!stop.has(w))
function nearTypo(a,b){
 if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false
 if(a.length===b.length){
  const d=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])d.push(i)
  return d.length===1||(d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]])
 }
 const longer=a.length>b.length?a:b,shorter=a.length>b.length?b:a
 for(let i=0;i<longer.length;i++)if(longer.slice(0,i)+longer.slice(i+1)===shorter)return true
 return false
}
export const wordMatch=(word,term,fuzzy=false)=>word===term||(word.length>=4&&term.length>=4&&(term.startsWith(word)||word.startsWith(term)))||(fuzzy&&nearTypo(word,term))

export function memberDirectory({cards=false,family=false}={}){
 return MEMBER_DIRECTORY.filter(e=>!e.feature||(e.feature==='cards'&&cards)||(e.feature==='family'&&family))
}
export function searchPR(query,options={}){
 const q=fold(query).slice(0,160), words=queryWords(q)
 const available=memberDirectory(options)
 if(!q)return []
 // Reject explicit attempts to find administrator-only tools. A normal
 // membership query remains valid; no admin route is ever indexed.
 if(isAdminQuery(q))return []
 const ranked=(fuzzy=false)=>available.map(item=>{
  const match=(word,term)=>wordMatch(word,term,fuzzy)
  const title=fold(item.title), onTitle=title.split(' '), keywords=fold(item.keywords+' '+item.description).split(' ')
  let score=title===q?40:title.includes(q)?18:0
  const matched=words.filter(w=>onTitle.some(t=>match(w,t))||keywords.some(t=>match(w,t)))
  if(!matched.length&&!score)return {item,score:0}
  if(words.length>1&&matched.length/words.length<.5&&!score)return {item,score:0}
  if(item.id==='activity'&&/\b(?:mi|mis|personal|propio|propios)\b/.test(q)&&/\b(?:km|kilometros|distancia|recorrido|recorridos|actividad)\b/.test(q))score+=10
  score+=matched.reduce((n,w)=>n+(onTitle.some(t=>match(w,t))?7:3),0)
  return {item,score:score+matched.length/Math.max(words.length,1)}
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,'es')).slice(0,10).map(x=>x.item)
 const exact=ranked();return exact.length?exact:ranked(true)
}
