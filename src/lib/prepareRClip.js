export const RCLIP_STORED_MAX = 25 * 1024 * 1024
export const RCLIP_SOURCE_MAX = 200 * 1024 * 1024

export class RClipPreparationError extends Error {}

const formats = ['video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
const fallback = 'Este navegador no pudo optimizar el video. Probá en Chrome actualizado o exportalo en MP4 a 720p y volvé a elegirlo.'
export const needsRClipPreparation = file => file.size > RCLIP_STORED_MAX || !['video/mp4', 'video/webm'].includes(file.type)

export async function prepareRClip(file, { onProgress = () => {} } = {}) {
  if (!needsRClipPreparation(file)) return file
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new RClipPreparationError(fallback)

  let player, canvas, audio, original, stream, recorder, frame, timeout, settle, hidden
  try {
    audio = new Audio()
    player = document.createElement('video')
    player.playsInline = true
    player.preload = 'auto'
    player.disablePictureInPicture = true
    player.setAttribute('aria-hidden', 'true')
    player.style.cssText = 'position:fixed;pointer-events:none;opacity:0;width:1px;height:1px;bottom:0;left:0'
    document.body.append(player)
    original = URL.createObjectURL(file)

    const source = audio.createMediaElementSource(player)
    const destination = audio.createMediaStreamDestination()
    source.connect(destination) // retain original audio without playing it through the speakers

    const result = new Promise((resolve, reject) => {
      settle = reject
      const fail = reason => reject(new RClipPreparationError(reason))
      hidden = () => { if (document.hidden) fail('La preparación se pausó porque saliste de la pestaña. Volvé a intentar con RClips abierto.') }
      document.addEventListener('visibilitychange', hidden)
      player.addEventListener('error', () => fail(fallback), { once: true })
      timeout = setTimeout(() => fail(fallback), 14000)
      player.addEventListener('loadeddata', () => {
        try {
          const duration = player.duration
          if (!(Number.isFinite(duration) && duration > 0 && player.videoWidth > 0 && player.videoHeight > 0)) return fail('El archivo no tiene un video reproducible.')
          if (duration > 180) return fail('Para optimizar un video pesado desde el celular, elegí un clip de hasta 3 minutos.')
          clearTimeout(timeout)
          timeout = setTimeout(() => fail('La preparación tardó demasiado. Volvé a intentar sin salir de RClips.'), duration * 1000 + 30000)
          const rate = Math.min(2800000, Math.floor((RCLIP_STORED_MAX * 8 * .78) / duration) - 96000)
          const largestSide = rate < 1100000 ? 960 : 1280
          const ratio = Math.min(1, largestSide / Math.max(player.videoWidth, player.videoHeight))
          canvas = document.createElement('canvas')
          canvas.width = Math.max(2, Math.floor(player.videoWidth * ratio / 2) * 2)
          canvas.height = Math.max(2, Math.floor(player.videoHeight * ratio / 2) * 2)
          const surface = canvas.getContext('2d', { alpha: false })
          if (!surface) return fail(fallback)
          surface.drawImage(player, 0, 0, canvas.width, canvas.height)
          stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...destination.stream.getAudioTracks()])
          let chunks = [], bytes = 0
          for (const mimeType of formats) {
            if (!MediaRecorder.isTypeSupported(mimeType)) continue
            try {
              const candidate = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: rate, audioBitsPerSecond: 96000 })
              candidate.start(700)
              recorder = candidate
              break
            } catch { /* try the next encoder on this device */ }
          }
          if (!recorder) return fail(fallback)
          recorder.ondataavailable = ({ data }) => {
            if (!data?.size) return
            bytes += data.size
            if (bytes > RCLIP_STORED_MAX) return fail('El video todavía supera los 25 MB después de optimizarlo. Probá con una versión más corta o exportada a 720p.')
            chunks.push(data)
          }
          recorder.onerror = () => fail(fallback)
          recorder.onstop = () => {
            if (bytes < 1 || bytes > RCLIP_STORED_MAX) return fail(fallback)
            const mime = recorder.mimeType.split(';')[0].trim().toLowerCase()
            const extension = mime === 'video/mp4' ? '.mp4' : '.webm'
            onProgress(100)
            resolve(new File(chunks, file.name.replace(/\.[^.]+$/, '')+extension, { type: mime }))
            chunks = []
          }

          let lastTime = -1
          const draw = () => {
            if (player.ended) return
            if (player.readyState >= 2 && player.currentTime !== lastTime) {
              lastTime = player.currentTime
              surface.drawImage(player, 0, 0, canvas.width, canvas.height)
              onProgress(Math.min(99, Math.floor(100 * lastTime / duration)))
            }
            frame = requestAnimationFrame(draw)
          }
          frame = requestAnimationFrame(draw)
          player.addEventListener('ended', () => {
            cancelAnimationFrame(frame)
            if (recorder.state !== 'inactive') recorder.stop()
          }, { once: true })
        } catch { fail(fallback) }
      }, { once: true })
    })

    player.src = original
    // Start these calls directly from the tap on Publicar, before awaiting anything.
    void audio.resume().catch(() => settle(new RClipPreparationError(fallback)))
    void player.play().catch(() => settle(new RClipPreparationError(fallback)))
    return await result
  } finally {
    clearTimeout(timeout)
    cancelAnimationFrame(frame)
    if (hidden) document.removeEventListener('visibilitychange', hidden)
    if (recorder?.state && recorder.state !== 'inactive') {
      recorder.ondataavailable = recorder.onstop = null
      recorder.stop()
    }
    stream?.getTracks().forEach(track => track.stop())
    player?.pause()
    player?.removeAttribute('src')
    player?.remove()
    if (original) URL.revokeObjectURL(original)
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {})
  }
}
