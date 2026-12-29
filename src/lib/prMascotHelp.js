import {fold,isAdminQuery,memberDirectory,queryWords,searchPR,wordMatch} from './prMascotSearch.js'

// Approved, bounded member help. These answers describe how the current
// platform works, not a claim about the member's personal record.
const help=[
 ['qr','Tu QR de clase','Tu QR está en Mi PR y también en el perfil. Mostralo al profe para que registre tu asistencia; podés guardarlo en el celular.','Abrir mi QR',['qr','codigo qr','asistencia clase','registrar asistencia','escanear tarjeta']],
 ['duo','Cómo completar un Dúo','En Tareas Dúo elegí a tu compañero y esperá que acepte. Los dos registran sus salidas de patinaje en Strava con el código exacto (cada código si hay series). Cuando llegan los registros, el Dúo se acredita automáticamente a ambos, sin mínimo de kilómetros. Si todavía no aparece, tocá «Sincronizar y comprobar Dúo»; tu compañero también puede sincronizar. No repitan la salida por distancia.','Ir a Tareas Dúo',['duo','tareas duo','no marca duo','codigo duo','compañero codigo','sincronizar duo'],'tasks'],
 ['tasks','Tus tareas del mes','Entrá a Tareas para ver tus ejercicios asignados, requisitos, entregas y correcciones. Los desafíos tienen sus propias condiciones; comprobá los detalles del ejercicio antes de empezar.','Ver mis tareas',['tareas','deberes','deber','ejercicios','entregar tarea','tarea pendiente']],
 ['workshop','Cuidá tus ruedas','En Tu Taller podés aprender la rotación según tu configuración y registrar la fecha de mantenimiento. Consultá el esquema para tus patines antes de cambiar las ruedas.','Abrir Tu Taller',['ruedas','rotar ruedas','como roto','rulemanes','taller','cambiar ruedas','mantenimiento']],
 ['membership','Tu membresía PR','Tu perfil muestra únicamente la modalidad acreditada, los días de clase incluidos, las condiciones del turno y tu cuota real cuando está registrada. Si todavía no hay una modalidad acreditada, vas a ver el estado de tu mensualidad sin beneficios inventados.','Ver mi membresía',['membresia','cuota','mensualidad','cuanto pago','pase libre','standard','vip','vencimiento','cuando pago']],
 ['strava','Sincronizá tu actividad','Entrá al perfil y buscá la sección Apps. Ahí podés revisar la conexión con Strava. Si un recorrido no figura, revisá primero que la actividad esté guardada y que la conexión esté activa.','Ver Apps en mi perfil',['strava','conectar strava','vincular strava','sincronizar actividad','no aparece recorrido']],
 ['activity','Tus kilómetros y recorridos','Mi actividad reúne tus recorridos registrados. Ahí consultás tus propios kilómetros e historial; La Vuelta muestra el avance colectivo. El buscador no lee tus registros personales.','Ver mis kilómetros',['mis kilometros','mis km','recorrido personal','historial de salidas','cuantos kilometros','actividad']],
 ['ranking','La Vuelta de Punta Rollers','La Vuelta representa nuestro avance colectivo por kilómetros, con aportes y metas de la comunidad. No es un podio individual ni una ruta GPS literal.','Ver La Vuelta',['la vuelta','ranking','meta colectiva','kilometros de todos','metas pr']],
 ['community','Salí a patinar en comunidad','En Comunidad vas a encontrar tus amistades y las salidas. Si está habilitada la opción, tocá Crear salida y elegí día, punto de encuentro, nivel y a quién invitar. También podés consultar próximas salidas.','Abrir Comunidad',['organizar salida','crear salida','patinar juntos','invitar amigos','encontrar amigos','rollear juntos','salidas']],
 ['publish','Compartí en RollerFeed','Abrí RollerFeed y tocá Publicar. Prepará tu texto o foto, revisá lo que vas a compartir y confirmá desde la plataforma. Rollie nunca publica nada por vos.','Crear publicación',['publicar','publicar foto','subir foto','crear publicacion','compartir foto','post']],
 ['rclips','RClips: mirá, compartí y creá','Abrí RClips y deslizá hacia arriba para descubrir otro video. Podés reaccionar, comentar y guardar desde tu cuenta. Para subir un clip propio, usá el botón + y elegí Subir Clip.','Abrir RClips',['rclips','rclip','clips','ver clips','subir clip','subir video','videos cortos']],
 ['feed','Lo que pasa en Punta Rollers','En RollerFeed están las novedades, publicaciones y la actividad reciente de la comunidad. Podés reaccionar, comentar y consultar las rodadas publicadas.','Abrir RollerFeed',['rollerfeed','roller feed','feed','novedades','publicaciones','rodadas recientes']],
 ['pass','Beneficios y PR Card','Abrí tu PR Card para consultar los comercios y beneficios vigentes. Cada beneficio tiene sus propias condiciones; presentá la credencial cuando corresponda.','Abrir mi PR Card',['pr card','pr pass','beneficios','descuentos','comercios']],
 ['go','PR GO: conquistá sobre ruedas','Entrá a PR GO para conocer el juego, los gimnasios y sus novedades. La instalación y el acceso dependen de la etapa de lanzamiento. Las ubicaciones de los hologramas y el canje no están disponibles durante la prueba.','Ver PR GO',['pr go','prgo','conquistar','conquistas','gimnasio','hologramas','rollerdex','go dex','xp','pr coins']],
 ['move','PR MOVE','PR MOVE es nuestra futura app para registrar salidas. Por ahora consultá su estado en Apps dentro de tu perfil. Seguí utilizando la fuente de actividad habilitada en tu cuenta.','Ver Apps en mi perfil',['pr move','prmove','app move']],
 ['personal','Reservá una clase personalizada','Abrí la página de clases personalizadas, identificá tu cuenta y consultá los horarios disponibles. Las reservas, cambios y cuponeras se gestionan desde sus controles oficiales.','Ver horarios',['personalizadas','personalizada','reservar clase','clase particular','horarios particulares','clases individuales']],
 ['kids','Tus perfiles familiares','Entrá a Mis hijos para gestionar los perfiles familiares que ya están vinculados a tu cuenta. Esa opción solo aparece si tenés perfiles autorizados.','Abrir Mis hijos',['mis hijos','perfil infantil','cuenta familiar','control parental']],
 ['collectibles','Tu colección PR','Abrí Coleccionables para ver tus cartas disponibles. Tus cartas y las condiciones de desbloqueo se consultan en la colección real de tu cuenta.','Abrir Coleccionables',['coleccionables','cartas','coleccion cartas','album cartas']],
 ['notices','Tus avisos, en un solo lugar','Abrí el centro de notificaciones para revisar los avisos de clases y membresía, entrenamiento, PR GO y Comunidad. Las alertas tienen el acceso correspondiente y podés consultar las que todavía no leíste.','Abrir mis notificaciones',['avisos','notificacion','notificaciones','campana','alertas','sin leer','mis notificaciones']],
 ['editprofile','Personalizá tu perfil','Abrí Editar perfil para actualizar los datos que la plataforma permite modificar. Guardá los cambios cuando estés conforme.','Editar mi perfil',['editar perfil','cambiar foto','cambiar nombre','modificar perfil']],
 ['observations','Devoluciones de clase','En tu perfil buscá Observaciones de clase para leer las devoluciones que te hayan dejado tus profesores. No todos los perfiles tienen nuevas observaciones.','Abrir mi perfil',['observaciones','devoluciones','correcciones profesor','que dijo mi profe']],
 ['referral','Amigos PR','En el perfil está Amigos PR, con tu código personal y las condiciones vigentes para invitar amigos. Consultá tus beneficios confirmados ahí.','Ver Amigos PR',['amigos pr','codigo referido','referir amigos','referidos']],
 ['weekly','Tu semana en Punta Rollers','En Mi semana encontrás el resumen de tu actividad y lo que tenés que tener presente para rodar. Los kilómetros, deberes y asistencias se consultan en sus fuentes reales. Si falta información, no te muestro números inventados.','Abrir Mi semana',['mi semana','resumen semanal','esta semana','próximas clases','agenda semanal','resumen personal','mi mes','resumen mensual','recap']],
 ['tracking','Tus chips PR Tracking','Los chips NFC permiten identificar tus patines o pertenencias vinculadas a PR Tracking cuando alguien los escanea. No son GPS ni muestran una ubicación en tiempo real. Entrá a PR Tracking para consultar tus artículos y su estado.','Abrir PR Tracking',['chip','chips','nfc','pr tracking','trackear mis cosas','identificar equipo']],
 ['map','Dónde patinar','RollerMap reúne lugares, escuelas y grupos. Consultá sus fichas y comprobá las condiciones del lugar antes de salir.','Abrir RollerMap',['rollermap','donde patinar','skatepark','pista','mapa']],
].map(([id,title,answer,label,aliases,routeId])=>Object.freeze({id,title,answer,label,aliases,routeId:routeId||id}))
export const HELP_TOPICS=Object.freeze(help)

export function answerPR(query,options={}){
 const q=fold(query).slice(0,160)
 if(!q||isAdminQuery(q))return null
 const available=new Map(memberDirectory(options).map(e=>[e.id,e]))
 const words=queryWords(q)
 if(!words.length)return null
 const candidates=help.filter(h=>available.has(h.routeId)).map(h=>{
  let score=0
  for(const a of h.aliases){
   const alias=fold(a), aw=queryWords(alias)
   if(!aw.length)continue
   if(q===alias)score=Math.max(score,60+aw.length)
   else if((' '+q+' ').includes(' '+alias+' '))score=Math.max(score,24+aw.length*3)
   else if(aw.length>=2&&aw.every(w=>words.some(x=>wordMatch(x,w))))score=Math.max(score,18+aw.length*3)
   else if(words.length===1&&aw.length===1&&wordMatch(words[0],aw[0],true))score=Math.max(score,12)
  }
  return {h,score}
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
 const first=candidates[0]
 return first?{...first.h,path:available.get(first.h.routeId).path}:null
}
export function resolvePR(query,options={}){
 if(isAdminQuery(query))return {help:null,results:[],blocked:true}
 const help=answerPR(query,options)
 const results=searchPR(query,options)
 const entry=help&&memberDirectory(options).find(e=>e.id===help.routeId)
 // A confirmed help intent always includes the corresponding navigation result.
 return {help,results:entry?[entry,...results.filter(e=>e.id!==entry.id)].slice(0,10):results,blocked:false}
}
