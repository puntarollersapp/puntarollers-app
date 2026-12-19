// The caller initializes this audio context from the camera/photo button's
// trusted user gesture. Audio is optional; a confirmed receipt is not.
export function prepareAttendanceAudio(current, AudioContextClass) {
  try {
    const context = current || (AudioContextClass ? new AudioContextClass() : null)
    if (context?.state === 'suspended') void context.resume().catch(()=>{})
    return context
  } catch { return current || null }
}

export function attendanceFeedback(data) {
  if (!data?.attendance_id) return null
  return {
    kind: data.already_registered ? 'duplicate' : 'success',
    title: data.already_registered ? 'Asistencia ya registrada' : 'Asistencia registrada',
    name: data.student_name || 'Alumno PR',
    note: data.already_registered ? 'No se duplicó la asistencia.' : '¡Listo!',
  }
}

export function playAttendanceSound(context, kind) {
  if (kind !== 'success' && kind !== 'duplicate') return
  try {
    if (!context || context.state !== 'running') return
    const t=context.currentTime
    const notes=kind === 'duplicate' ? [660] : [740,1046]
    notes.forEach((frequency,index)=>{
      const start=t+index*0.10
      const osc=context.createOscillator(),gain=context.createGain()
      osc.type='sine';osc.frequency.setValueAtTime(frequency,start)
      gain.gain.setValueAtTime(0.001,start)
      gain.gain.exponentialRampToValueAtTime(0.12,start+0.015)
      gain.gain.exponentialRampToValueAtTime(0.001,start+0.12)
      osc.connect(gain);gain.connect(context.destination)
      osc.start(start);osc.stop(start+0.13)
      osc.onended=()=>{osc.disconnect();gain.disconnect()}
    })
  } catch { /* Sound restrictions cannot interrupt check-in. */ }
}
