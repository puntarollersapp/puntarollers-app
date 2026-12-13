export const RCLIP_STORED_MAX = 25 * 1024 * 1024
export const RCLIP_SOURCE_MAX = 200 * 1024 * 1024

export class RClipPreparationError extends Error {}
class RClipOutputTooLarge extends Error {}

const profiles = [
  { side: 960, fps: 24, maxRate: 1250000, targetMiB: 12 },
  { side: 640, fps: 20, maxRate: 660000, targetMiB: 7 },
  { side: 480, fps: 15, maxRate: 350000, targetMiB: 4 },
]
const portable = ['video/webm;codecs=vp8,opus', 'video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/webm','video/mp4']
const fallback = 'Este navegador no pudo optimizar el video. Probá en Chrome actualizado o exportá una copia MP4 a 480p con calidad estándar.'
const interrupted = 'La preparación se interrumpió porque saliste de la pestaña. Volvé a intentar con RClips abierto.'
export const needsRClipPreparation = file => file.size > RCLIP_STORED_MAX || !['video/mp4', 'video/webm'].includes(file.type)

function holdFirstFrame(player, audio, url) {
  return new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timeout)
      player.removeEventListener('loadeddata', loaded)
      player.removeEventListener('error', failed)
      error ? reject(error) : resolve()
    }
    const failed = () => finish(new RClipPreparationError(fallback))
    const loaded = () => { player.pause(); finish() }
    const timeout = setTimeout(failed, 14000)
    player.addEventListener('loadeddata', loaded, { once: true })
    player.addEventListener('error', failed, { once: true })
    player.src = url
    // Unlock the same player and audio context in the original Publish gesture.
    void audio.resume().catch(failed)
    void player.play().catch(error => { if (error?.name !== 'AbortError') failed() })
  })
}

function seekFirstFrame(player) {
  player.pause()
  if (player.currentTime < .001) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const reset = error => {
      clearTimeout(timer)
      player.removeEventListener('seeked', done)
      player.removeEventListener('error', failed)
      error ? reject(error) : resolve()
    }
    const done = () => reset()
    const failed = () => reset(new RClipPreparationError(fallback))
    const timer = setTimeout(failed, 5000)
    player.addEventListener('seeked', done, { once: true })
    player.addEventListener('error', failed, { once: true })
    player.currentTime = 0
  })
}

async function encode(player, destination, file, preset, onProgress) {
  await seekFirstFrame(player)
  const canvas = document.createElement('canvas')
  const ratio = Math.min(1, preset.side / Math.max(player.videoWidth, player.videoHeight))
  canvas.width = Math.max(2, Math.floor(player.videoWidth * ratio / 2) * 2)
  canvas.height = Math.max(2, Math.floor(player.videoHeight * ratio / 2) * 2)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new RClipPreparationError(fallback)
  ctx.drawImage(player, 0, 0, canvas.width, canvas.height)
  const videoTrack = canvas.captureStream(preset.fps).getVideoTracks()[0]
  if (!videoTrack) throw new RClipPreparationError(fallback)
  const stream = new MediaStream([videoTrack, ...destination.stream.getAudioTracks()])
  const duration = player.duration
  const audioRate = 80000
  const videoRate = Math.max(140000, Math.min(preset.maxRate, Math.floor(preset.targetMiB * 1024 * 1024 * 8 / duration) - audioRate))
  let recorder, frame, timer, hidden, ended, failed
  try {
    return await new Promise((resolve, reject) => {
      const fail = error => reject(error instanceof RClipOutputTooLarge || error instanceof RClipPreparationError ? error : new RClipPreparationError(fallback))
      hidden = () => { if (document.hidden) fail(new RClipPreparationError(interrupted)) }
      failed = () => fail(new RClipPreparationError(fallback))
      if (document.hidden) return hidden()
      document.addEventListener('visibilitychange', hidden)
      player.addEventListener('error', failed, { once: true })
      timer = setTimeout(() => fail(new RClipPreparationError('La preparación tardó demasiado. Volvé a intentar sin salir de RClips.')), duration * 1000 + 30000)
      for (const mimeType of portable) {
        if (!MediaRecorder.isTypeSupported(mimeType)) continue
        try {
          const candidate = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: videoRate, audioBitsPerSecond: audioRate })
          candidate.start(500)
          recorder = candidate
          break
        } catch { /* next format */ }
      }
      if (!recorder) return failed()
      const chunks = []
      let bytes = 0, lastDraw = -1, observedProgress = 0
      recorder.ondataavailable = ({ data }) => {
        if (!data?.size) return
        bytes += data.size
        // Some Android encoders may ignore the requested rate. Re-encode from
        // the original at a smaller resolution; never truncate or upload partial data.
        const time = player.currentTime
        const projected = time > 0 ? bytes / time * duration : 0
        if (bytes > RCLIP_STORED_MAX || (time > 10 && time < duration - 2 && projected > RCLIP_STORED_MAX * 1.22)) return fail(new RClipOutputTooLarge())
        chunks.push(data)
      }
      recorder.onerror = failed
      recorder.onstop = () => {
        if (bytes > RCLIP_STORED_MAX) return fail(new RClipOutputTooLarge())
        if (!bytes) return failed()
        const mime = recorder.mimeType.split(';')[0].trim().toLowerCase()
        if (mime !== 'video/mp4' && mime !== 'video/webm') return failed()
        onProgress(100)
        resolve(new File(chunks, file.name.replace(/\.[^.]+$/, '')+(mime==='video/mp4'?'.mp4':'.webm'), { type: mime }))
      }
      const draw = () => {
        if (player.ended) return
        const time = player.currentTime
        if (player.readyState >= 2 && (lastDraw < 0 || time - lastDraw >= 1 / preset.fps - .004)) {
          lastDraw = time
          // Play and record run concurrently; draw no more than this profile's target FPS.
          ctx.drawImage(player, 0, 0, canvas.width, canvas.height)
          const progress = Math.min(99, Math.floor(time / duration * 100))
          if (progress !== observedProgress) { observedProgress = progress; onProgress(progress) }
        }
        frame = requestAnimationFrame(draw)
      }
      ended = () => { cancelAnimationFrame(frame); if (recorder.state !== 'inactive') recorder.stop() }
      player.addEventListener('ended', ended, { once: true })
      frame = requestAnimationFrame(draw)
      void player.play().catch(failed)
    })
  } finally {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    if (hidden) document.removeEventListener('visibilitychange', hidden)
    if (ended) player.removeEventListener('ended', ended)
    if (failed) player.removeEventListener('error', failed)
    player.pause()
    if (recorder?.state && recorder.state !== 'inactive') {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null
      recorder.stop()
    }
    videoTrack.stop()
  }
}

export async function prepareRClip(file, { onProgress = () => {}, onAttempt = () => {} } = {}) {
  if (!needsRClipPreparation(file)) return file
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new RClipPreparationError(fallback)
  let player, audio, url, destination
  try {
    audio = new Audio()
    player = document.createElement('video')
    player.playsInline = true
    player.preload = 'auto'
    player.setAttribute('aria-hidden', 'true')
    player.style.cssText = 'position:fixed;pointer-events:none;opacity:0;width:1px;height:1px;bottom:0;left:0'
    document.body.append(player)
    url = URL.createObjectURL(file)
    destination = audio.createMediaStreamDestination()
    audio.createMediaElementSource(player).connect(destination)
    await holdFirstFrame(player,audio,url)
    const duration = player.duration
    if (!(Number.isFinite(duration) && duration > 0 && player.videoWidth > 0 && player.videoHeight > 0)) throw new RClipPreparationError('El archivo no tiene un video reproducible.')
    if (duration > 180) throw new RClipPreparationError('Para optimizar un video pesado, elegí un clip de hasta 3 minutos.')
    for (let i=0;i<profiles.length;i++) {
      onAttempt(i+1,profiles.length)
      onProgress(0)
      try {
        return await encode(player,destination,file,profiles[i],onProgress)
      } catch(error) {
        if (!(error instanceof RClipOutputTooLarge)) throw error
      }
    }
    throw new RClipPreparationError('El navegador no logró bajar este video de 25 MB. Probá con una copia a 480p y calidad estándar. No se subió nada.')
  } finally {
    destination?.stream.getTracks().forEach(track=>track.stop())
    player?.pause()
    player?.removeAttribute('src')
    player?.remove()
    if (url) URL.revokeObjectURL(url)
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {})
  }
}
