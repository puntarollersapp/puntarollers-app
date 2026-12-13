import RollerClipsPreview,{RollerClipsButton} from '../components/RollerClipsPreview'
import {isRollerClipsPhone} from '../lib/rollerClipsDevice'
import { Link, useSearchParams } from 'react-router-dom'
import { usePrGoLaunchOwner } from '../lib/prGoLaunchOwner'
import RollerFeedSummer2027 from '../components/RollerFeedSummer2027'
import ProfileAccessory from '../components/ProfileAccessory'
import {SocialDaily,SocialLaunchButton,useSocialStatus} from '../components/community/PRSocial2'
import RollerFeedOnline from '../components/RollerFeedOnline'
import SecretSantaNotice from '../components/SecretSantaNotice'
import RollerFeedNotifications from '../components/RollerFeedNotifications'
import PRWeather from '../components/PRWeather'
import { DECEMBER_NAV_START } from '../lib/prDecemberNavigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppLayout, { OptionalExperienceBoundary, useDesktopEdition } from '../layouts/AppLayout'
import { useAuth } from '../lib/auth'
import {useProfileVisualRefresh} from '../lib/profileAccessories'
import { supabase } from '../lib/supabase'
import DutyProfileAvatar from '../components/ProfileAvatar'
import RollerFeedComments from '../components/RollerFeedComments'
import RollerFeedSeasonal from '../components/RollerFeedSeasonal'
import RollerFeedCommunity, { ConversometroBanner, PiriapolisChristmasEvent } from '../components/RollerFeedCommunity'
import '../styles/rollerfeed-hero.css'
import { loadActiveMoments, timeLeft } from '../lib/moments'
import VerifiedBadge from '../components/VerifiedBadge'
import CommunityPhoto from '../components/community/CommunityPhoto'

const FEED_FILTERS = [
  { key: 'Todos', label: 'Todo' },
  { key: 'Entrenamiento', label: 'Entrenos' },
  { key: 'Evento', label: 'Eventos' },
  { key: 'Novedades', label: 'Novedades', target: 'rollerfeed-novedades' },
]

const REACTION_OPTIONS = [
  { key: 'aplauso', icon: '👏', label: 'Grande' },
  { key: 'fuego', icon: '🔥', label: 'Motivador' },
  { key: 'corazon', icon: '❤️', label: 'Me encanta' },
  { key: 'amor', icon: '😍', label: 'Increíble' },
]

const DEFAULT_ROLLER_EVENTS = []

function getReactionOption(key) {
  return (
    REACTION_OPTIONS.find((item) => item.key === key) ||
    REACTION_OPTIONS[0]
  )
}

function normalizeEventTitle(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('es-UY')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function getDefaultRollerEvents() {
  return DEFAULT_ROLLER_EVENTS.map((event, index) => ({
    id: `default-event-${index + 1}`,
    created_at: event.inicio || new Date().toISOString(),
    _isFallback: true,
    ...event,
  }))
}

function mergeRollerEvents(databaseEvents = []) {
  const byTitle = new Map(
    (databaseEvents || []).map((event) => [
      normalizeEventTitle(event.titulo),
      event,
    ])
  )

  const merged = getDefaultRollerEvents().map((fallback) => {
    const key = normalizeEventTitle(fallback.titulo)
    const databaseVersion = byTitle.get(key)

    if (databaseVersion) {
      byTitle.delete(key)
      return databaseVersion
    }

    return fallback
  })

  return [...merged, ...byTitle.values()]
}

const EMPTY_STATES = {
  Todos: {
    icon: '🛼',
    title: 'La pista está tranquila',
    description:
      'Las próximas actividades públicas de la comunidad aparecerán acá.',
  },
  Entrenamiento: {
    icon: '⚡',
    title: 'La próxima vuelta puede abrir el día',
    description:
      'Cuando la comunidad comparta una actividad de Strava, aparecerá acá.',
  },
  Cumpleaños: {
    icon: '🎂',
    title: 'Este mes la pista no sopla velitas',
    description:
      'Acá vas a ver todos los cumpleaños del mes, con tiempo para preparar el festejo.',
  },
  Insignia: {
    icon: '🏅',
    title: 'Todavía no hay logros publicados',
    description:
      'Los movimientos de la comunidad aparecerán acá.',
  },
  Evento: {
    icon: '📅',
    title: 'La próxima cita PR todavía se está armando',
    description:
      'Las salidas, clínicas, competencias y encuentros publicados aparecerán acá.',
  },
}

const PRIVATE_LEGACY_TERMS = [
  'nota',
  'devolucion',
  'devolución',
  'evaluacion',
  'evaluación',
  'observacion',
  'observación',
  'seguimiento',
  'ficha digital',
  'toma 1',
  'toma 2',
  'toma 3',
  'toma de tiempo',
  'calificacion',
  'calificación',
]

function loadSavedUser() {
  try {
    return JSON.parse(localStorage.getItem('pr_user') || '{}')
  } catch {
    return {}
  }
}

function clean(value) {
  return String(value || '').trim()
}

function lower(value) {
  return clean(value).toLocaleLowerCase('es-UY')
}

function getProfileName(profile = {}) {
  const firstName = clean(
    profile.nombre ||
      profile.nombres ||
      profile.first_name ||
      profile.name
  )

  const lastName = clean(
    profile.apellido ||
      profile.apellidos ||
      profile.last_name
  )

  const fullName = clean(
    profile.nombre_completo ||
      profile.full_name ||
      profile.display_name
  )

  if (fullName) return fullName
  return [firstName, lastName].filter(Boolean).join(' ').trim()
}

function getProfilePhoto(profile = {}) {
  if (profile && Object.prototype.hasOwnProperty.call(profile,'foto')) return profile.foto || ''
  return (
    profile.foto ||
    profile.foto_url ||
    profile.avatar_url ||
    profile.photo_url ||
    profile.imagen ||
    ''
  )
}

function getProfileVerified(profile = {}) {
  return Boolean(
    profile.verificado ||
      profile.verified ||
      profile.es_verificado
  )
}

function formatDate(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('es-UY', {
    day: '2-digit',
    month: 'long',
  })
}

function formatRelativeDate(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const difference = Date.now() - date.getTime()
  const minutes = Math.floor(difference / 60000)
  const hours = Math.floor(difference / 3600000)
  const days = Math.floor(difference / 86400000)

  if (minutes < 1) return 'Ahora'
  if (minutes < 60) return `Hace ${minutes} min`
  if (hours < 24) return `Hace ${hours} h`
  if (days === 1) return 'Ayer'
  if (days < 7) return `Hace ${days} días`

  return formatDate(value)
}

function getInitials(name) {
  if (!name) return 'PR'

  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(
    0,
    Math.round(Number(totalSeconds) || 0)
  )

  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (hours > 0) {
    return `${hours} h ${minutes ? `${minutes} min` : ''}`.trim()
  }

  return `${minutes} min`
}

function formatDistance(meters) {
  const km = Math.max(0, Number(meters) || 0) / 1000

  return `${km.toLocaleString('es-UY', {
    minimumFractionDigits: km < 10 ? 1 : 0,
    maximumFractionDigits: 1,
  })} km`
}

function formatSpeed(metersPerSecond) {
  const value = Number(metersPerSecond) || 0
  if (!value) return '—'

  return `${(value * 3.6).toFixed(1)} km/h`
}

function isPublicTraining(activity) {
  if (!activity) return false

  return (
    activity.eliminada !== true &&
    activity.es_privada !== true &&
    activity.privada !== true &&
    activity.privado !== true &&
    activity.visible_feed !== false
  )
}

function resolveLegacyType(item) {
  const type = lower(item?.tipo)

  if (type === 'cumpleanos' || type === 'cumpleaños') {
    return 'Cumpleaños'
  }

  if (type === 'logro') return 'Logro'
  if (type === 'entrenamiento') return 'Entrenamiento'
  if (type === 'insignia') return 'Insignia'
  if (type === 'evento') return 'Evento'

  return 'Publicación'
}

function isPublicLegacyItem(item) {
  if (!item) return false

  if (
    item.eliminado === true ||
    item.privado === true ||
    item.es_privado === true ||
    item.publico === false ||
    item.es_publico === false ||
    item.visible_feed === false
  ) {
    return false
  }

  const combined = lower(
    `${item.tipo || ''} ${item.titulo || ''} ${
      item.categoria || ''
    } ${item.subtipo || ''}`
  )

  if (
    PRIVATE_LEGACY_TERMS.some((term) =>
      combined.includes(term)
    )
  ) {
    return false
  }

  const type = resolveLegacyType(item)

  return [
    'Publicación',
    'Logro',
    'Entrenamiento',
    'Cumpleaños',
    'Insignia',
    'Evento',
  ].includes(type)
}

function findProfile(profilesByAnyId, id) {
  if (!id) return {}
  return profilesByAnyId.get(String(id)) || {}
}

function normalizeActivity(activity, profilesByAnyId) {
  const profile = findProfile(
    profilesByAnyId,
    activity.alumno_id
  )

  const name = getProfileName(profile)

  return {
    id: `training-${activity.id}`,
    rawId: activity.id,
    type: 'Entrenamiento',
    date:
      activity.fecha_inicio ||
      activity.created_at ||
      activity.creado_en ||
      new Date().toISOString(),
    title: activity.nombre || 'Entrenamiento sobre ruedas',
    description:
      activity.descripcion ||
      'Nueva actividad sincronizada con la comunidad Punta Rollers.',
    userId: activity.alumno_id,
    userName:
      name ||
      activity.alumno_nombre ||
      activity.nombre_alumno ||
      'Integrante PR',
    userPhoto:
      profile?.id ? getProfilePhoto(profile) : '',
    verified: getProfileVerified(profile),
    source: activity.fuente || 'strava',
    distanceMeters: Number(activity.distancia_metros) || 0,
    durationSeconds:
      Number(activity.tiempo_movimiento_segundos) ||
      Number(activity.duracion_segundos) ||
      0,
    averageSpeed:
      Number(activity.velocidad_media_ms) ||
      Number(activity.velocidad_promedio_ms) ||
      0,
    stravaUrl: activity.strava_url || '',
    featured: Boolean(
      activity.destacada || activity.featured
    ),
  }
}

function buildEventDate(item) {
  const rawDate =
    item.fecha_evento ||
    item.fecha ||
    item.inicio ||
    item.starts_at ||
    item.created_at ||
    item.creado_en ||
    ''

  if (!rawDate) return null

  const rawTime = clean(
    item.hora_evento ||
      item.hora ||
      item.hora_inicio ||
      item.start_time
  )

  const dateText = String(rawDate)
  const alreadyHasTime = /T\d{2}:\d{2}/.test(dateText)
  const candidate =
    rawTime && !alreadyHasTime
      ? `${dateText.slice(0, 10)}T${rawTime.slice(0, 5)}:00`
      : dateText

  const date = new Date(candidate)
  return Number.isNaN(date.getTime()) ? null : date
}

function isVisibleEvent(item) {
  if (resolveLegacyType(item) !== 'Evento') return true

  const eventDate = buildEventDate(item)
  if (!eventDate) return true

  const graceMinutes = Math.max(
    0,
    Number(item.minutos_visible_despues) || 5
  )

  return Date.now() <= eventDate.getTime() + graceMinutes * 60000
}

function normalizeLegacyItem(item, profilesByAnyId) {
  const recipientProfile = findProfile(
    profilesByAnyId,
    item.alumno_id
  )

  const recipientName = getProfileName(recipientProfile)
  const type = resolveLegacyType(item)
  const eventDate = type === 'Evento' ? buildEventDate(item) : null

  return {
    id: `legacy-${item.id}`,
    rawId: item.id,
    type,
    date:
      eventDate?.toISOString() ||
      item.fecha ||
      item.created_at ||
      item.creado_en ||
      new Date().toISOString(),
    title: item.titulo || 'Novedad Punta Rollers',
    description: item.descripcion || '',
    userId: item.alumno_id,
    userName:
      recipientName ||
      item.alumno_nombre ||
      item.nombre_alumno ||
      'Integrante PR',
    userPhoto:
      recipientProfile?.id ? getProfilePhoto(recipientProfile) : '',
    verified: getProfileVerified(recipientProfile),
    creatorName:
      item.creado_por_nombre ||
      item.otorgado_por_nombre ||
      'Equipo Punta Rollers',
    featured: Boolean(item.destacada),
    eventLocation:
      item.lugar || item.ubicacion || item.location || '',
    eventUrl:
      item.link || item.enlace || item.url || '',
  }
}

function isVisibleRollerEvent(event) {
  if (
    !event ||
    event.visible_feed === false ||
    event.estado === 'Cancelado'
  ) {
    return false
  }

  if (!event.inicio) return true

  const end = event.fin
    ? new Date(event.fin).getTime()
    : new Date(event.inicio).getTime()

  if (Number.isNaN(end)) return true
  return Date.now() <= end + 5 * 60000
}

function formatRollerEventRange(event) {
  if (event.mes_referencia) return event.mes_referencia
  if (!event.inicio) return 'Fecha a confirmar'

  const start = new Date(event.inicio)
  const end = event.fin ? new Date(event.fin) : null
  const startText = start.toLocaleString('es-UY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

  if (!end || Number.isNaN(end.getTime())) return startText

  const sameDay = start.toDateString() === end.toDateString()
  const endText = end.toLocaleString('es-UY', {
    weekday: sameDay ? undefined : 'long',
    day: sameDay ? undefined : 'numeric',
    month: sameDay ? undefined : 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

  return `${startText} · hasta ${endText}`
}

function normalizeRollerEvent(event) {
  return {
    id: `roller-event-${event.id || normalizeEventTitle(event.titulo)}`,
    rawId: event.id,
    type: 'Evento',
    date: event.inicio || event.created_at || new Date().toISOString(),
    eventStart: event.inicio || null,
    title: event.titulo || 'Evento Punta Rollers',
    description:
      event.descripcion || event.mes_referencia || 'Muy pronto más información.',
    eventLocation: event.lugar || event.ubicacion || '',
    eventUrl: event.link || event.url || '',
    eventRange: formatRollerEventRange(event),
    userName: 'Punta Rollers',
    userPhoto: '',
    verified: true,
    creatorName: event.creado_por_nombre || 'Equipo Punta Rollers',
    featured: true,
  }
}

function getBirthdayParts(profile = {}) {
  const directMonth = Number(profile.cumple_mes)
  const directDay = Number(profile.cumple_dia)

  if (directMonth && directDay) {
    return { month: directMonth, day: directDay }
  }

  const value =
    profile.fecha_nacimiento ||
    profile.fechaNacimiento ||
    profile.birth_date ||
    profile.birthday ||
    ''

  if (!value) return null

  const match = String(value).match(/^(?:\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    return {
      month: Number(match[1]),
      day: Number(match[2]),
    }
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  return {
    month: date.getMonth() + 1,
    day: date.getDate(),
  }
}

function buildBirthdayPosts(profiles,clock) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date(clock)).map(x=>[x.type,x.value]))
  const year=Number(parts.year), today=Date.UTC(year,Number(parts.month)-1,Number(parts.day))
  return (profiles||[]).flatMap(profile=>{
    const b=getBirthdayParts(profile)
    if(!b||!profile.id||b.month<1||b.month>12||b.day<1||b.day>31)return []
    function anniversary(y){
      let date=new Date(Date.UTC(y,b.month-1,b.day))
      if(b.month===2&&b.day===29&&date.getUTCMonth()!==1)date=new Date(Date.UTC(y,1,28))
      if(date.getUTCMonth()!==b.month-1||date.getUTCDate()!==b.day&&!(b.month===2&&b.day===29&&date.getUTCDate()===28))return null
      return date
    }
    let date=anniversary(year)
    if(!date)return []
    if(date.getTime()<today)date=anniversary(year+1)
    if(!date)return []
    const daysUntil=Math.round((date.getTime()-today)/86400000),name=getProfileName(profile)||'Integrante PR'
    return [{id:'birthday-'+profile.id+'-'+date.getUTCFullYear(),type:'Cumpleaños',date:date.toISOString(),birthdayDate:date.toISOString(),daysUntil,title:'¡Feliz cumpleaños, '+name+'!',description:'Que este nuevo año de vida esté lleno de alegría, aventuras y muchos kilómetros compartidos.',userId:profile.id,userName:name,userPhoto:getProfilePhoto(profile),verified:getProfileVerified(profile),featured:daysUntil===0}]
  }).sort((a,b)=>a.daysUntil-b.daysUntil||a.userName.localeCompare(b.userName,'es-UY'))
}

export default function Activity() {
  const { user } = useAuth()
  const [summerParams] = useSearchParams()
  const summerOwner = usePrGoLaunchOwner(user, true)
  const summerView = summerOwner && summerParams.get('vista') === 'verano-2027'
  const socialVisualStatus=useSocialStatus()
  // Owner preview now; permanent public layout from Dec 1, Uruguay time.
  const [feedReleased,setFeedReleased]=useState(()=>Date.now()>=DECEMBER_NAV_START)
  useEffect(()=>{
    const refresh=()=>setFeedReleased(Date.now()>=DECEMBER_NAV_START)
    refresh();const timer=window.setInterval(refresh,15000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[])
  const feedDecember=feedReleased||(user?.id==='admin-claudio'&&user?.role==='admin')
  const savedUser = loadSavedUser()

  const profileId = user?.id || savedUser?.id || ''

  const [activities, setActivities] = useState([])
  const [legacyItems, setLegacyItems] = useState([])
  const [socialPosts, setSocialPosts] = useState([])
  const [shifterAlbums, setShifterAlbums] = useState([])
  const [events, setEvents] = useState(() => getDefaultRollerEvents())
  const [profiles, setProfiles] = useState([])
  const [birthdayProfiles,setBirthdayProfiles]=useState([])
  const [birthdayClock,setBirthdayClock]=useState(()=>Date.now())
  useEffect(()=>{if(!user?.id)return;let alive=true,running=false;async function refresh(){if(running)return;running=true;try{const {data,error}=await supabase.rpc('pr_rollerfeed_birthdays');if(alive){setBirthdayProfiles(!error&&Array.isArray(data)?data:[]);setBirthdayClock(Date.now())}}catch{if(alive)setBirthdayProfiles([])}finally{running=false}}refresh();const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',refresh)}},[user?.id])
  const [moments, setMoments] = useState([])
  const [reactions, setReactions] = useState([])
  const [reactionModalItem, setReactionModalItem] = useState(null)
  const [savingReactionKey, setSavingReactionKey] = useState('')
  const [filter, setFilter] = useState('Todos')
  const [feedLimit, setFeedLimit] = useState(6)
  const [expandedHome, setExpandedHome] = useState(false)
  
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [message, setMessage] = useState('')
  const [stravaConnected, setStravaConnected] = useState(null)
  const initialSyncDone = useRef(false)

  useEffect(() => {
    let active = true
    loadActiveMoments()
      .then((rows) => { if (active) setMoments(rows) })
      .catch((error) => { if (active) setMessage(error?.message || 'No pudimos cargar PR Moments.') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!profileId) { setStravaConnected(null); return }
    let active = true
    supabase.from('pr_strava_connections').select('conectado')
      .eq('alumno_id', profileId).maybeSingle()
      .then(({data,error}) => {
        if (active) setStravaConnected(error ? null : Boolean(data?.conectado))
      })
    return () => { active = false }
  }, [profileId])

  async function syncStrava() {
    if (!profileId) {
      return {
        skipped: true,
        newActivities: 0,
      }
    }

    try {
      setSyncing(true)

      const { data, error } =
        await supabase.functions.invoke('strava-auth', {
          body: {
            action: 'sync',
            profile_id: profileId,
          },
        })

      const responseCode = clean(
        data?.code || data?.error_code || data?.status
      ).toUpperCase()

      if (
        responseCode === 'STRAVA_NOT_CONNECTED' ||
        responseCode === 'NOT_CONNECTED' ||
        data?.connected === false
      ) {
        return {
          notConnected: true,
          newActivities: 0,
        }
      }

      if (error) {
        // Supabase returns a non-2xx error for profiles without a connection.
        // This is an expected state, not a failed RollerFeed load.
        const response = error.context
        let details = null
        try { details = response?.json ? await response.json() : null } catch {}
        const reason = clean(details?.error || data?.error || error.message)
        if (response?.status === 409 && /no conectado|not connected/i.test(reason)) {
          return { notConnected: true, newActivities: 0 }
        }
        throw new Error(reason || 'No se pudo sincronizar Strava.')
      }

      if (data?.error) {
        throw new Error(data.error)
      }

      return {
        success: Boolean(data?.success),
        newActivities:
          Number(data?.new_activities) || 0,
      }
    } catch (error) {
      return {
        error: true,
        errorMessage:
          error?.message ||
          'No se pudo sincronizar Strava.',
        newActivities: 0,
      }
    } finally {
      setSyncing(false)
    }
  }

  async function loadFeed({
    silent = false,
    preserveMessage = false,
  } = {}) {
    if (!silent) setLoading(true)
    if (!preserveMessage) setMessage('')

    const [
      profilesResponse,
      activitiesResponse,
      legacyResponse,
      eventsResponse,
      reactionsResponse,
      socialResponse,
      albumResponse,
    ] = await Promise.all([
      supabase.from('profiles_feed').select('*').limit(500),

      supabase
        .from('pr_inline_skate_public_activities')
        .select('*')
        .eq('eliminada', false)
        .order('fecha_inicio', { ascending: false })
        .limit(100),

      supabase
        .from('actividad_pr')
        .select('*')
        .or('eliminado.is.null,eliminado.eq.false')
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100),

      supabase.from('rollerfeed_events').select('*').limit(100),

      supabase
        .from('rollerfeed_reactions')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(2000),
      supabase.rpc('pr_rclips_rollerfeed'),
      supabase.rpc('community_my_albums'),
    ])
    if (!albumResponse.error) setShifterAlbums(Array.isArray(albumResponse.data) ? albumResponse.data : [])
    if(socialResponse.error)setMessage('No pudimos cargar las publicaciones: '+socialResponse.error.message)
    else setSocialPosts(Array.isArray(socialResponse.data)?socialResponse.data:[])

    if (profilesResponse.error) {
      setMessage(
        `No pudimos cargar todos los perfiles: ${profilesResponse.error.message}`
      )
    }

    if (activitiesResponse.error) {
      setActivities([])
      setMessage(
        `No pudimos cargar los entrenamientos: ${activitiesResponse.error.message}`
      )
    } else {
      setActivities(
        (activitiesResponse.data || []).filter(
          isPublicTraining
        )
      )
    }

    if (legacyResponse.error) {
      setLegacyItems([])
      setMessage((current) =>
        current ||
        `No pudimos cargar todas las novedades: ${legacyResponse.error.message}`
      )
    } else {
      setLegacyItems(
        (legacyResponse.data || []).filter(
          (item) =>
            isPublicLegacyItem(item) &&
            isVisibleEvent(item)
        )
      )
    }

    const loadedEvents = eventsResponse.error
      ? getDefaultRollerEvents()
      : mergeRollerEvents(eventsResponse.data || [])

    setEvents(loadedEvents.filter(isVisibleRollerEvent))

    if (eventsResponse.error) {
      setMessage((current) =>
        current ||
        'Las clínicas se cargaron desde el respaldo seguro de la app.'
      )
    }

    if (reactionsResponse.error) {
      setReactions([])
      setMessage((current) =>
        current ||
        `Las reacciones no pudieron cargarse: ${reactionsResponse.error.message}`
      )
    } else {
      setReactions(reactionsResponse.data || [])
    }

    setProfiles(profilesResponse.data || [])
    setLoading(false)
    setRefreshing(false)
  }

  useEffect(() => {
    if (initialSyncDone.current) return

    initialSyncDone.current = true
    let active = true

    async function initializeFeed() {
      // RollerFeed reads the activities already stored in production.
      // Strava synchronization is an explicit action (Actualizar), not a
      // blocking request every time someone opens this screen.
      await loadFeed({ silent: false, preserveMessage: false })
    }

    initializeFeed()

    return () => {
      active = false
    }
  }, [profileId])

  // Refresh just the profile directory, never trigger a Strava sync.
  useEffect(() => {
    if (!profileId) return
    let active = true, running = false
    async function refreshPhotos() {
      if (running || document.visibilityState === 'hidden') return
      running = true
      try {
        const {data,error} = await supabase.from('profiles_feed').select('*').limit(500)
        if (active && !error) setProfiles(data || [])
      } finally { running = false }
    }
    const timer = window.setInterval(refreshPhotos, 60000)
    window.addEventListener('focus',refreshPhotos)
    document.addEventListener('visibilitychange',refreshPhotos)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus',refreshPhotos)
      document.removeEventListener('visibilitychange',refreshPhotos)
    }
  }, [profileId])

  const profilesByAnyId = useMemo(() => {
    const map = new Map()

    profiles.forEach((profile) => {
      if (profile.id) {
        map.set(String(profile.id), profile)
      }

      if (profile.auth_user_id) {
        map.set(String(profile.auth_user_id), profile)
      }
    })

    return map
  }, [profiles])

  const currentProfile = useMemo(
    () => profilesByAnyId.get(String(profileId)) || {},
    [profilesByAnyId, profileId]
  )

  const currentReactionProfileId = currentProfile?.id || profileId || ''

  const reactionsByFeedKey = useMemo(() => {
    const map = new Map()

    reactions.forEach((reaction) => {
      const key = String(reaction.feed_key || '')
      if (!key) return

      const current = map.get(key) || []
      current.push(reaction)
      map.set(key, current)
    })

    return map
  }, [reactions])

  function getItemReactions(item) {
    return reactionsByFeedKey.get(String(item?.id || '')) || []
  }

  async function selectReaction(item, reactionKey) {
    if (!item?.id || !currentReactionProfileId) {
      setMessage('No pudimos identificar tu perfil para guardar la reacción.')
      return
    }

    if (savingReactionKey) return

    const feedKey = String(item.id)
    const requestKey = `${feedKey}-${reactionKey}`
    const existing = reactions.find(
      (reaction) =>
        String(reaction.feed_key) === feedKey &&
        String(reaction.profile_id) === String(currentReactionProfileId)
    )

    setSavingReactionKey(requestKey)
    setMessage('')

    try {
      if (existing?.reaction === reactionKey) {
        const { error } = await supabase
          .from('rollerfeed_reactions')
          .delete()
          .eq('id', existing.id)

        if (error) throw error

        setReactions((current) =>
          current.filter((reaction) => reaction.id !== existing.id)
        )
        return
      }

      const payload = {
        feed_key: feedKey,
        profile_id: String(currentReactionProfileId),
        reaction: reactionKey,
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await supabase
        .from('rollerfeed_reactions')
        .upsert(payload, { onConflict: 'feed_key,profile_id' })
        .select('*')
        .single()

      if (error) throw error

      setReactions((current) => [
        ...current.filter(
          (reaction) =>
            !(
              String(reaction.feed_key) === feedKey &&
              String(reaction.profile_id) ===
                String(currentReactionProfileId)
            )
        ),
        data,
      ])
    } catch (error) {
      setMessage(
        `No pudimos guardar tu reacción: ${
          error?.message || 'error desconocido'
        }`
      )
    } finally {
      setSavingReactionKey('')
    }
  }

  const birthdayPosts=useMemo(()=>buildBirthdayPosts(birthdayProfiles,birthdayClock),[birthdayProfiles,birthdayClock])
  const todaysBirthdays=birthdayPosts.filter(item=>item.daysUntil===0)
  const upcomingBirthdays=birthdayPosts.filter(item=>item.daysUntil>0).slice(0,3)
  const feedItems = useMemo(() => {
    const trainingPosts = activities.map((activity) =>
      normalizeActivity(activity, profilesByAnyId)
    )

    const eventPosts = events.filter(event => !/cl[ií]nica|miguel flores|caramelo|top ranking|rollerween/i.test([event.titulo,event.descripcion].filter(Boolean).join(' '))).map(normalizeRollerEvent)
    return [
      ...eventPosts,
      ...trainingPosts,
    ].sort(
      (a, b) =>
        new Date(b.date || 0).getTime() -
        new Date(a.date || 0).getTime()
    )
  }, [
    activities,
    events,
    profilesByAnyId,
  ])

  const visibleItems = useMemo(() => {
    if (filter === 'Todos') {
      const available = feedItems.filter(
        (item) =>
          item.type !== 'Insignia' &&
          item.type !== 'Evento' &&
          (item.type !== 'Cumpleaños' || item.daysUntil >= 0)
      )
      // Home: show each skater only once. The Entrenamiento tab retains the full history.
      const seenSkaters = new Set()
      return available.filter(item => {
        if(item.type !== 'Entrenamiento') return true
        const skaterId = String(item.userId || item.userName || item.id)
        if(seenSkaters.has(skaterId)) return false
        seenSkaters.add(skaterId)
        return true
      })
    }

    const filteredItems = feedItems.filter(
      (item) => item.type === filter
    )

    if (filter === 'Cumpleaños') {
      return [...filteredItems].sort(
        (a, b) =>
          new Date(a.birthdayDate).getTime() -
          new Date(b.birthdayDate).getTime()
      )
    }

    if (filter === 'Evento') {
      return [...filteredItems].sort((a, b) => {
        if (a.eventStart && b.eventStart) {
          return new Date(a.eventStart).getTime() - new Date(b.eventStart).getTime()
        }
        if (a.eventStart) return -1
        if (b.eventStart) return 1
        return String(a.title).localeCompare(String(b.title), 'es-UY')
      })
    }

    return filteredItems
  }, [feedItems, filter])

  const communityStats = useMemo(() => {
    const totalMeters = activities.reduce(
      (sum, item) =>
        sum + (Number(item.distancia_metros) || 0),
      0
    )

    const uniqueSkaters = new Set(
      activities
        .map((item) => item.alumno_id)
        .filter(Boolean)
    ).size

    return {
      activities: activities.length,
      kilometers: totalMeters / 1000,
      skaters: uniqueSkaters,
    }
  }, [activities])

  const myLatest = useMemo(() => {
    const currentProfile = profilesByAnyId.get(
      String(profileId)
    )

    const validIds = new Set(
      [
        profileId,
        currentProfile?.id,
        currentProfile?.auth_user_id,
      ]
        .filter(Boolean)
        .map(String)
    )

    return (
      activities.find((activity) =>
        validIds.has(String(activity.alumno_id))
      ) || null
    )
  }, [activities, profileId, profilesByAnyId])

  async function refreshFeed() {
    if (refreshing || syncing) return

    setRefreshing(true)
    setMessage('Actualizando RollerFeed…')

    const syncResult = await syncStrava()

    await loadFeed({
      silent: true,
      preserveMessage: true,
    })

    if (syncResult.newActivities > 0) {
      setMessage(
        syncResult.newActivities === 1
          ? '⚡ Se agregó 1 actividad nueva de Strava al RollerFeed.'
          : `⚡ Se agregaron ${syncResult.newActivities} actividades nuevas de Strava al RollerFeed.`
      )
      return
    }

    if (syncResult.error) {
      setMessage(
        `El feed se actualizó, pero Strava respondió con un error: ${syncResult.errorMessage}`
      )
      return
    }

    if (syncResult.notConnected) {
      setStravaConnected(false)
      const currentProfile = profilesByAnyId.get(
        String(profileId)
      )

      const validIds = new Set(
        [
          profileId,
          currentProfile?.id,
          currentProfile?.auth_user_id,
        ]
          .filter(Boolean)
          .map(String)
      )

      const alreadyHasStravaActivity = activities.some(
        (activity) =>
          lower(activity.fuente) === 'strava' &&
          validIds.has(String(activity.alumno_id))
      )

      setMessage(
        alreadyHasStravaActivity
          ? 'El RollerFeed se actualizó, pero Strava no pudo sincronizar esta vez. Tu vinculación existe; volvé a intentar en unos segundos.'
          : '✓ RollerFeed actualizado. Este perfil todavía no tiene Strava conectado.'
      )
      return
    }

    setMessage(
      '✓ RollerFeed y Strava están al día. No encontramos actividades nuevas.'
    )
  }

  if (summerView) {
    const own = findProfile(profilesByAnyId, profileId)
    const tracks = feedItems.filter(item => item.type === 'Entrenamiento').slice(0, 12)
    return <AppLayout title="RollerFeed 2027"><RollerFeedSummer2027 officialClips={summerOwner} socialEnabled={socialVisualStatus?.enabled} avatar={getProfilePhoto(own || {})} birthdays={todaysBirthdays} upcoming={upcomingBirthdays} renderBirthday={item=><><BirthdayCard item={item} reactions={getItemReactions(item)} profilesByAnyId={profilesByAnyId} currentProfileId={currentReactionProfileId} savingReactionKey={savingReactionKey} onReact={selectReaction} onOpenReactions={()=>setReactionModalItem(item)}/><RollerFeedComments feedKey={item.id} currentProfileId={currentReactionProfileId} canModerate={['admin','profesor'].includes(user?.role)}/></>} posts={socialPosts} albums={shifterAlbums} tracks={tracks} renderTrack={item=><SummerTrackCard item={item} commentSlot={<RollerFeedComments feedKey={item.id} currentProfileId={currentReactionProfileId} canModerate={['admin','profesor'].includes(user?.role)}/>} reactions={getItemReactions(item)} profilesByAnyId={profilesByAnyId} currentProfileId={currentReactionProfileId} savingReactionKey={savingReactionKey} onReact={selectReaction} onOpenReactions={()=>setReactionModalItem(item)}/>} formatDistance={formatDistance} formatDuration={formatDuration}/>{reactionModalItem&&<ReactionsModal item={reactionModalItem} reactions={getItemReactions(reactionModalItem)} profilesByAnyId={profilesByAnyId} onClose={()=>setReactionModalItem(null)}/>}</AppLayout>
  }

  const emptyState =
    EMPTY_STATES[filter] || EMPTY_STATES.Todos

  return (
    <AppLayout title="RollerFeed ⚡️">
      <div className={"pr-page pr-desktop-feed space-y-5 animate-page-enter "+(socialVisualStatus?.enabled?"pr-social-first":"")+(feedDecember?" rf-december-layout":"")}>
        {summerOwner&&<Link className="inline-flex min-h-10 items-center rounded-xl border border-[#7fffd4]/50 bg-[#191970] px-3 text-xs font-bold text-[#7fffd4]" to="/app/actividad?vista=verano-2027">Abrir vista privada · RollerFeed 2027 ↗</Link>}
        <section className="rf-hero relative overflow-hidden rounded-[30px] border border-[#FF0055]/25 bg-[#0D0303] px-5 py-6 text-center shadow-[0_22px_60px_rgba(0,0,0,.48)] sm:p-7">
          <RollerFeedNotifications />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,0,85,.08),transparent_65%),radial-gradient(ellipse_at_50%_100%,rgba(187,255,31,.035),transparent_55%)]" />
          <div aria-hidden="true" className="rf-shine" />
          {['a','b','c'].map(position => <span key={position} aria-hidden="true" className={`rf-envelope rf-envelope--${position}`}><svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="m3 7 9 7 9-7"/></svg></span>)}
          <div className="relative z-10">
            <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#FF0055]/30 bg-[#FF0055]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.13em] text-[#FF79A5]">
              <span className="rf-heart" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.1 3.4 12.7C-1 8.3 5.1 1.8 10 6.2L12 8l2-1.8c4.9-4.4 11 2.1 6.6 6.5Z"/></svg></span>
              El corazón de Punta Rollers
            </p>
            <h1 className="mt-4 font-display text-[42px] leading-none tracking-tight text-white sm:text-5xl">Roller<span className="text-[#FF0055]">Feed.</span></h1>
            <svg aria-hidden="true" viewBox="0 0 150 22" className="mx-auto mt-2 h-5 w-36 opacity-80"><path className="rf-pulse" d="M1 11h40l7-5 8 12 8-17 9 20 8-10h68"/></svg>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/65">{socialVisualStatus?.enabled?"Tu gente. Tus avances. Todo lo que pasa sobre ruedas.":"Lo que pasa en Punta Rollers, pasa acá. Seguí en vivo lo que están patinando tus compañeros, compartí sus logros y enterate de todas las novedades de nuestra comunidad."}</p>
            {socialVisualStatus?.enabled&&<div className="rf-hero-create"><SocialLaunchButton status={socialVisualStatus} compact/></div>}
            <div className={"mt-5 grid grid-cols-3 gap-2 "+(socialVisualStatus?.enabled?"rf-social-stats":"")}>
              <HeroStat value={loading ? '—' : communityStats.activities} label="Actividades" />
              <HeroStat value={loading ? '—' : communityStats.kilometers.toLocaleString('es-UY', { maximumFractionDigits: 0 })} label="Km rodados" highlight />
              <HeroStat value={loading ? '—' : communityStats.skaters} label="Patinadores" />
            </div>
          </div>
        </section>
        <RollerFeedOnline/>
        {(todaysBirthdays.length>0||upcomingBirthdays.length>0)&&<section aria-label="Celebraciones PR" className="relative space-y-3 rounded-[28px] border border-pink-300/20 bg-[#18101e] p-3 sm:p-4"><div className="flex items-center gap-3 px-1 py-1"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300/25 to-pink-500/20 text-2xl" aria-hidden="true">🎂</div><div><p className="text-[9px] font-black uppercase tracking-[.22em] text-amber-200">PR · CELEBRACIONES</p><h2 className="font-display text-2xl leading-tight text-white">La vuelta al sol</h2></div></div>{todaysBirthdays.length>1&&<p className="px-1 text-[11px] font-bold text-pink-200/80">Hoy celebramos a {todaysBirthdays.length} integrantes · deslizá para ver más →</p>}{todaysBirthdays.length>0&&<div aria-label="Cumpleaños de hoy" tabIndex={todaysBirthdays.length>1?0:undefined} className={todaysBirthdays.length>1?"flex min-w-0 snap-x snap-mandatory items-start gap-3 overflow-x-auto pb-2 overscroll-x-contain":"min-w-0"}>{todaysBirthdays.map(item=><div key={item.id} className={todaysBirthdays.length>1?"w-[88%] min-w-0 shrink-0 snap-start sm:w-[70%]":"min-w-0"}><BirthdayCard item={item} reactions={getItemReactions(item)} profilesByAnyId={profilesByAnyId} currentProfileId={currentReactionProfileId} savingReactionKey={savingReactionKey} onReact={selectReaction} onOpenReactions={()=>setReactionModalItem(item)}/><RollerFeedComments feedKey={item.id} currentProfileId={currentReactionProfileId} canModerate={['admin','profesor'].includes(user?.role)}/></div>)}</div>}{upcomingBirthdays.length>0&&<div className="rounded-[22px] border border-white/10 bg-black/20 p-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-black text-white">Próximos cumpleaños</h3><span className="rounded-full bg-pink-400/10 px-2 py-1 text-[9px] font-bold text-pink-200">AGENDA PR</span></div><div className="mt-3 divide-y divide-white/10">{upcomingBirthdays.map(item=><div key={item.id} className="flex items-center gap-3 py-2.5"><div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-pink-300/20 bg-pink-400/10 text-sm font-black text-pink-100">{item.userPhoto?<img src={item.userPhoto} alt="" loading="lazy" className="h-full w-full object-cover"/>:getInitials(item.userName)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-black text-white">{item.userName}</p><p className="mt-1 text-[11px] text-pink-100/65">{item.daysUntil===1?'Mañana':'En '+item.daysUntil+' días'}</p></div><div className="rounded-xl border border-amber-200/15 bg-amber-300/5 px-3 py-2 text-center text-xs font-bold text-amber-100">{new Date(item.birthdayDate).toLocaleDateString('es-UY',{day:'numeric',month:'short',timeZone:'UTC'})}</div></div>)}</div></div>}</section>}
        

        {feedDecember&&<div className="rf-december-priority space-y-5">
          <OptionalExperienceBoundary><PRWeather placement="feed"/></OptionalExperienceBoundary>
          <PiriapolisChristmasEvent/>
          <div className="rf-december-events"><section className="rf-season-motion rf-meetup rf-meetup-v2" aria-label="Hamburguesada PR en Parque Indígena">
            <div className="rf-meetup-sun" aria-hidden="true"/>
            <div className="rf-meetup-spark rf-meetup-spark-one" aria-hidden="true">✦</div>
            <div className="rf-meetup-spark rf-meetup-spark-two" aria-hidden="true">✧</div>
            <div className="rf-meetup-content">
              <p className="rf-meetup-kicker"><span/> PR · SUMMER MEETUP <span/></p>
              <div className="rf-meetup-art" aria-hidden="true">
                <span className="rf-meetup-mini rf-meetup-mini-left">🌿</span>
                <span className="rf-meetup-icon">🍔</span>
                <span className="rf-meetup-mini rf-meetup-mini-right">☀️</span>
              </div>
              <h2 className="font-display">¡HAMBURGUESADA <span>PR!</span></h2>
              <p className="rf-meetup-tagline">¡Un domingo diferente con la comunidad!</p>
              <p className="rf-meetup-place"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg> Parque Indígena</p>
              <p className="rf-meetup-description">Hamburguesas, juegos, risas y actividades al aire libre. ¡Vení a compartir un día distinto con Punta Rollers!</p>
              <div className="rf-meetup-tags" aria-label="Actividades"><span>🍔 Hamburguesas</span><span>🎯 Juegos</span><span>🌳 Aire libre</span></div>
              <div className="rf-meetup-date"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg><span><strong>DICIEMBRE 2026</strong><small>Día y horario a confirmar</small></span></div>
              <p className="rf-meetup-end">Más que patinar, compartir. 💚</p>
            </div>
          </section>
          <div className="rf-december-side"><OptionalExperienceBoundary><SecretSantaNotice showPopup={false}/></OptionalExperienceBoundary>
          <ConversometroBanner /></div></div>
        </div>}

        {!socialVisualStatus?.enabled&&<button type="button" onClick={()=>socialVisualStatus?.enabled?window.dispatchEvent(new CustomEvent('pr-social2-open',{detail:{kind:'choose'}})):window.dispatchEvent(new Event('pr-social-open-composer'))} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[#FF0055]/35 bg-[#FF0055]/[.09] px-4 py-3 text-left text-white"><span className="text-sm font-bold">¿Qué querés compartir hoy?</span><span className="shrink-0 rounded-xl bg-[#FF0055] px-3 py-2 text-xs font-black">＋ Publicar</span></button>}

        <OptionalExperienceBoundary><SocialDaily/></OptionalExperienceBoundary>
        {!feedDecember&&!socialVisualStatus?.enabled&&<OptionalExperienceBoundary><PRWeather placement="feed"/></OptionalExperienceBoundary>}

        <nav aria-label="Explorar RollerFeed" className={"w-full min-w-0 "+(socialVisualStatus?.enabled?"rf-quick-nav":"")}>
          <div className="grid w-full grid-cols-5 gap-1 py-1 sm:gap-2">
            {FEED_FILTERS.map((item) => {
              const active = !item.target && filter === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    if (item.target) {
                      document.getElementById(item.target)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
                      return
                    }
                    setFilter(item.key)
                    setFeedLimit(item.key === 'Entrenamiento' ? 10 : 6)
                    setExpandedHome(false)
                    document.getElementById('rollerfeed-actividades')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
                  }}
                  className={`min-w-0 rounded-xl border px-0.5 py-2.5 text-center text-[9px] font-bold leading-tight transition-colors sm:rounded-full sm:px-3 sm:text-[11px] ${active ? 'border-[#FF0055] bg-[#FF0055] text-white' : 'border-white/10 bg-white/[.04] text-white/65 hover:border-[#FF0055]/40 hover:text-white'}`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </nav>

        <div className="pr-feed-desktop-rail">
        {!feedDecember&&socialVisualStatus?.enabled&&<OptionalExperienceBoundary><PRWeather placement="feed"/></OptionalExperienceBoundary>}
        {!feedDecember&&<RollerFeedTopRanking profilesByAnyId={profilesByAnyId} profileId={profileId} />}



        {loading && <RollerFeedLoading syncing={syncing} />}

        {!feedDecember && myLatest && (
          <section className="rounded-[20px] border border-[#FF0055]/20 bg-gradient-to-r from-[#FF0055]/[.09] via-white/[.025] to-transparent p-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="section-label text-[#FF80A9]">
                  Tu última actividad
                </p>
                <p className="text-white text-sm font-semibold mt-2 truncate">
                  {myLatest.nombre || 'Entrenamiento'}
                </p>
                <p className="text-white/35 text-[10px] mt-1">
                  {formatDistance(
                    myLatest.distancia_metros
                  )}{' '}
                  ·{' '}
                  {formatDuration(
                    myLatest.tiempo_movimiento_segundos
                  )}
                </p>
              </div>

              {myLatest.strava_url ? (
                <a
                  href={myLatest.strava_url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-xl border border-[#FF0055]/25 bg-[#FF0055]/10 px-3 py-2 text-[#FF80A9] text-[10px] font-bold"
                >
                  Ver actividad →
                </a>
              ) : (
                <span className="shrink-0 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-white/30 text-[10px] font-bold">
                  Actividad guardada
                </span>
              )}
            </div>
          </section>
        )}



        {!feedDecember&&<div id="rollerfeed-novedades" className="scroll-mt-36"><RollerFeedSeasonal section="news" /></div>}


        </div>
        <div className="pr-feed-desktop-main">
        <section id="rollerfeed-actividades" className="scroll-mt-36 min-w-0">
          <div className="flex items-end justify-between gap-4 mb-3">
            <div>
              <p className="section-label flex items-center gap-2"><span className="rf-training-signal" aria-hidden="true"/>Actividad reciente · En movimiento</p>

              <h2 className="font-display text-[29px] text-white mt-1">
                {filter === 'Todos'
                  ? 'Lo último sobre ruedas'
                  : filter === 'Cumpleaños'
                    ? 'Cumpleaños'
                    : FEED_FILTERS.find(
                        (item) => item.key === filter
                      )?.label}
              </h2>
            </div>

            <button
              type="button"
              disabled={refreshing || syncing}
              onClick={refreshFeed}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.035] px-3 py-2.5 text-white/45 text-[10px] font-bold disabled:opacity-50"
            >
              {refreshing || syncing
                ? 'Actualizando…'
                : '↻ Actualizar'}
            </button>
          </div>

          {stravaConnected === false && profileId && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-400/30 bg-orange-400/[.09] p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-orange-200">🛼 ¡Conectá tu Strava!</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/65">Sumá tus kilómetros al ranking, RollerFeed y a tu evolución. Solo necesitás vincular tu cuenta una vez.</p>
              </div>
              <a href="/app/perfil" className="shrink-0 rounded-xl bg-orange-400 px-4 py-2.5 text-xs font-black text-black">Conectar Strava →</a>
            </div>
          )}

          {message && (
            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-amber-100 text-xs leading-relaxed mb-3">
              {message}
            </div>
          )}

          {loading ? (
            <div className="space-y-4" aria-hidden="true">
              <LoadingFeedCard />
            </div>
          ) : visibleItems.length > 0 ? (
            <div className="space-y-3 min-w-0">
              <TrainingCarousel enabled={filter==='Todos'||filter==='Entrenamiento'} pausedExternally={Boolean(reactionModalItem)} resetKey={filter}>
              {visibleItems.slice(0,filter === 'Todos' && !expandedHome ? 6 : feedLimit).map((item) => (
                <div key={item.id}>
                  <FeedCard
                    item={item}
                    reactions={getItemReactions(item)}
                    profilesByAnyId={profilesByAnyId}
                    currentProfileId={currentReactionProfileId}
                    savingReactionKey={savingReactionKey}
                    onReact={selectReaction}
                    onOpenReactions={() => setReactionModalItem(item)}
                    commentSlot={item.type === 'Entrenamiento' ? <RollerFeedComments feedKey={item.id} currentProfileId={currentReactionProfileId} canModerate={['admin', 'profesor'].includes(user?.role)} /> : null}
                  />
                  {!['Moment','SocialPost','Entrenamiento'].includes(item.type) && <RollerFeedComments feedKey={item.id} currentProfileId={currentReactionProfileId} canModerate={['admin', 'profesor'].includes(user?.role)} />}
                </div>
              ))}
              </TrainingCarousel>
              {visibleItems.length > (filter === 'Todos' && !expandedHome ? 6 : feedLimit) && <button type="button" onClick={() => {setExpandedHome(true);setFeedLimit(n => n + (filter === 'Entrenamiento' ? 10 : 6))}} className="w-full rounded-2xl border border-white/15 bg-white/[.04] px-4 py-3.5 text-xs font-bold text-white/75 transition hover:border-[#FF0055]/40">Ver {Math.min(filter === 'Entrenamiento' ? 10 : 6,visibleItems.length-(filter === 'Todos' && !expandedHome ? 6 : feedLimit))} más · {visibleItems.length-(filter === 'Todos' && !expandedHome ? 6 : feedLimit)} restantes ↓</button>}
            </div>
          ) : (
            <div className="rounded-[30px] border border-white/[0.07] bg-white/[0.025] p-7 text-center">
              <div className="w-16 h-16 rounded-[22px] grid place-items-center mx-auto bg-orange-400/10 border border-orange-300/20 text-3xl">
                {emptyState.icon}
              </div>

              <h3 className="font-display text-2xl text-white mt-4">
                {emptyState.title}
              </h3>

              <p className="text-white/35 text-sm mt-2 leading-relaxed">
                {emptyState.description}
              </p>
            </div>
          )}
        </section>
        {isRollerClipsPhone()&&user?.id&&<div className="rc-community-launch"><RollerClipsPreview shared official={summerOwner}/><span className="rc-community-title">VIDEOS DE LA COMUNIDAD</span><RollerClipsButton shared/><RollerClipsButton shared upload/></div>}
        <RollerFeedCommunity initialPosts={socialPosts} albums={shifterAlbums} cleanDecember={feedDecember} />
        {feedDecember&&<details id="rollerfeed-novedades" className="scroll-mt-36 rounded-2xl border border-white/10 p-3"><summary className="cursor-pointer text-xs font-bold text-white/70">Novedades y comunicados anteriores</summary><div className="mt-3"><RollerFeedSeasonal section="news" /></div></details>}

        {feedDecember&&<RecentApprovedDuties/>}


        


        </div>
        {reactionModalItem && (
          <ReactionsModal
            item={reactionModalItem}
            reactions={getItemReactions(reactionModalItem)}
            profilesByAnyId={profilesByAnyId}
            onClose={() => setReactionModalItem(null)}
          />
        )}
      </div>
    </AppLayout>
  )
}

function RecentApprovedDuties(){
 const [items,setItems]=useState([]),[failed,setFailed]=useState(false)
 useEffect(()=>{let alive=true;async function refresh(){try{const {data,error}=await supabase.rpc('pr_rollerfeed_recent_duties');if(alive){setFailed(Boolean(error));if(!error)setItems(Array.isArray(data)?data:[])}}catch{if(alive)setFailed(true)}}refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')refresh()},60000);window.addEventListener('focus',refresh);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',refresh)}},[])
 if(!items.length&&!failed)return null
 return <section className="rounded-2xl border border-lime-300/20 bg-[#181e16] p-4"><p className="text-[10px] font-black tracking-widest text-lime-200">PR TAREAS · ACTIVIDAD RECIENTE</p><h2 className="mt-1 text-lg font-black">¡Deberes completados!</h2>{failed&&<p role="status" className="mt-2 text-xs text-white/50">No pudimos actualizar los deberes. Volvé a abrir RollerFeed.</p>}<div className="mt-3 space-y-2">{items.map(item=><div key={item.id} className="flex items-center gap-3 rounded-xl bg-black/20 p-3"><DutyProfileAvatar profile={{id:item.profile_id,nombre:item.name,foto:item.foto}} className="h-9 w-9 shrink-0" badge={false}/><div className="min-w-0 flex-1"><p className="text-xs font-black text-white">{item.name}</p><p className="mt-1 break-words text-xs text-white/70">Completó {item.title}</p><p className="mt-1 text-[10px] text-lime-200">{formatRelativeDate(item.completed_at)} · Aprobado</p></div><span className="text-lime-300" aria-label="Aprobado">✓</span></div>)}</div></section>
}
function RollerFeedTopRanking({ profilesByAnyId, profileId }) {
  const [period,setPeriod]=useState('month')
  const [rankingRows,setRankingRows]=useState({week:[],month:[]})
  const [rankingLoading,setRankingLoading]=useState(true)
  const [rankingError,setRankingError]=useState('')
  const navigate=useNavigate()
  useEffect(()=>{
    let active=true
    async function loadRanking(){
      setRankingLoading(true);setRankingError('')
      const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'}).formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]))
      const today=`${parts.year}-${parts.month}-${parts.day}`
      const dayIndex=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.weekday)
      const mondayOffset=dayIndex===0?-6:1-dayIndex
      const monday=new Date(today+'T12:00:00Z')
      monday.setUTCDate(monday.getUTCDate()+mondayOffset)
      const startWeek=monday.toISOString().slice(0,10)
      const startMonth=`${parts.year}-${parts.month}-01`
      const [week,month]=await Promise.all([
        supabase.rpc('pr_get_inline_ranking',{p_start_date:startWeek,p_end_date:today}),
        supabase.rpc('pr_get_inline_ranking',{p_start_date:startMonth,p_end_date:today})
      ])
      if(!active)return
      if(week.error||month.error)setRankingError('No pudimos actualizar la clasificación.')
      else setRankingRows({week:week.data||[],month:month.data||[]})
      setRankingLoading(false)
    }
    loadRanking()
    return ()=>{active=false}
  },[])
  const ranked=useMemo(()=>{
    const rows=[...(rankingRows[period]||[])].map(row=>{
      const id=String(row.alumno_id||'')
      return {id,meters:(Number(row.km)||0)*1000,profile:profilesByAnyId.get(id)||{},sessions:Number(row.sessions)||0}
    }).filter(row=>row.id&&row.meters>0).sort((a,b)=>b.meters-a.meters||b.sessions-a.sessions)
    const withRanks=rows.map((row,i)=>({...row,rank:i+1}))
    const mine=withRanks.find(row=>row.id===String(profileId)||String(row.profile.id||'')===String(profileId)||String(row.profile.auth_user_id||'')===String(profileId))
    const ownProfile=profilesByAnyId.get(String(profileId))||{}
    const ownRow=mine||(profileId?{id:String(ownProfile.id||profileId),meters:0,profile:ownProfile,rank:null}:null)
    return [ownRow,...withRanks.filter(row=>row!==mine)].filter(Boolean).slice(0,5)
  },[rankingRows,period,profilesByAnyId,profileId])
  const max=Math.max(1,...(rankingRows[period]||[]).map(row=>(Number(row.km)||0)*1000))
  const myRank=(rankingRows[period]||[]).findIndex(row=>String(row.alumno_id)===String(profileId)||String(profilesByAnyId.get(String(row.alumno_id))?.auth_user_id||'')===String(profileId))
  const myEntry=myRank>=0?rankingRows[period][myRank]:null
  return <section aria-label="Top Ranking RollerFeed" className="pr-rank-panel relative overflow-hidden rounded-[28px] border border-[#FF0055]/25 bg-gradient-to-br from-[#2a0712] via-[#170910] to-[#0c090e] p-4 sm:p-5">
    <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[#FF0055]/15 blur-3xl"/>
    <div className="relative flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.16em] text-[#FF8CAD]">PR · Top Ranking</p><h2 className="mt-1 font-display text-[25px] leading-tight text-white">Así avanzamos juntos</h2></div><span aria-hidden="true" className="pr-rank-medal text-3xl">🏅</span></div>
    <div className="relative mt-4 flex w-fit max-w-full gap-1 rounded-xl border border-white/10 bg-black/30 p-1" role="group" aria-label="Período del ranking">{[['month','Este mes'],['week','Esta semana']].map(([value,label])=><button key={value} type="button" aria-pressed={period===value} onClick={()=>setPeriod(value)} className={'rounded-lg px-3 py-2 text-[11px] font-bold transition-colors '+(period===value?'bg-[#FF0055] text-white':'text-white/60 hover:text-white')}>{label}</button>)}</div>
    {rankingError&&<p role="alert" className="mt-3 text-xs text-red-200">{rankingError}</p>}
    {rankingLoading?<p role="status" className="mt-5 text-xs text-white/60">Cargando clasificación…</p>:rankingError?<p className="mt-5 text-xs text-white/60">La clasificación no está disponible por ahora.</p>:ranked.length?<div className="relative mx-auto mt-5 grid w-full max-w-[520px] grid-cols-5 items-end gap-1.5 sm:gap-3">{ranked.map((row)=>{
      const name=getProfileName(row.profile)||'Integrante PR'
      const photo=getProfilePhoto(row.profile)
      const percent=Math.max(24,Math.round(row.meters/max*100))
      const isMine=row.id===String(profileId)||String(row.profile.id||'')===String(profileId)||String(row.profile.auth_user_id||'')===String(profileId)
      return <div key={row.id} className="min-w-0 text-center"><div className={`relative flex h-36 items-end rounded-[22px] sm:h-44 sm:rounded-[32px] ${isMine?'bg-[#15301d] ring-1 ring-[#9cff75]/40 shadow-[0_0_16px_rgba(124,255,109,.16)]':'bg-white/[.09]'}`}><div className={`pr-rank-fill pr-rank-animated relative w-full overflow-hidden rounded-[22px] sm:rounded-[32px] ${isMine?'bg-gradient-to-t from-[#126c35] via-[#38c96b] to-[#a5ff72] shadow-[0_0_22px_rgba(113,255,108,.4)]':'bg-gradient-to-t from-[#9d0037] via-[#ee1257] to-[#ff729b]'}`} style={{height:percent+'%'}}>
        <span aria-hidden="true" className="pr-rank-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent motion-safe:animate-pulse"/>
        {row.rank>=1&&row.rank<=4&&<span className="pointer-events-none absolute inset-x-0 bottom-2 z-20 text-center font-display text-[22px] font-black leading-none text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.85)] sm:text-[28px]">{row.rank}</span>}{isMine&&<span className="pointer-events-none absolute inset-x-0 top-1 z-10 text-center text-[8px] font-black tracking-wide text-[#072e17]">VOS</span>}
      </div><button type="button" onClick={()=>row.profile.id&&navigate('/app/comunidad/perfil/'+row.profile.id)} disabled={!row.profile.id} aria-label={'Ver perfil de '+name} style={{bottom:`clamp(8px, calc(${percent}% - 24px), calc(100% - 54px))`}} className="absolute left-1/2 z-10 flex h-10 w-10 shrink-0 -translate-x-1/2 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#220d18] p-0 shadow-[0_0_18px_rgba(255,0,85,.35)] transition-[bottom] duration-500 sm:h-12 sm:w-12 disabled:cursor-default">{photo?<img src={photo} alt={name} style={{width:'100%',height:'100%',aspectRatio:'1 / 1',borderRadius:'50%',objectFit:'cover',display:'block'}}/>:<span className="grid h-full w-full place-items-center rounded-full text-xs font-bold text-white">{getInitials(name)}</span>}</button></div><p className="mt-2 text-[10px] font-black text-white sm:text-[12px]">{(row.meters/1000).toLocaleString('es-UY',{maximumFractionDigits:1})} km</p><p className="mt-1 truncate text-[9px] text-white/65 sm:text-[10px]" title={name}>{isMine?'Vos':name.split(' ')[0]}</p>{row.rank<=3&&<span className="pr-rank-medal text-sm" aria-label={'Puesto '+row.rank}>{['🥇','🥈','🥉'][row.rank-1]}</span>}</div>
    })}</div>:<p className="mt-5 rounded-xl border border-white/10 p-4 text-xs text-white/60">Todavía no hay kilómetros registrados para este período.</p>}
    {profileId&&<p className="relative mt-4 rounded-xl border border-[#FF0055]/20 bg-[#FF0055]/10 px-3 py-2 text-xs font-semibold text-white/80">{myEntry?`Tu posición real: #${myRank+1} · ${(Number(myEntry.km)||0).toLocaleString('es-UY',{maximumFractionDigits:1})} km`:'Todavía no tenés kilómetros registrados en este período.'}</p>}
    <button type="button" onClick={()=>navigate('/ranking-semanal')} className="relative mt-5 w-full rounded-xl border border-[#FF729B]/30 bg-[#FF0055]/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-[#FF0055]/20">Ver clasificación completa →</button>
  </section>
}

function HeroStat({
  value,
  label,
  highlight = false,
}) {
  return (
    <div className="rounded-[21px] border border-white/[0.08] bg-black/25 p-3 text-center">
      <p
        className={`font-display text-[25px] leading-none ${
          highlight ? 'text-orange-300' : 'text-white'
        }`}
      >
        {value}
      </p>

      <p className="text-white/30 text-[8px] uppercase tracking-[0.13em] mt-2">
        {label}
      </p>
    </div>
  )
}

function RollerFeedLoading({ syncing }) {
  return (
    <section
      className="rollerfeed-loading relative overflow-hidden rounded-[28px] border border-orange-300/20 bg-gradient-to-r from-[#211109] via-[#111015] to-[#15101d] p-5"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-orange-500/15 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[22px] border border-orange-300/20 bg-black/25">
          <span className="rollerfeed-loading-skate text-3xl" aria-hidden="true">🛼</span>
          <span className="absolute bottom-2 left-2 right-2 h-px overflow-hidden bg-white/10">
            <span className="rollerfeed-loading-streak block h-full w-1/2 bg-gradient-to-r from-transparent via-orange-300 to-transparent" />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-black uppercase tracking-[.18em] text-orange-300/70">
            RollerFeed en movimiento
          </p>
          <h2 className="mt-1 font-display text-[24px] leading-none text-white">
            {syncing ? 'Sincronizando tu última vuelta…' : 'Armando la pista PR…'}
          </h2>
          <p className="mt-2 text-[11px] leading-5 text-white/38">
            Estamos reuniendo actividades, kilómetros y novedades de la comunidad.
          </p>
        </div>
      </div>
      <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-white/[.07]">
        <span className="rollerfeed-loading-progress block h-full w-2/5 rounded-full bg-gradient-to-r from-orange-500 via-amber-200 to-orange-400" />
      </div>
    </section>
  )
}

function FeedCard({
  item,
  commentSlot,
  reactions,
  profilesByAnyId,
  currentProfileId,
  savingReactionKey,
  onReact,
  onOpenReactions,
}) {
  const reactionProps = {
    reactions,
    profilesByAnyId,
    currentProfileId,
    savingReactionKey,
    onReact,
    onOpenReactions,
  }

  if (item.type === 'BirthdayGroup') {
    return <BirthdayGridCard item={item} reactions={reactions} currentProfileId={currentProfileId} savingReactionKey={savingReactionKey} onReact={onReact} />
  }

  if (item.type === 'Cumpleaños') {
    return <BirthdayCard item={item} {...reactionProps} />
  }

  if (item.type === 'Entrenamiento') {
    return <TrainingCard item={item} commentSlot={commentSlot} {...reactionProps} />
  }

  if (item.type === 'SocialPost') return <SocialPostCard item={item} />

  if (item.type === 'Moment') {
    return <MomentCard item={item} />
  }

  return <CommunityCard item={item} {...reactionProps} />
}

function SocialPostCard({ item }) {
  const navigate=useNavigate()
  const name=[item.author?.nombre,item.author?.apellido].filter(Boolean).join(' ')||'Integrante PR'
  return <article className="overflow-hidden rounded-[29px] border border-white/10 bg-white/[.035] p-4">
    <button type="button" onClick={()=>navigate(`/app/comunidad/perfil/${item.author_id}`)} className="flex items-center gap-3 text-left">
      <ProfileAvatar profileId={item.author_id} photo={item.author?.foto} name={name}/><div><p className="text-sm font-black text-white">{name}</p><p className="mt-1 text-[10px] text-white/35">{new Date(item.created_at).toLocaleString('es-UY')}</p></div>
    </button>
    {item.body&&<p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-white/75">{item.body}</p>}
    {item.media?.length>0&&<div className="mt-3 grid grid-cols-2 gap-1">{item.media.map(photo=><a key={photo.id} href={photo.url} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-xl"><CommunityPhoto src={photo.url}/></a>)}</div>}
    <button type="button" onClick={()=>navigate('/app/comunidad')} className="mt-4 w-full rounded-xl border border-violet-300/20 py-3 text-xs font-bold text-violet-200">{item.comments?.length||0} comentarios · {item.reactions?.length||0} reacciones · Abrir publicación →</button>
  </article>
}

function MomentCard({ item }) {
  const navigate = useNavigate()
  const openMoment = () => navigate(`/app/moments?moment=${item.momentId}`)

  return (
    <article className="overflow-hidden rounded-[28px] border border-violet-300/20 bg-gradient-to-br from-violet-500/[.14] via-[#121018] to-[#09090d]">
      <button type="button" onClick={openMoment} className="w-full text-left">
        <div className="flex items-center gap-3 p-4">
          <ProfileAvatar profileId={item.userId||item.alumno_id||item.profile_id} photo={item.userPhoto} name={item.userName} verified={item.verified} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{item.userName}</p><p className="mt-1 text-[10px] text-white/35">PR Moment · queda {timeLeft(item.expires_at)}</p></div>
          <span className="rounded-full bg-violet-400/10 px-3 py-2 text-[10px] font-bold text-violet-200">Ver</span>
        </div>
        {item.media_type === 'photo' && <img src={item.signed_media_url} alt={item.caption || 'PR Moment'} className="max-h-[460px] w-full bg-black object-contain" />}
        {item.media_type === 'video' && <video src={item.signed_media_url} playsInline preload="metadata" className="max-h-[460px] w-full bg-black object-contain" />}
        {item.media_type === 'text' && <p className="whitespace-pre-wrap break-words px-5 py-8 text-center font-display text-3xl leading-tight text-white">{item.caption}</p>}
        {item.media_type !== 'text' && item.caption && <p className="whitespace-pre-wrap break-words p-4 text-sm text-white/70">{item.caption}</p>}
      </button>
      <button type="button" onClick={openMoment} className="flex w-full items-center justify-between border-t border-white/[.07] px-4 py-3 text-left text-xs text-white/45"><span>Reaccionar o comentar</span><span className="text-violet-200">Abrir Moment →</span></button>
    </article>
  )
}

function ProfileAvatar({
  profileId,
  photo,
  name,
  verified = false,
  size = 'normal',
}) {
  const {user}=useAuth()
  const visualRefresh=useProfileVisualRefresh(user)
  const classes = size === 'large'
    ? (visualRefresh?'w-16 h-16 rounded-[21px]':'w-14 h-14 rounded-[19px]')
    : (visualRefresh?'w-[52px] h-[52px] rounded-[18px]':'w-11 h-11 rounded-[16px]')

  return (
    <div className="relative shrink-0">
      <div
        className={`${classes} overflow-hidden border border-white/[0.10] bg-pr-gold/10 grid place-items-center`}
      >
        {photo ? (
          <img
            src={photo}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-display text-pr-gold font-bold">
            {getInitials(name)}
          </span>
        )}
      </div>

      <ProfileAccessory profileId={profileId}/>
      {verified && <VerifiedBadge size={22} className="absolute -top-1.5 -right-1.5 z-20" />}
    </div>
  )
}

function TrainingCarousel(props){
  const {desktop}=useDesktopEdition()
  if(desktop&&props.enabled)return <div className="rf-training-desktop-grid">{props.children}</div>
  return <MobileTrainingCarousel {...props}/>
}

function MobileTrainingCarousel({children,enabled,pausedExternally,resetKey}){
  const rail=useRef(null),host=useRef(null),lastTouch=useRef(0)
  const [paused,setPaused]=useState(false),[index,setIndex]=useState(0),[onScreen,setOnScreen]=useState(false),[reduce,setReduce]=useState(false)
  const total=Array.isArray(children)?children.length:1
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduce(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[])
  useEffect(()=>{if(!enabled)return;const node=host.current;if(!node)return;if(typeof IntersectionObserver==='undefined'){setOnScreen(true);return}const observer=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{threshold:0.25});observer.observe(node);return()=>observer.disconnect()},[enabled])
  useEffect(()=>{rail.current?.scrollTo({left:0,behavior:'auto'});setIndex(0)},[resetKey,enabled])
  function current(){const node=rail.current;if(!node)return 0;const cards=Array.from(node.children);return cards.reduce((best,c,i)=>Math.abs(c.offsetLeft-node.scrollLeft)<Math.abs((cards[best]?.offsetLeft||0)-node.scrollLeft)?i:best,0)}
  function go(direction){const node=rail.current;if(!node||total<2||node.scrollWidth<=node.clientWidth+2)return;const next=(current()+direction+total)%total;const target=node.children[next];if(target)node.scrollTo({left:target.offsetLeft,behavior:reduce?'auto':'smooth'})}
  useEffect(()=>{if(!enabled||paused||pausedExternally||reduce||!onScreen||total<2)return;const timer=window.setInterval(()=>{const node=rail.current;if(!node||node.scrollWidth<=node.clientWidth+2||document.visibilityState!=='visible'||Date.now()-lastTouch.current<9000||node.matches(':hover')&&window.matchMedia('(hover:hover)').matches||node.contains(document.activeElement)||node.querySelector('textarea:focus,details[open],[data-rf-comments-open="true"]'))return;go(1)},5500);return()=>window.clearInterval(timer)},[enabled,paused,pausedExternally,reduce,onScreen,total])
  if(!enabled)return <div className="space-y-4">{children}</div>
  return <div ref={host} className="rf-training-carousel"><div className="rf-training-carousel-toolbar flex items-center justify-between gap-2 pb-2"><span className="text-[11px] text-white/55">Deslizá para ver más entrenamientos</span><div className="flex items-center gap-1">{total>1&&<><button type="button" className="rf-carousel-control" aria-label="Anterior" onClick={()=>{lastTouch.current=Date.now();go(-1)}}>‹</button><button type="button" className="rf-carousel-control" aria-label={paused?'Reanudar carrusel':'Pausar carrusel'} aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?'▶':'Ⅱ'}</button><button type="button" className="rf-carousel-control" aria-label="Siguiente" onClick={()=>{lastTouch.current=Date.now();go(1)}}>›</button></>}</div></div><div ref={rail} className="rf-training-rail" onScroll={()=>setIndex(current())} onPointerDown={()=>{lastTouch.current=Date.now()}} onTouchStart={()=>{lastTouch.current=Date.now()}} onKeyDown={()=>{lastTouch.current=Date.now()}}>{children}</div>{total>1&&<div className="rf-training-carousel-progress mt-2 flex items-center justify-center gap-2"><div className="h-1 w-20 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#FF3979] transition-all" style={{width:((index+1)/total*100)+'%'}}/></div><span className="text-[10px] tabular-nums text-white/55">{index+1} / {total}</span></div>}</div>
}

function SummerTrackCard({item,commentSlot,reactions,profilesByAnyId,currentProfileId,savingReactionKey,onReact,onOpenReactions}){
  return <article className="rf27-track-story" aria-label={item.title}>
    <div className="rf27-track-body">
      <div className="rf27-track-byline"><ProfileAvatar profileId={item.userId||item.alumno_id||item.profile_id} photo={item.userPhoto} name={item.userName} verified={item.verified}/><div><strong>{item.userName}</strong><small>{formatRelativeDate(item.date)} · {item.source==='strava'?'Strava':'Punta Rollers'}</small></div></div>
      <h3>{item.title}</h3>
      <div className="rf27-track-stats"><span><b>{formatDistance(item.distanceMeters)}</b>Distancia</span><span><b>{formatDuration(item.durationSeconds)}</b>Tiempo</span><span><b>{formatSpeed(item.averageSpeed)}</b>Velocidad</span></div>
      {item.stravaUrl&&<a href={item.stravaUrl} target="_blank" rel="noreferrer" className="rf27-textLink">Ver en Strava ↗</a>}
      <details className="rf27-post-comments"><summary><span aria-hidden="true">⌁</span>Comentarios<span aria-hidden="true">⌄</span></summary><div className="rf27-conversation">{commentSlot}</div></details>
    </div>
    <aside className="rf27-side-reactions" aria-label="Reaccionar a la rodada"><ReactionPanel rail item={item} reactions={reactions} profilesByAnyId={profilesByAnyId} currentProfileId={currentProfileId} savingReactionKey={savingReactionKey} onReact={onReact} onOpenReactions={onOpenReactions}/></aside>
  </article>
}

function TrainingCard({
  item, commentSlot, reactions, profilesByAnyId, currentProfileId,
  savingReactionKey, onReact, onOpenReactions,
}) {
  return (
    <article className="rf-training-card">
      <div className="rf-training-edge" aria-hidden="true"/>
      <div className="relative px-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <ProfileAvatar profileId={item.userId||item.alumno_id||item.profile_id} photo={item.userPhoto} name={item.userName} verified={item.verified} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-extrabold text-white">{item.userName}</p>
            <p className="mt-0.5 text-[11px] text-white/60">{formatRelativeDate(item.date)} · {item.source === 'strava' ? 'Strava' : 'Punta Rollers'}</p>
          </div>
          <span className="shrink-0 rounded-full border border-[#FF0055]/25 bg-[#FF0055]/10 px-2 py-1 text-[9px] font-black uppercase tracking-wide text-[#FF80A9]">🛼 Entreno</span>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2"><h3 className="min-w-0 break-words text-sm font-extrabold text-white" title={item.title}>{item.title}</h3><svg aria-hidden="true" viewBox="0 0 150 22" className="h-5 w-20 shrink-0 opacity-90"><path className="rf-pulse" d="M1 11h40l7-5 8 12 8-17 9 20 8-10h68"/></svg></div>
        <div className="rf-training-metrics mt-3 grid grid-cols-3 gap-1">
          <div className="rf-training-metric">
            <p className="text-[9px] font-bold uppercase tracking-wide text-white/55">Distancia</p>
            <p className="mt-1 text-[19px] font-black tabular-nums leading-tight text-[#ff83ad]">{formatDistance(item.distanceMeters)}</p>
          </div>
          
          <div className="rf-training-metric">
            <p className="text-[9px] font-bold uppercase tracking-wide text-white/55">Tiempo</p>
            <p className="mt-1 text-[16px] font-extrabold tabular-nums leading-tight text-white">{formatDuration(item.durationSeconds)}</p>
          </div>
          
          <div className="rf-training-metric">
            <p className="text-[9px] font-bold uppercase tracking-wide text-white/55">Velocidad</p>
            <p className="mt-1 text-[16px] font-extrabold tabular-nums leading-tight text-white">{formatSpeed(item.averageSpeed)}</p>
          </div>
        </div>
        <ReactionPanel
          item={item} reactions={reactions} profilesByAnyId={profilesByAnyId}
          currentProfileId={currentProfileId} savingReactionKey={savingReactionKey}
          onReact={onReact} onOpenReactions={onOpenReactions}
          action={item.stravaUrl ? <a href={item.stravaUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-[#FF80A9]">Strava ↗</a> : null}
        />
        {commentSlot}
      </div>
    </article>
  )
}

function BirthdayCard({item,reactions,profilesByAnyId,currentProfileId,savingReactionKey,onReact,onOpenReactions}) {
  return <article className="pr-rf-birthday-live relative isolate overflow-hidden rounded-[26px] border border-pink-300/30 bg-[#23132b] p-4 shadow-[0_12px_28px_rgba(236,72,153,.10)] sm:p-5">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,.23),transparent_62%),radial-gradient(ellipse_at_bottom_left,rgba(251,191,36,.12),transparent_55%)]"/>
    <style>{`
      @keyframes prRfBirthdayEnter{from{opacity:.55;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
      @keyframes prRfBirthdayConfetti{0%{opacity:0;transform:translate3d(0,-12px,0) rotate(0deg)}12%{opacity:.8}82%{opacity:.75}100%{opacity:0;transform:translate3d(var(--drift),320px,0) rotate(300deg)}}
      @keyframes prRfBirthdayGlow{0%,100%{opacity:.3;transform:scale(.97)}50%{opacity:.6;transform:scale(1.06)}}
      @keyframes prRfBirthdaySpark{0%,100%{opacity:.3;transform:scale(.75)}50%{opacity:1;transform:scale(1.12)}}
      @keyframes prRfBirthdayCake{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-3px) rotate(4deg)}}
      .pr-rf-birthday-live{animation:prRfBirthdayEnter .4s ease-out both}
      .pr-rf-birthday-confetti{animation:prRfBirthdayConfetti 3.5s var(--delay) ease-in both;opacity:0}
      .pr-rf-birthday-glow{animation:prRfBirthdayGlow 5s ease-in-out infinite}
      .pr-rf-birthday-spark{animation:prRfBirthdaySpark 2.8s var(--delay,0s) ease-in-out infinite}
      .pr-rf-birthday-cake{animation:prRfBirthdayCake 3s ease-in-out infinite}
      @media(prefers-reduced-motion:reduce){.pr-rf-birthday-live,.pr-rf-birthday-live *{animation:none!important}.pr-rf-birthday-confetti{display:none!important}.pr-rf-birthday-spark{opacity:.7}}
    `}</style>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="pr-rf-birthday-glow absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(244,114,182,.35),transparent_68%)]"/>
      {Array.from({length:18},(_,i)=><i key={i} className="pr-rf-birthday-confetti absolute" style={{left:(i*37%96+2)+'%',top:'-15px',width:i%3===0?6:4,height:i%3===0?6:10,borderRadius:i%3===0?'50%':'1px',background:['#fcd34d','#f9a8d4','#c4b5fd','#fef3c7'][i%4],'--delay':(i%7*.12)+'s','--drift':((i%2?1:-1)*(8+i%5*6))+'px'}}/>)}
      {[{x:90,y:14},{x:82,y:36},{x:96,y:60},{x:63,y:9}].map((p,i)=><span key={i} className="pr-rf-birthday-spark absolute text-amber-200/80" style={{left:p.x+'%',top:p.y+'%',fontSize:i%2?9:14,'--delay':i*.6+'s'}}>✦</span>)}
    </div>
    <svg aria-hidden="true" viewBox="0 0 150 150" className="pointer-events-none absolute right-0 top-0 w-32 opacity-70" fill="none"><path d="M14 31l8 12m77-26l-4 15m34 37l-13 4M32 120l12-8" stroke="#fcd34d" strokeWidth="4" strokeLinecap="round"/><path d="M54 19l4 5m82 92l-7 9M84 89l8 10" stroke="#f9a8d4" strokeWidth="4" strokeLinecap="round"/><circle cx="42" cy="65" r="3" fill="#e9d5ff"/><circle cx="110" cy="125" r="4" fill="#fcd34d"/></svg>
    <div className="relative flex items-center gap-2"><span className="rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-[10px] font-black uppercase tracking-[.15em] text-amber-100">HOY · ESPECIAL PR</span><span className="pr-rf-birthday-spark text-lg text-amber-200" aria-hidden="true">✦</span></div>
    <div className="relative mt-5 flex items-center gap-4"><div className="relative shrink-0"><div className="grid h-[76px] w-[76px] place-items-center overflow-hidden rounded-full border-2 border-amber-200 bg-pink-400/15 text-2xl font-black text-pink-100 shadow-[0_0_0_5px_rgba(251,191,36,.10)]">{item.userPhoto?<img src={item.userPhoto} alt="" className="h-full w-full object-cover"/>:getInitials(item.userName)}</div><span aria-hidden="true" className="pr-rf-birthday-cake absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-amber-200/40 bg-[#3b223b] text-lg">🎂</span></div><div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-widest text-pink-200">¡Feliz cumpleaños!</p><h3 className="mt-1 break-words font-display text-[28px] leading-none text-white sm:text-3xl">{item.userName}</h3></div></div>
    <p className="relative mt-4 text-sm leading-relaxed text-pink-100/80">Que este nuevo año esté lleno de alegría, aventuras y momentos sobre ruedas. ¡Dejale tu saludo!</p>
    <ReactionPanel item={item} reactions={reactions} profilesByAnyId={profilesByAnyId} currentProfileId={currentProfileId} savingReactionKey={savingReactionKey} onReact={onReact} onOpenReactions={onOpenReactions}/>
  </article>
}

function BirthdayGridCard({ item, reactions, currentProfileId, savingReactionKey, onReact }) {
  const rows = Array.isArray(item.items) ? item.items : []
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-fuchsia-300/20 bg-gradient-to-br from-fuchsia-500/[.13] via-[#151019] to-[#0b090d] p-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-[8px] font-black uppercase tracking-[.18em] text-fuchsia-200/70">AGENDA PR</p><h3 className="mt-1 font-display text-[24px] text-white">Próximos cumpleaños</h3></div>
        <div className="grid h-11 w-11 place-items-center rounded-[16px] border border-fuchsia-300/20 bg-fuchsia-400/10 text-xl">🎂</div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {rows.map((birthday) => {
          const birthdayReactions = (reactions || []).filter((reaction) => String(reaction.feed_key) === String(birthday.id))
          const myReaction = birthdayReactions.find((reaction) => String(reaction.profile_id) === String(currentProfileId))
          const heartCount = birthdayReactions.filter((reaction) => reaction.reaction === 'corazon').length
          const dateLabel = new Date(birthday.birthdayDate).toLocaleDateString('es-UY',{day:'numeric',month:'short'})
          return <article key={birthday.id} className="relative min-h-[170px] overflow-hidden rounded-[22px] border border-white/[.07] bg-black/20 p-3">
            <div className="flex items-start justify-between gap-2"><ProfileAvatar profileId={birthday.userId} photo={birthday.userPhoto} name={birthday.userName} verified={birthday.verified}/><span className="text-base">🎂</span></div>
            <p className="mt-3 truncate text-sm font-black text-white">{birthday.userName}</p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[.08em] text-fuchsia-200/70">{birthday.daysUntil===0?'HOY':dateLabel}</p>
            <button type="button" disabled={Boolean(savingReactionKey)} onClick={()=>onReact(birthday,'corazon')} className={'absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-black '+(myReaction?.reaction==='corazon'?'border-pink-300/30 bg-pink-400/15 text-pink-200':'border-white/[.08] bg-white/[.035] text-white/45')}><span>❤️</span>{heartCount>0&&<span>{heartCount}</span>}</button>
          </article>
        })}
      </div>
    </section>
  )
}

function CommunityCard({
  item,
  reactions,
  profilesByAnyId,
  currentProfileId,
  savingReactionKey,
  onReact,
  onOpenReactions,
}) {
  const isAchievement = item.type === 'Logro'
  const isBadge = item.type === 'Insignia'
  const isEvent = item.type === 'Evento'

  const icon = isAchievement ? '✓' : isBadge
    ? '🏅'
    : isEvent
      ? '📅'
      : '📣'

  return (
    <article className={`relative overflow-hidden rounded-[29px] border p-5 ${isAchievement?'border-amber-200/45 bg-[radial-gradient(circle_at_95%_0%,rgba(251,191,36,.2),transparent_50%),linear-gradient(135deg,#173b2b,#151912)] shadow-[0_12px_35px_rgba(16,185,129,.12)]':'border-white/[0.08] bg-gradient-to-br from-white/[0.045] to-white/[0.018]'}`}>
      <div className="flex items-center gap-3">
        <ProfileAvatar
          profileId={item.userId||item.alumno_id||item.profile_id}
          photo={item.userPhoto}
          name={item.userName}
          verified={item.verified}
        />

        <div className="min-w-0 flex-1">
          <p className="text-white text-sm font-bold truncate">
            {item.userName}
          </p>

          <p className="text-white/28 text-[10px] mt-1">
            {formatRelativeDate(item.date)}
          </p>
        </div>

        <div className="w-11 h-11 rounded-[17px] border border-white/[0.08] bg-white/[0.04] grid place-items-center text-xl">
          {icon}
        </div>
      </div>

      <div className="mt-4">
        <p className="section-label text-pr-gold">
          {isAchievement?'LOGRO DESBLOQUEADO · ROAD TO SHIFTER':item.type}
        </p>

        <h3 className="font-display text-[24px] leading-tight text-white mt-2">
          {item.title}
        </h3>

        {item.description && (
          <p className="text-white/43 text-sm leading-relaxed mt-3">
            {item.description}
          </p>
        )}
      </div>

      {isEvent && (item.eventLocation || item.eventUrl) && (
        <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-2">
          {item.eventLocation && (
            <p className="text-white/45 text-xs">
              📍 {item.eventLocation}
            </p>
          )}

          {item.eventUrl && (
            <a
              href={item.eventUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex text-pr-gold text-xs font-bold"
            >
              Ver información →
            </a>
          )}
        </div>
      )}

      {isEvent && item.eventRange && (
        <p className="mt-3 text-[11px] font-semibold text-orange-200/75">
          🗓️ {item.eventRange}
        </p>
      )}

      {item.creatorName && (
        <p className="text-white/28 text-[9px] text-right mt-4 pt-4 border-t border-white/[0.06]">
          {isBadge ? 'Otorgada por' : 'Publicado por'}{' '}
          {item.creatorName}
        </p>
      )}

      <ReactionPanel
        item={item}
        reactions={reactions}
        profilesByAnyId={profilesByAnyId}
        currentProfileId={currentProfileId}
        savingReactionKey={savingReactionKey}
        onReact={onReact}
        onOpenReactions={onOpenReactions}
      />
    </article>
  )
}

function Metric({
  label,
  value,
  highlight = false,
}) {
  return (
    <div className="rounded-[20px] border border-white/[0.07] bg-black/25 p-3 text-center min-w-0">
      <p className="text-white/25 text-[8px] uppercase tracking-wider">
        {label}
      </p>

      <p
        className={`text-[12px] font-bold mt-1 truncate ${
          highlight ? 'text-orange-300' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  )
}

function ReactionPanel({
  item,
  reactions = [],
  profilesByAnyId,
  currentProfileId,
  savingReactionKey,
  onReact,
  onOpenReactions,
  action = null,
  rail = false,
}) {
  const [reactionBurst,setReactionBurst]=useState(null)
  const reactionTimer=useRef(null)
  useEffect(()=>()=>clearTimeout(reactionTimer.current),[])
  const myReaction = reactions.find(
    (reaction) =>
      String(reaction.profile_id) === String(currentProfileId)
  )

  const counts = REACTION_OPTIONS.reduce((result, option) => {
    result[option.key] = reactions.filter(
      (reaction) => reaction.reaction === option.key
    ).length
    return result
  }, {})

  const reactorProfiles = reactions
    .map((reaction) =>
      findProfile(profilesByAnyId, reaction.profile_id)
    )
    .filter(
      (profile) => profile && Object.keys(profile).length > 0
    )

  const names = reactorProfiles.map(getProfileName).filter(Boolean)
  const summary =
    names.length === 0
      ? ''
      : names.length === 1
        ? names[0]
        : names.length === 2
          ? `${names[0]} y ${names[1]}`
          : `${names[0]}, ${names[1]} y ${names.length - 2} más`

  return (
    <div className={rail?"rf27-track-reactions":"mt-4 border-t border-white/[0.07] pt-4"}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {REACTION_OPTIONS.map((option) => {
            const selected = myReaction?.reaction === option.key
            const saving =
              savingReactionKey === `${item.id}-${option.key}`

            return (
              <button
                key={option.key}
                type="button"
                disabled={Boolean(savingReactionKey)}
                onClick={() => {if(!selected){setReactionBurst({key:option.key,nonce:Date.now()});clearTimeout(reactionTimer.current);reactionTimer.current=setTimeout(()=>setReactionBurst(null),850)}onReact(item,option.key)}}
                aria-label={option.label}
                aria-pressed={rail?selected:undefined}
                title={option.label}
                className={(rail?"pr-social-reaction ":"")+`relative min-w-[42px] rounded-full border px-2 py-1.5 text-[11px] font-bold transition active:scale-95 disabled:opacity-60 ${
                  selected
                    ? 'border-orange-300/45 bg-orange-400/20 text-white'
                    : 'border-white/[0.08] bg-white/[0.035] text-white/58'
                }`}
              >
                <span className={reactionBurst?.key===option.key?'pr-social-bounce inline-block':'inline-block'} key={reactionBurst?.key===option.key?reactionBurst.nonce:'still'}>{option.icon}</span>{reactionBurst?.key===option.key&&<span aria-hidden="true" className="rf-reaction-spark">✦ {option.icon} ✧</span>}{' '}
                {counts[option.key] || ''}
              </button>
            )
          })}
        </div>

        {action}
      </div>

      {reactions.length > 0 && (
        <button
          type="button"
          onClick={onOpenReactions}
          aria-label={rail?"Ver quiénes reaccionaron a la rodada":undefined}
          className={rail?"rf27-track-who":"mt-3 flex w-full items-center gap-2 text-left"}
        >
          <span className="flex -space-x-2">
            {reactorProfiles.slice(0, 3).map((profile, index) => {
              const name = getProfileName(profile)
              const photo = getProfilePhoto(profile)

              return (
                <span
                  key={`${profile.id || index}-${index}`}
                  className="grid h-7 w-7 place-items-center overflow-hidden rounded-full border-2 border-[#101014] bg-pr-gold/15"
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[8px] font-black text-pr-gold">
                      {getInitials(name)}
                    </span>
                  )}
                </span>
              )
            })}
          </span>

          <span className="min-w-0 flex-1 truncate text-[10px] text-white/42">
            {summary || `${reactions.length} reacciones`}
          </span>
          <span className="text-xs text-white/20">›</span>
        </button>
      )}
    </div>
  )
}

function ReactionsModal({
  item,
  reactions = [],
  profilesByAnyId,
  onClose,
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 px-3 pb-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <section
        className="w-full max-w-md overflow-hidden rounded-[30px] border border-white/[0.10] bg-[#111117] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="min-w-0">
            <p className="section-label text-orange-200">Reacciones</p>
            <h3 className="mt-1 max-w-[260px] truncate font-display text-xl text-white">
              {item?.title || 'Publicación'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar reacciones"
            className="grid h-10 w-10 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-white/55"
          >
            ×
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {reactions.length > 0 ? (
            reactions.map((reaction) => {
              const profile = findProfile(
                profilesByAnyId,
                reaction.profile_id
              )
              const name = getProfileName(profile) || 'Integrante PR'
              const option = getReactionOption(reaction.reaction)

              return (
                <div
                  key={reaction.id}
                  className="flex items-center gap-3 rounded-[20px] px-2 py-3"
                >
                  <ProfileAvatar
                    profileId={profile?.id}
                    photo={getProfilePhoto(profile)}
                    name={name}
                    verified={getProfileVerified(profile)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">
                      {name}
                    </p>
                    <p className="mt-1 text-[10px] text-white/30">
                      {option.label}
                    </p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-xl">
                    {option.icon}
                  </span>
                </div>
              )
            })
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-white/40">
                Todavía no hay reacciones.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function LoadingFeedCard() {
  return (
    <div className="rounded-[30px] border border-white/[0.07] bg-white/[0.025] p-4 animate-pulse">
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-[16px] bg-white/[0.05]" />

        <div className="flex-1">
          <div className="w-32 h-4 rounded-full bg-white/[0.05]" />
          <div className="w-20 h-3 rounded-full bg-white/[0.04] mt-2" />
        </div>
      </div>

      <div className="w-3/4 h-7 rounded-lg bg-white/[0.05] mt-5" />
      <div className="w-full h-4 rounded-lg bg-white/[0.04] mt-4" />

      <div className="grid grid-cols-3 gap-2 mt-4">
        <div className="h-16 rounded-[18px] bg-white/[0.04]" />
        <div className="h-16 rounded-[18px] bg-white/[0.04]" />
        <div className="h-16 rounded-[18px] bg-white/[0.04]" />
      </div>
    </div>
  )
          }
