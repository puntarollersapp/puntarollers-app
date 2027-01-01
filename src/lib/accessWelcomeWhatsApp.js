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
  '¡Tu usuario de Punta Rollers ya está habilitado!',
  '',
  'Ingresá a nuestra plataforma con tu documento y el PIN que elegiste al registrarte:',
  'https://www.puntarollers.com/login',
  '',
  'Desde tu perfil vas a poder consultar tus horarios, elegir tu membresía, acceder a tus beneficios y enterarte de todas las novedades de PR 2027.',
  '',
  'Si necesitás ayuda para ingresar, escribinos por acá.',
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
  active?'¡La cuponera digital PR FLEX de '+name+' ya está activa!':'Te compartimos el acceso privado a la cuponera PR FLEX de '+name+'.',
  '',
  'Abrí este enlace desde el celular donde vas a usar la cuponera:',
  link,
  '',
  'El enlace privado es válido por 48 horas y se puede utilizar una sola vez. No lo reenvíes.',
  'Después podés ingresar a la cuponera desde https://www.puntarollers.com/cuponeras con el teléfono registrado. Mostrá el QR desde tu celular al llegar a clase para registrar la asistencia.',
  '',
  '¡Nos vemos sobre ruedas!',
  'Equipo Punta Rollers'
 ].join('\n')
}
