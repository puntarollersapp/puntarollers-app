import PRMascot from './pages/PRMascot'
import AdminClassGroups from './pages/AdminClassGroups'
import SecretSanta from './pages/SecretSanta'
import {PRUsageTracker} from './components/PRUsageAnalytics'
import RouteSkeleton from './components/RouteSkeleton'
import Edition2027Loading from './components/Edition2027Loading'
import { PrGoLaunchOwnerProvider, useEdition2027 } from './lib/prGoLaunchOwner'
import { isEdition2027Route, isCachedOwnerCandidate, editionGate } from './lib/owner2027'
import './styles/edition-2027.css'
import './styles/navigation-2027.css'
import {OwnerStandaloneNavigation} from './components/OwnerHeader2027'
import './styles/editorial-2027.css'
import OwnerNavigationGesture from './components/OwnerNavigationGesture'
import PRGo from './pages/PRGo'
import AdminActividadUsuarios from './pages/AdminActividadUsuarios'
import ConversometroPage from './features/conversometro/ConversometroPage'
import ConversometroAdminPage from './features/conversometro/ConversometroAdminPage'
import SomosPR from './pages/SomosPR'
import AdminSomosPR from './pages/AdminSomosPR'
import PRVoice from './pages/PRVoice'
import AdminPRVoice from './pages/AdminPRVoice'
import AdminRollerFeed from './pages/AdminRollerFeed'
import AdminPRCard from './pages/AdminPRCard'
import PRCardDemo from './pages/PRCardDemo'
import PRPass2027, { PRPassCommerce2027 } from './pages/PRPass2027'
import { isTransitionStudent, isTransitionPrivatePath, transitionDestination } from './lib/prTransition'
import PRTareasNueva from './pages/PRTareasNueva'
import PatchFramesAdmin from './pages/PatchFramesAdmin'
import ShifterFinal from './pages/ShifterFinal'
import PRTrainingV2Lab from './pages/PRTrainingV2Lab'
import Ecosistema from './pages/Ecosistema'
import ClinicParticipationAdmin from './pages/ClinicParticipationAdmin'
import { EcosistemaActive, EcosistemaOrbit, EcosistemaPatch } from './pages/EcosistemaModules'
import PRCheckAdmin from './pages/PRCheckAdmin'
import PRCheckID from './pages/PRCheckID'
import PRAwards from './pages/PRAwards'
import AdminPRAwards from './pages/AdminPRAwards'
import RollerMap from './pages/RollerMap'
import PRKidsClub from './pages/PRKidsClub'
import AdminKidsSolicitudes from './pages/AdminKidsSolicitudes'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
const RClipPublic = lazy(() => import('./pages/RClipPublic'))
const Wrapped = lazy(() => import('./pages/Wrapped'))
const Cartas = lazy(() => import('./pages/Cartas'))
const AdminPRGoControl = lazy(() => import('./pages/AdminPRGoControl'))
const AdminCollectibles = lazy(() => import('./pages/AdminCollectibles'))
const TeacherAwards = lazy(() => import('./pages/TeacherAwards'))
const TeacherObservations = lazy(() => import('./pages/ClassObservations'))
const AdminAccessories = lazy(() => import('./pages/AdminAccessories'))
const AdminSecretSanta = lazy(() => import('./pages/AdminSecretSanta'))
const SmartPassManager = lazy(() => import('./pages/SmartPassManager'))
const SmartPassView = lazy(() => import('./pages/SmartPassManager').then(m => ({default:m.SmartPassView})))
import './closed-status.css'
import './rollerween.css'
import { isRollerweenActive } from './lib/rollerween'
import { AuthProvider, useAuth } from './lib/auth'
import LoadingScreen from './components/LoadingScreen'
import StudentLaunchGate from './components/StudentLaunchGate'
import RequiredEmailGate from './components/RequiredEmailGate'
import AppLayout, { DesktopStandalone } from './layouts/AppLayout'
import PRControlHub from './components/admin/PRControlHub'
import RollerFeedPinnedPodium from './components/RollerFeedPinnedPodium'
import AmigosPRProfilePortal from './components/profile/AmigosPRProfilePortal'
import Home from './pages/Home';import Login from './pages/Login';import Dashboard from './pages/Dashboard';import Profile from './pages/Profile';import Profile2026 from './pages/Profile2026';import MusicPage from './pages/Music';import PRCardPage from './pages/PRCard';import ActivityPage from './pages/Activity';import MyActivity from './pages/MyActivity';import ServicesPage from './pages/Services';import ContentPage from './pages/Content';import StorePage from './pages/Store';import Admin from './pages/Admin';import AdminAlumnos from './pages/AdminAlumnos';import AdminAlumnoFicha from './pages/AdminAlumnoFicha';import Alianza from './pages/Alianza';import Cuponeras from './pages/Cuponeras';import Personalizadas from './pages/Personalizadas';import AdminPersonalizadasBulk from './pages/AdminPersonalizadasBulk';import PasaporteKids from './pages/PasaporteKids';import PRKidsSellos from './pages/PRKidsSellos';import AdminPRKidsSellos from './pages/AdminPRKidsSellos';import Uniformes from './pages/Uniformes';import Tracking from './pages/Tracking';import TrackingPublic from './pages/TrackingPublic';import TrackPublicView from './pages/TrackPublicView';import Terminos from './pages/Terminos';import StravaCallback from './pages/StravaCallback';import CommunityPage from './pages/Community';import MessagesPage from './pages/Messages';import PublicRollerFeed from './pages/PublicRollerFeed';import PublicWeeklyRanking from './pages/PublicWeeklyRanking';import MiEvolucion from './pages/MiEvolucion';import AvatarPremiumPreview from './pages/AvatarPremiumPreview';import Insignias from './pages/Insignias';import Inscripciones2026 from './pages/Inscripciones2026';import AdminInscripciones2026 from './pages/AdminInscripciones2026';import AdminEquipmentLibrary from './pages/AdminEquipmentLibrary';import PRKidsInscripciones2026 from './pages/PRKidsInscripciones2026';import ClinicaMiguelSept2026 from './pages/ClinicaMiguelSept2026';import ClinicaMiguelOct2026 from './pages/ClinicaMiguelOct2026';import ClinicaSeptExperience from './pages/ClinicaSeptExperience';import ClinicaSeptDiploma from './pages/ClinicaSeptDiploma';import ClinicaSeptResultados from './pages/ClinicaSeptResultados';import PRMoments from './pages/PRMoments';import WelcomeAccess from './pages/WelcomeAccess';import AdminAccessRequests from './pages/AdminAccessRequests';import PRTesoreria from './pages/PRTesoreria';import PREmailsAdmin from './pages/PREmailsAdmin';import PRSummerEmails from './pages/PRSummerEmails';import PRTraining from './pages/PRTraining';import PRPerformance from './pages/PRPerformance';import MyPR from './pages/MyPR';import AdminTracking from './pages/AdminTracking';import FriendProfile from './pages/FriendProfile'
function PrivateRoute({children}){const{user,loading}=useAuth(),location=useLocation();if(loading)return <RouteSkeleton/>;if(!user)return <Navigate to={"/login?next="+encodeURIComponent(location.pathname+location.search)} state={{from:location}} replace/>;if(user.role==='familiar')return <Navigate to="/kids" replace/>;if(location.pathname==='/app/qr-id')return <RequiredEmailGate>{children}</RequiredEmailGate>;return isTransitionStudent(user)&&user.role!=='alumno'?<StudentLaunchGate user={user}>{children}</StudentLaunchGate>:<RequiredEmailGate><StudentLaunchGate user={user}>{children}</StudentLaunchGate></RequiredEmailGate>}
function AdminRoute({children}){const{user,loading}=useAuth(),location=useLocation();if(loading)return <RouteSkeleton/>;if(!user)return <Navigate to="/login" state={{from:location}} replace/>;if(!['admin','profesor'].includes(user.role))return <Navigate to="/app/perfil" replace/>;if(user.id==='profe-david'&&!['/admin','/admin/tareas','/admin/pr-check','/admin/reconocimientos','/admin/observaciones'].includes(location.pathname))return <Navigate to="/admin" replace/>;return <RequiredEmailGate><StudentLaunchGate user={user}>{children}</StudentLaunchGate></RequiredEmailGate>}
function FullAdminRoute({children}){const{user,loading}=useAuth(),location=useLocation();if(loading)return <RouteSkeleton/>;if(!user)return <Navigate to={'/login?next='+encodeURIComponent(location.pathname+location.search)} state={{from:location}} replace/>;if(user.role!=='admin')return <Navigate to="/admin" replace/>;return <RequiredEmailGate><StudentLaunchGate user={user}>{children}</StudentLaunchGate></RequiredEmailGate>}
function TreasuryRoute({children}){
 const {user,loading}=useAuth(),location=useLocation();
 const [permission,setPermission]=useState({id:null,role:null,ready:false});
 useEffect(()=>{let active=true;const id=user?.id;if(!id)return;setPermission({id,role:null,ready:false});
  import('./lib/supabase').then(({supabase})=>supabase.rpc('pr_finance_role')).then(({data,error})=>{if(active)setPermission({id,role:error?null:data,ready:true})}).catch(()=>{if(active)setPermission({id,role:null,ready:true})});
  return()=>{active=false};
 },[user?.id]);
 if(loading)return <RouteSkeleton/>;
 if(!user)return <Navigate to="/login" state={{from:location}} replace/>;
 if(permission.id!==user.id||!permission.ready)return <RouteSkeleton/>;
 if(!['director','operator'].includes(permission.role))return <Navigate to="/app/perfil" replace/>;
 return <RequiredEmailGate>{children}</RequiredEmailGate>
}
function AccessEnforced({children}){return <AppLayout>{children}</AppLayout>}
function ActivityWithPinnedPodium(){return <><RollerFeedPinnedPodium/><ActivityPage/></>}
function Profile2026WithAmigosPR(){return <><Profile2026/><AmigosPRProfilePortal/></>}
function LegacyProfileWithAmigosPR(){return <><Profile/><AmigosPRProfilePortal/></>}
function TransitionRouteGate({children}){const {user,loading}=useAuth();const {pathname}=useLocation();if(loading)return <RouteSkeleton/>;if(user&&isTransitionStudent(user)&&isTransitionPrivatePath(pathname)&&pathname!=='/app/shifter')return <Navigate to="/app/shifter" replace/>;return children}
function HomeEntry(){const {user,loading}=useAuth();if(loading)return <RouteSkeleton/>;return user?.role==='alumno'?<Navigate to={transitionDestination(user,'/app/actividad')} replace/>:<Home/>}
function AppEntryRedirect(){const {user}=useAuth();return <Navigate to={transitionDestination(user,'/app/actividad')} replace/>}
function EnrollmentLegacyRedirect({to}){const {search,hash}=useLocation();return <Navigate to={to+search+hash} replace/>}
function AppRoutes(){return <><OwnerNavigationGesture/><OwnerStandaloneNavigation/><TransitionRouteGate><Routes><Route path="/" element={<HomeEntry/>}/><Route path="/login" element={<Login/>}/><Route path="/kids" element={<PRKidsClub/>}/><Route path="/kids/solicitud" element={<Navigate to="/kids?registro=1" replace/>}/><Route path="/pr-kids" element={<Navigate to="/kids" replace/>}/><Route path="/somos-pr" element={<SomosPR/>}/><Route path="/prcard-demo" element={<PRCardDemo/>}/><Route path="/pr-pass" element={<PRPass2027/>}/><Route path="/pr-pass/comercios" element={<PRPassCommerce2027/>}/><Route path="/admin/somos-pr" element={<FullAdminRoute><AdminSomosPR/></FullAdminRoute>}/><Route path="/rollerfeed" element={<PublicRollerFeed/>}/><Route path="/rclip/:token" element={<Suspense fallback={<RouteSkeleton/>}><RClipPublic/></Suspense>}/><Route path="/ranking-semanal" element={<PublicWeeklyRanking/>}/><Route path="/inscripciones-2027" element={<Inscripciones2026/>}/><Route path="/inscripciones-kids-2027" element={<PRKidsInscripciones2026/>}/><Route path="/inscripciones-2026" element={<EnrollmentLegacyRedirect to="/inscripciones-2027"/>}/><Route path="/inscripciones-kids-2026" element={<EnrollmentLegacyRedirect to="/inscripciones-kids-2027"/>}/><Route path="/clinica-miguel-septiembre" element={<ClinicaMiguelSept2026/>}/><Route path="/clinica-septiembre-2026" element={<ClinicaSeptExperience/>}/><Route path="/clinica-septiembre-2026/diploma" element={<ClinicaSeptDiploma/>}/><Route path="/clinica-septiembre-2026/resultados" element={<ClinicaSeptResultados/>}/><Route path="/clinica-miguel-octubre" element={<ClinicaMiguelOct2026/>}/><Route path="/personalizadas" element={<Personalizadas/>}/><Route path="/bienvenido" element={<WelcomeAccess/>}/><Route path="/soy-nuevo" element={<Navigate to="/bienvenido" replace/>}/><Route path="/alianza" element={<Alianza/>}/><Route path="/cuponeras" element={<Cuponeras/>}/><Route path="/pasaporte-kids" element={<PasaporteKids/>}/><Route path="/club-sellos-kids" element={<PRKidsSellos/>}/><Route path="/uniformes" element={<Uniformes/>}/><Route path="/tracking" element={<TrackingPublic/>}/><Route path="/t/:publicId" element={<TrackPublicView/>}/><Route path="/terminos" element={<Terminos/>}/><Route path="/prgo" element={<Navigate to="/app/pr-go" replace/>}/><Route path="/app/pr-go" element={<PrivateRoute><PRGo/></PrivateRoute>}/><Route path="/app/wrapped" element={<PrivateRoute><AccessEnforced><Suspense fallback={<RouteSkeleton/>}><Wrapped/></Suspense></AccessEnforced></PrivateRoute>}/><Route path="/app/dashboard" element={<PrivateRoute><Dashboard/></PrivateRoute>}/><Route path="/app/secret-santa" element={<PrivateRoute><SecretSanta/></PrivateRoute>}/><Route path="/app/perfil" element={<PrivateRoute><Profile2026WithAmigosPR/></PrivateRoute>}/><Route path="/app/perfil-clasico" element={<PrivateRoute><LegacyProfileWithAmigosPR/></PrivateRoute>}/><Route path="/app/avatar" element={<PrivateRoute><AccessEnforced><Navigate to="/app/avatar-premium" replace/></AccessEnforced></PrivateRoute>}/><Route path="/app/avatar-premium" element={<PrivateRoute><AvatarPremiumPreview/></PrivateRoute>}/><Route path="/app/evolucion" element={<PrivateRoute><MiEvolucion/></PrivateRoute>}/><Route path="/app/entrenamiento" element={<PrivateRoute><MyActivity/></PrivateRoute>}/><Route path="/app/shifter" element={<PrivateRoute><ShifterFinal/></PrivateRoute>}/><Route path="/app/conversometro" element={<PrivateRoute><ConversometroPage/></PrivateRoute>}/><Route path="/admin/conversometro" element={<FullAdminRoute><ConversometroAdminPage/></FullAdminRoute>}/><Route path="/app/deberes" element={<PrivateRoute><PRTraining/></PrivateRoute>}/><Route path="/app/tareas" element={<PrivateRoute><PRTrainingV2Lab/></PrivateRoute>}/><Route path="/app/ecosistema" element={<PrivateRoute><Ecosistema/></PrivateRoute>}/><Route path="/admin/patch-marcos" element={<FullAdminRoute><PatchFramesAdmin/></FullAdminRoute>}/><Route path="/admin/clinicas-participacion" element={<FullAdminRoute><ClinicParticipationAdmin/></FullAdminRoute>}/><Route path="/app/ecosistema/active" element={<PrivateRoute><EcosistemaActive/></PrivateRoute>}/><Route path="/app/ecosistema/orbit" element={<PrivateRoute><EcosistemaOrbit/></PrivateRoute>}/><Route path="/app/ecosistema/patch" element={<PrivateRoute><EcosistemaPatch/></PrivateRoute>}/><Route path="/admin/pr-training-lab" element={<PrivateRoute><PRTrainingV2Lab/></PrivateRoute>}/><Route path="/admin/tareas" element={<AdminRoute><PRTrainingV2Lab/></AdminRoute>}/><Route path="/admin/reconocimientos" element={<AdminRoute><Suspense fallback={<RouteSkeleton/>}><TeacherAwards/></Suspense></AdminRoute>}/><Route path="/admin/observaciones" element={<AdminRoute><Suspense fallback={<RouteSkeleton/>}><TeacherObservations/></Suspense></AdminRoute>}/><Route path="/admin/pr-training-control" element={<Navigate to="/admin/tareas" replace/>}/><Route path="/app/insignias" element={<PrivateRoute><Insignias/></PrivateRoute>}/><Route path="/app/cartas" element={<PrivateRoute><Suspense fallback={<RouteSkeleton/>}><Cartas/></Suspense></PrivateRoute>}/><Route path="/admin/smart-pass" element={<FullAdminRoute><DesktopStandalone><Suspense fallback={<RouteSkeleton/>}><SmartPassManager/></Suspense></DesktopStandalone></FullAdminRoute>}/><Route path="/pass/:token" element={<Suspense fallback={<RouteSkeleton/>}><SmartPassView/></Suspense>}/><Route path="/admin/pr-go-control" element={<FullAdminRoute><Suspense fallback={<RouteSkeleton/>}><AdminPRGoControl/></Suspense></FullAdminRoute>}/><Route path="/admin/collectibles" element={<FullAdminRoute><Suspense fallback={<RouteSkeleton/>}><AdminCollectibles/></Suspense></FullAdminRoute>}/><Route path="/admin/accesorios" element={<FullAdminRoute><Suspense fallback={<RouteSkeleton/>}><AdminAccessories/></Suspense></FullAdminRoute>}/><Route path="/admin/secret-santa" element={<FullAdminRoute><Suspense fallback={<RouteSkeleton/>}><AdminSecretSanta/></Suspense></FullAdminRoute>}/><Route path="/app/musica" element={<PrivateRoute><MusicPage/></PrivateRoute>}/><Route path="/app/strava/callback" element={<PrivateRoute><StravaCallback/></PrivateRoute>}/><Route path="/app/prcard" element={<PrivateRoute><PRCardPage/></PrivateRoute>}/><Route path="/app/tracking" element={<PrivateRoute><Tracking/></PrivateRoute>}/><Route path="/app/rollermap" element={<PrivateRoute><RollerMap/></PrivateRoute>}/><Route path="/app/rollermap/lugar/:slug" element={<PrivateRoute><RollerMap/></PrivateRoute>}/><Route path="/rollermap" element={<RollerMap publicView/>}/><Route path="/rollermap/admin" element={<Navigate to="/admin/rollermap" replace/>}/><Route path="/rollermap/lugar/:slug" element={<RollerMap publicView/>}/><Route path="/admin/rollermap" element={<FullAdminRoute><RollerMap admin/></FullAdminRoute>}/><Route path="/app/voice" element={<PrivateRoute><PRVoice/></PrivateRoute>}/><Route path="/admin/voice" element={<FullAdminRoute><AdminPRVoice/></FullAdminRoute>}/><Route path="/app/rolli" element={<PrivateRoute><PRMascot/></PrivateRoute>}/><Route path="/app/rollie" element={<PrivateRoute><PRMascot/></PrivateRoute>}/><Route path="/app/mi-pr" element={<PrivateRoute><MyPR/></PrivateRoute>}/><Route path="/app/qr-id" element={<PrivateRoute><PRCheckID/></PrivateRoute>}/><Route path="/admin/pr-check" element={<PrivateRoute><PRCheckAdmin/></PrivateRoute>}/><Route path="/admin/grupos-horarios" element={<FullAdminRoute><AdminClassGroups/></FullAdminRoute>}/><Route path="/app/moments" element={<PrivateRoute><PRMoments/></PrivateRoute>}/><Route path="/app/actividad" element={<PrivateRoute><ActivityWithPinnedPodium/></PrivateRoute>}/><Route path="/app/servicios" element={<PrivateRoute><ServicesPage/></PrivateRoute>}/><Route path="/app/contenido" element={<PrivateRoute><ContentPage/></PrivateRoute>}/><Route path="/app/tienda" element={<PrivateRoute><StorePage/></PrivateRoute>}/><Route path="/app/comunidad" element={<PrivateRoute><CommunityPage/></PrivateRoute>}/><Route path="/app/comunidad/perfil/:id" element={<PrivateRoute><FriendProfile/></PrivateRoute>}/><Route path="/app/mensajes" element={<PrivateRoute><MessagesPage/></PrivateRoute>}/><Route path="/admin" element={<AdminRoute><PRControlHub/></AdminRoute>}/><Route path="/admin/actividad-usuarios" element={<FullAdminRoute><AdminActividadUsuarios/></FullAdminRoute>}/><Route path="/admin/alumnos" element={<FullAdminRoute><AdminAlumnos/></FullAdminRoute>}/><Route path="/admin/alumnos/:id" element={<FullAdminRoute><AdminAlumnoFicha/></FullAdminRoute>}/><Route path="/admin/rollerfeed" element={<AdminRoute><AdminRollerFeed/></AdminRoute>}/><Route path="/admin/prcard" element={<FullAdminRoute><AdminPRCard/></FullAdminRoute>}/><Route path="/admin/legacy" element={<FullAdminRoute><Admin/></FullAdminRoute>}/><Route path="/admin/equipamiento" element={<FullAdminRoute><AdminEquipmentLibrary/></FullAdminRoute>}/><Route path="/admin/inscripciones-2026" element={<FullAdminRoute><AdminInscripciones2026/></FullAdminRoute>}/><Route path="/admin/personalizadas" element={<FullAdminRoute><DesktopStandalone><AdminPersonalizadasBulk/></DesktopStandalone></FullAdminRoute>}/><Route path="/admin/kids-solicitudes" element={<FullAdminRoute><AdminKidsSolicitudes/></FullAdminRoute>}/><Route path="/admin/nuevos-accesos" element={<FullAdminRoute><AdminAccessRequests/></FullAdminRoute>}/><Route path="/admin/tesoreria" element={<TreasuryRoute><DesktopStandalone><PRTesoreria/></DesktopStandalone></TreasuryRoute>}/><Route path="/tesoreria" element={<TreasuryRoute><DesktopStandalone><PRTesoreria/></DesktopStandalone></TreasuryRoute>}/><Route path="/admin/emails" element={<FullAdminRoute><PRSummerEmails/></FullAdminRoute>}/><Route path="/admin/emails/rollerween" element={<FullAdminRoute><PREmailsAdmin/></FullAdminRoute>}/><Route path="/admin/performance" element={<FullAdminRoute><PRPerformance/></FullAdminRoute>}/><Route path="/admin/tracking" element={<FullAdminRoute><AdminTracking/></FullAdminRoute>}/><Route path="/admin/kids-sellos" element={<FullAdminRoute><AdminPRKidsSellos/></FullAdminRoute>}/><Route path="/app" element={<AppEntryRedirect/>}/><Route path="/pr-awards" element={<PRAwards/>}/><Route path="/admin/pr-awards" element={<FullAdminRoute><AdminPRAwards/></FullAdminRoute>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></TransitionRouteGate></>}
const CHRISTMAS_INTRO_MS = 2300
const OWNER_INTRO_MS = 1450

function EntryRoutes() {
  const { pathname,search,hash } = useLocation()
  const { loading } = useAuth()
  const { status, retry, publicReleased } = useEdition2027()
  const [cachedOwner] = useState(() => {try{return isCachedOwnerCandidate(window.localStorage)}catch{return false}})
  const params = new URLSearchParams(search)
  const classic = params.get('vista')==='clasica'
  const editionRoute = isEdition2027Route(pathname)
  const active = editionRoute && !classic && status==='allowed'
  const isEntry = pathname === '/' || pathname === '/login' || pathname === '/app' || pathname === '/app/perfil' || pathname === '/app/actividad'
  const [holdIntro, setHoldIntro] = useState(() => isEntry)
  // One branded intro per document, never per route or session refresh.
  const [ownerIntroDone,setOwnerIntroDone]=useState(false)
  const ownerEntry=(editionRoute||isEntry)&&!classic&&status==='allowed'
  const ownerIntro=ownerEntry&&!loading&&!ownerIntroDone&&!(publicReleased&&isEntry)
  // After the visual release the splash is public brand art, not authorization.
  // Completing this entry splash also consumes the once-per-document intro.
  useEffect(()=>{if(publicReleased&&isEntry&&!ownerIntroDone)setOwnerIntroDone(true)},[publicReleased,isEntry,ownerIntroDone])
  useEffect(()=>{
    if(!ownerIntro)return
    setHoldIntro(false)
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timeout=window.setTimeout(()=>setOwnerIntroDone(true),reduced?250:OWNER_INTRO_MS)
    return()=>window.clearTimeout(timeout)
  },[ownerIntro])
  useEffect(() => {
    if (!holdIntro) return
    if (!isEntry) { setHoldIntro(false); return }
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setHoldIntro(false), publicReleased?(reduced?250:OWNER_INTRO_MS):CHRISTMAS_INTRO_MS)
    return () => window.clearTimeout(timer)
  }, [holdIntro, isEntry, publicReleased])
  useLayoutEffect(() => {
    const root=document.documentElement
    root.classList.toggle('pr-edition-2027',active)
    if(active) root.dataset.prEditionScope = pathname==='/pr-awards'?'awards':pathname==='/app/pr-go'?'game':'platform'
    else delete root.dataset.prEditionScope
    return ()=>{root.classList.remove('pr-edition-2027');delete root.dataset.prEditionScope}
  },[active,pathname])
  const gate=editionGate({editionRoute,classic,loading,cachedOwner,status})
  // Includes signed-out `/` and `/login`; no protected account data is rendered.
  if(publicReleased&&isEntry&&(loading||holdIntro))return <Edition2027Loading verified/>
  if(gate==='checking') return <Edition2027Loading/>
  if(gate==='unavailable'){
    params.set('vista','clasica')
    return <Edition2027Loading unavailable onRetry={retry} classicHref={pathname+'?'+params+hash}/>
  }
  // The signed-in director never falls through to the holiday loader, even
  // when opening the public start URL from the installed web app.
  if(!classic&&isEntry&&((loading&&cachedOwner)||status==='checking'))return <Edition2027Loading/>
  if(ownerIntro)return <Edition2027Loading verified/>
  return !ownerEntry && isEntry && (loading || holdIntro) ? <LoadingScreen /> : <AppRoutes />
}

export default function App() {
  useEffect(() => {
    const active = isRollerweenActive()
    document.documentElement.classList.toggle('pr-rollerween', active)
    return () => document.documentElement.classList.remove('pr-rollerween')
  }, [])
  return <AuthProvider><PrGoLaunchOwnerProvider><PRUsageTracker /><EntryRoutes /></PrGoLaunchOwnerProvider></AuthProvider>
}

