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
