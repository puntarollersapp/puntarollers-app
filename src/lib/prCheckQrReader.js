export function attendanceQrToken(input) {
 const token=String(input||'').trim().replace(/^PRCHECK:/i,'')
 return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)?token:null
}

export function createAttendanceQrReader({detector,decode,createCanvas}) {
 const canvas=createCanvas()
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 return async function read(source,still=false) {
  if(!still&&detector){
   try {
    const codes=await detector.detect(source)
    for(const code of codes){const token=attendanceQrToken(code.rawValue);if(token)return token}
   } catch { /* The local decoder can still read this frame. */ }
  }
  if(!ctx)return null
  const width=source.videoWidth||source.naturalWidth||source.width
  const height=source.videoHeight||source.naturalHeight||source.height
  if(!width||!height)return null
  const scale=Math.min(1,(still?1600:960)/Math.max(width,height))
  canvas.width=Math.max(1,Math.round(width*scale))
  canvas.height=Math.max(1,Math.round(height*scale))
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  const frame=ctx.getImageData(0,0,canvas.width,canvas.height)
  return attendanceQrToken(decode(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'})?.data)
 }
}
