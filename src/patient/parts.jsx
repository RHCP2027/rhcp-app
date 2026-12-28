import { useState } from 'preact/hooks'
import { imgUrl, videoUrl } from '../lib/api.js'
import { itemDose, warmText, fmtBorg, aerobicStepText } from '../lib/engine.js'
import { MODALITIES, BALANCE_LEVELS } from '../lib/defaults.js'
import { SpeakBtn } from '../ui/ui.jsx'
import { capSentences } from '../lib/text.js'

export function Zoom({ src, onClose }) {
  return (
    <div class="zoom" onClick={onClose}>
      <img src={src} alt="" />
      <button type="button" aria-label="Cerrar" onClick={onClose}>✕</button>
    </div>
  )
}

export function exInfo(item, exById) {
  const ex = item.exId ? exById[item.exId] : null
  const name = ex?.name || item.name || 'Ejercicio'
  const img = ex?.images?.[item.img || 0] || ex?.images?.[0] || ''
  const how = item.how || ex?.how || ''
  const care = ex?.care || ''
  const video = ex?.video || ''
  return { ex, name, img, how, care, video }
}

function videoEmbed(url) {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)
  if (m) return <iframe class="video" src={`https://www.youtube-nocookie.com/embed/${m[1]}`} title="Video" allowFullScreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:10px" />
  return <video src={videoUrl(url)} controls autoPlay loop muted playsInline style="width:100%;max-height:440px;border-radius:10px;display:block;background:#f4f4f4" />
}

// Cada renglón de "Cómo se hace" es un paso; con un solo renglón queda como texto corrido.
export function How({ text }) {
  const steps = (text || '').split('\n').map((t) => t.trim()).filter(Boolean)
  if (steps.length < 2) return <p class="small">{text}</p>
  return <ol class="steps">{steps.map((t) => <li>{t}</li>)}</ol>
}

// Contenido de "Cómo se hace": lo usan la vista del paciente y la vista previa de Biblioteca.
export function HowBody({ how, care, video, pause = '' }) {
  return (
    <>
      {video && videoEmbed(video)}
      <How text={how} />
      {care && <p class="care-line">{care}</p>}
      {pause && <p class="small muted">{pause}</p>}
    </>
  )
}

export function ExerciseRow({ item, exById, vmax, open = false, print = false, days = '' }) {
  const [z, setZ] = useState(false)
  const { name, img, how, care, video } = exInfo(item, exById)
  const dose = itemDose(item, vmax)
  const extra = []
  if (item.type === 'equilibrio') { if (item.near) extra.push('Hacelo cerca de un apoyo.') }
  if (item.note) extra.push(capSentences(item.note))
  const pause = (item.type === 'fuerza' || item.type === 'funcional') ? 'Pausa entre series: 1 a 2 min.' : ''
  const speech = `${name}. ${dose}. ${how} ${care} ${extra.join(' ')}`
  return (
    <div class="ex">
      {img ? <img class="ex-img" src={imgUrl(img)} alt={name} loading="lazy" onClick={() => !print && setZ(true)} /> : <div class="ex-img" />}
      <div>
        <div class="ex-name">{name}</div>
        <div class="ex-dose">{dose}</div>
        {days && <div class="small muted">{days}</div>}
        {extra.map((t) => <div class="small bold">{t}</div>)}
        {print ? (
          <div class="small"><How text={how} /> <span class="care-line">{care}</span> {pause}</div>
        ) : null}
      </div>
      {!print && (
          <div class="ex-more">
            <details open={open}>
              <summary>Cómo se hace</summary>
              <HowBody how={how} care={care} video={video} pause={pause} />
            </details>
            <SpeakBtn text={speech} />
          </div>
      )}
      {z && <Zoom src={imgUrl(img)} onClose={() => setZ(false)} />}
    </div>
  )
}

const ICON = { cinta: '🏃', bici: '🚴', caminata: '🚶' }

export function aerobicSpeech(item, range, vmax) {
  const step = item.ladder?.[item.step]
  return `${MODALITIES[item.modality]}. Entrada en calor: ${warmText(item, vmax)}. Parte principal: ${aerobicStepText(step, item.modality, vmax)}. Borg ${fmtBorg(range)}. Vuelta a la calma: suave, 3 minutos.`
}

export function AerobicBlock({ item, range, vmax, print = false }) {
  const step = item.ladder?.[item.step]
  return (
    <div class="aero">
      <div class="row"><span style="font-size:1.8rem">{ICON[item.modality] || '🏃'}</span><b>{MODALITIES[item.modality]}</b> <span class="borg-chip">Borg {fmtBorg(range)}</span></div>
      <div class="small muted mt">Entrada en calor: {warmText(item, vmax)}</div>
      <div class="aero-dose">{aerobicStepText(step, item.modality, vmax)}</div>
      <div class="small muted">Vuelta a la calma: suave · 3 min</div>
      {!print && <div class="mt"><SpeakBtn text={aerobicSpeech(item, range, vmax)} /></div>}
    </div>
  )
}

export function balanceLevel(item) { return BALANCE_LEVELS[item.level || 0] }
