// Lectura en voz alta con la voz del navegador.
export function sayable(t) {
  return String(t || '')
    .replace(/km\/h/g, 'kilómetros por hora')
    .replace(/(\d+),(\d+)/g, '$1 coma $2')
    .replace(/×\s*(\d+)/g, '$1 veces')
    .replace(/(\d+)\s*×\s*/g, '$1 series de ')
    .replace(/\bmin\b/g, 'minutos')
    .replace(/(\d+)\s*s\b/g, '$1 segundos')
    .replace(/\brpm\b/g, 'vueltas por minuto')
    .replace(/(\d+)\s*kg\b/g, '$1 kilos')
    .replace(/–/g, ' a ')
    .replace(/·/g, ', ')
    .replace(/\//g, ', ')
}
let voice = null
function pick() {
  const vs = window.speechSynthesis?.getVoices() || []
  voice = vs.find((v) => v.lang === 'es-AR') || vs.find((v) => v.lang === 'es-US') || vs.find((v) => v.lang?.startsWith('es')) || null
}
if (typeof window !== 'undefined' && window.speechSynthesis) { pick(); window.speechSynthesis.onvoiceschanged = pick }
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export function speak(text) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(sayable(text))
  if (voice) u.voice = voice
  u.lang = voice?.lang || 'es-AR'
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}
export function stopSpeak() { if (canSpeak()) window.speechSynthesis.cancel() }
