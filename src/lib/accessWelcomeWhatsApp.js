// A click opens WhatsApp with draft text only; the administrator sends it manually.
export function whatsappAccessNumber(value) {
 const raw=String(value??'').trim()
 if(!raw||!/^[+\d\s().-]+$/.test(raw)) return ''
 const digits=raw.replace(/\D/g,'')
 if(/^09\d{7}$/.test(digits)) return '598'+digits.slice(1)
 if(/^9\d{7}$/.test(digits)) return '598'+digits
 if(/^5989\d{7}$/.test(digits)) return digits
 if(raw.startsWith('+')&&/^[1-9]\d{7,14}$/.test(digits)&&!digits.startsWith('598')) return digits
 if(raw.startsWith('00')&&/^[1-9]\d{7,14}$/.test(digits.slice(2))&&!digits.slice(2).startsWith('598')) return digits.slice(2)
 if(/^005989\d{7}$/.test(digits)) return digits.slice(2)
 return ''
}
export function accessWelcomeMessage(name) {
 const first=String(name??'').trim().split(/\s+/)[0]
 const greeting=first?'¡Hola, '+first+'! 🛼💚':'¡Hola! 🛼💚'
 return [
  greeting,
  '',
  '¡Bienvenido/a a Punta Rollers! Tu usuario ya quedó habilitado. Estamos felices de que seas parte de esta comunidad 🛼',
  '',
  'Para ingresar, usá tu documento y el PIN que elegiste al registrarte. Escribí el documento sin puntos ni guiones:',
  'https://www.puntarollers.com/login',
  '',
  'Si asistís a las clases grupales de adultos, desde tu perfil podés elegir tu membresía y solicitar los turnos que preferís. Tesorería acreditará la mensualidad al confirmar el pago. Recordá que podés abonar hasta el día 10 de cada mes.',
  '',
  'También vas a encontrar tus beneficios y todas las novedades de PR 2027. Si necesitás ayuda para ingresar, escribinos por acá; estamos para acompañarte.',
  '¡Nos vemos sobre ruedas!',
  'Equipo Punta Rollers'
 ].join('\n')
}
export function accessWelcomeLink(phone,name) {
 const recipient=whatsappAccessNumber(phone)
 return recipient?'https://wa.me/'+recipient+'?text='+encodeURIComponent(accessWelcomeMessage(name)):''
}

export function whatsappBusinessLink(phone,message,android=true) {
 const recipient=whatsappAccessNumber(phone)
 if(!recipient||!message)return ''
 const query='phone='+recipient+'&text='+encodeURIComponent(message)
 // Android Chrome: open the Business package directly without an HTTP fallback.
 // A manual copy option remains available if the app is not installed.
 return android?'intent://send?'+query+'#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end':'whatsapp://send?'+query
}
export function accessWelcomeBusinessLink(phone,name,android=true) {
 return whatsappBusinessLink(phone,accessWelcomeMessage(name),android)
}
export function couponWelcomeMessage({name,guardian,active,link}) {
 if(!/^https:\/\/www\.puntarollers\.com\/cuponeras#activar=[a-f0-9]{64}$/i.test(link||''))return ''
 const first=String(guardian||name||'').trim().split(/\s+/)[0]
 return [
  first?'¡Hola, '+first+'! 🛼💚':'¡Hola! 🛼💚',
  '',
  active?'¡Tenemos una buena noticia! La cuponera digital PR FLEX de '+name+' ya está activa. ¡Nos alegra que se sume a Punta Rollers!':'Te compartimos el acceso privado a la cuponera PR FLEX de '+name+'.',
  '',
  'Abrí este enlace desde el celular donde vas a usar la cuponera:',
  link,
  '',
  'El enlace privado es válido por 48 horas y se puede utilizar una sola vez. No lo reenvíes.',
  'Después podés ingresar a la cuponera desde https://www.puntarollers.com/cuponeras con el teléfono registrado. Allí vas a ver las clases restantes y la fecha de vencimiento.' ,
  'Al llegar a cada clase, mostrá el QR fijo de la cuponera desde tu celular: el profesor registrará la asistencia, aparecerá un sello digital y se descontará una clase.',
  '',
  '¡Nos vemos sobre ruedas!',
  'Equipo Punta Rollers'
 ].join('\n')
}
