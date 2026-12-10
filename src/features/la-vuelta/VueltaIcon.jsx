const paths={
  bolt:'M13 2 4 14h7l-1 8 10-12h-7z',
  flag:'M5 22V3m0 0c5-3 9 3 15 0v12c-6 3-10-3-15 0',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M4 10h16v11H4zM12 14v3',
  unlock:'M7 10V7a5 5 0 0 1 9-3M4 10h16v11H4zM12 14v3',
  sparkle:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
  clock:'M12 2a10 10 0 1 0 .01 0M12 7v6l4 2',
  orbit:'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M3 17C-2 14 18 1 21 7S5 23 3 17z',
  scan:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m0-4h18',
  shuffle:'M3 6h3l11 12h4m-4-4 4 4-4 4M3 18h3l4-4m4-4 3-4h4m-4-4 4 4-4 4',
}
export default function VueltaIcon({name,size=24,strokeWidth=1.8}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
