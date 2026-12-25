import { PR_GO_LAUNCH_PATH } from './prGoLaunchAccess.js'

// Keep the navigation order in one place, including the two independent halves.
export const EDITION_TABS = [
  '/app/perfil', PR_GO_LAUNCH_PATH, '/app/ecosistema', '/app/actividad',
  '/app/tareas', '/app/mi-pr', '/app/comunidad', '/ranking-semanal'
]
export function editionTab(pathname) {
  const path = String(pathname || '').split(/[?#]/)[0]
  return EDITION_TABS.findIndex(tab => tab.split('?')[0] === path)
}
export function gestureIntent(dx, dy, threshold = 12) {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return 'pending'
  return Math.abs(dx) >= 1.35 * Math.abs(dy) ? 'horizontal' : 'vertical'
}
export function adjacentTab(index, direction) {
  const next = index + Math.sign(direction)
  return index >= 0 && next >= 0 && next < EDITION_TABS.length ? next : -1
}
export function tabProgress(index, dx, width) {
  const next = adjacentTab(index, -dx)
  return { next, progress: next === -1 ? 0 : Math.min(1,Math.abs(dx) / Math.max(100,width)) }
}
export function swipeDestination(index, dx, dy, width) {
  if (gestureIntent(dx,dy) !== 'horizontal' || Math.abs(dx) < Math.max(60,width*.17)) return null
  const next = adjacentTab(index,-dx)
  return next === -1 ? null : EDITION_TABS[next]
}

const interactive='a,button,input,textarea,select,option,label,iframe,video,audio,canvas,[contenteditable],[role="button"],[role="slider"],[role="dialog"],[data-pr-no-swipe],.mapboxgl-map,.pr-summer27-benefits,.pr27-bottom-nav'
export function canSwipeFrom(target, main) {
  if (!target?.closest || !main?.contains(target) || target.closest(interactive)) return false
  // Native horizontal scrollers, drag areas and nested controls retain their gestures.
  for(let n=target;n && n!==main;n=n.parentElement) {
    const style=getComputedStyle(n)
    if (/(auto|scroll)/.test(style.overflowX) && n.scrollWidth>n.clientWidth+2) return false
  }
  return !document.querySelector('[aria-modal="true"],.pr27-drawer-open,.pr27-quick-open')
}
