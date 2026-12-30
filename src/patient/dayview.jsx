// Vista por día y por pestaña (aeróbico, fuerza, elongación…) del paciente.
import { useState } from 'preact/hooks'
import { imgUrl } from '../lib/api.js'
import { DAY_NAMES, MODALITIES, BLOCK_PAUSE } from '../lib/defaults.js'
import { planGroups, itemDays, groupFreq, weekCount, fmtBorg, num, fmtT, aerobicPhases, aerobicStepText, sessionMinutes, strengthDose, warmText, todayISO } from '../lib/engine.js'
import { SpeakBtn, Sheet } from '../ui/ui.jsx'
import { exInfo, HowBody, Zoom, aerobicSpeech } from './parts.jsx'
import { capSentences } from '../lib/text.js'

const svg = (d, extra) => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={d} />{extra}</svg>
const BIKE = svg('M15.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5zm5.8-10l2.4-2.4.8.8c1.3 1.3 3 2.1 5.1 2.1V9c-1.5 0-2.7-.6-3.6-1.5l-1.9-1.9c-.5-.4-1-.6-1.6-.6s-1.1.2-1.4.6L7.8 8.4c-.4.4-.6.9-.6 1.4 0 .6.2 1.1.6 1.4L11 14v5h2v-6.2l-2.2-2.3zM19 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5z')
const WALK = svg('M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7z')
const LIFT = svg('M20.57 14.86L22 13.43 20.57 12 17 15.57 8.43 7 12 3.43 10.57 2 9.14 3.43 7.71 2 5.57 4.14 4.14 2.71 2.71 4.14l1.43 1.43L2 7.71l1.43 1.43L2 10.57 3.43 12 7 8.43 15.57 17 12 20.57 13.43 22l1.43-1.43L16.29 22l2.14-2.14 1.43 1.43 1.43-1.43-1.43-1.43L22 16.29z')
const FLEX = svg('M21 16v-2c-2.24 0-4.16-.96-5.6-2.68l-1.34-1.6A1.98 1.98 0 0 0 12.53 9h-1.05c-.59 0-1.15.26-1.53.72l-1.34 1.6C7.16 13.04 5.24 14 3 14v2c2.77 0 5.19-1.17 7-3.25V15l-3.88 1.55c-.67.27-1.12.93-1.12 1.66C5 19.2 5.8 20 6.79 20H9v-.5a2.5 2.5 0 0 1 2.5-2.5h3c.28 0 .5.22.5.5s-.22.5-.5.5h-3c-.83 0-1.5.67-1.5 1.5v.5h7.21c.99 0 1.79-.8 1.79-1.79 0-.73-.45-1.39-1.12-1.66L14 15v-2.25c1.81 2.08 4.23 3.25 7 3.25z', <circle fill="currentColor" cx="12" cy="6" r="2" />)
const BAL = svg('M20.5 6c-2.61.7-5.67 1-8.5 1s-5.89-.3-8.5-1L3 8c1.86.5 4 .83 6 1v13h2v-6h2v6h2V9c2-.17 4.14-.5 6-1l-.5-2z', <circle fill="currentColor" cx="12" cy="4" r="2" />)
const AIR = svg('M14.5 17c0 1.65-1.35 3-3 3s-3-1.35-3-3h2c0 .55.45 1 1 1s1-.45 1-1-.45-1-1-1H2v-2h9.5c1.65 0 3 1.35 3 3zM19 6.5C19 4.57 17.43 3 15.5 3S12 4.57 12 6.5h2c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S16.33 8 15.5 8H2v2h13.5c1.93 0 3.5-1.57 3.5-3.5zm-.5 4.5H2v2h16.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5v2c1.93 0 3.5-1.57 3.5-3.5S20.43 11 18.5 11z')
const CHECK = svg('M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z')

export const PARTS = [
  { key: 'aerobico', label: 'Aeróbico', icon: BIKE },
  { key: 'fuerza', label: 'Fuerza', icon: LIFT },
  { key: 'equilibrio', label: 'Equilibrio', icon: BAL },
  { key: 'flexibilidad', label: 'Elongación', icon: FLEX },
  { key: 'respiratorio', label: 'Respiratorios', icon: AIR },
]
// Los ejercicios con bloque van en Fuerza, sean del tipo que sean.
export const partOf = (it) => (it.type === 'aerobico' ? 'aerobico' : it.blk || it.type === 'funcional' ? 'fuerza' : it.type)
export const partsOf = (items) => PARTS.map((p) => ({ ...p, items: (items || []).filter((it) => partOf(it) === p.key) })).filter((p) => p.items.length)
const iconOf = (p) => (p.key === 'aerobico' && p.items[0].modality !== 'bici' ? WALK : p.icon)

export const onDay = (casa, d) => casa.items.filter((it) => { const x = itemDays(casa, it); return !x.length || x.includes(d) })

// Siete días con hoy en el centro: ayer y mañana siempre quedan a la vista.
export function DayStrip({ casa, ti, off, setOff, logs }) {
  return (
    <div class="strip">
      {[-3, -2, -1, 0, 1, 2, 3].map((o) => {
        const d = new Date(); d.setDate(d.getDate() + o)
        const idx = (ti + o + 7) % 7
        const parts = partsOf(onDay(casa, idx))
        const done = (logs || []).some((l) => l.kind === 'sesion' && l.section === 'casa' && l.date === todayISO(d))
        const name = o === 0 ? 'Hoy' : DAY_NAMES[idx].slice(0, 3)
        return (
          <button type="button" class={`sday ${off === o ? 'on' : ''} ${o === 0 ? 'today' : ''}`} aria-pressed={off === o}
            aria-label={`${DAY_NAMES[idx]} ${d.getDate()}: ${parts.map((p) => p.label).join(', ') || 'descanso'}${done ? ', registrado' : ''}`} onClick={() => setOff(o)}>
            <span class="n">{name}</span><b>{d.getDate()}</b>
            <span class="i">{done ? <span class="ok">{CHECK}</span> : parts.length ? iconOf(parts[0]) : <i />}</span>
          </button>
        )
      })}
    </div>
  )
}

const partInfo = (p) => (p.key === 'aerobico' ? `${sessionMinutes(p.items[0].ladder?.[p.items[0].step])} min` : `${p.items.length} ejercicio${p.items.length > 1 ? 's' : ''}`)

export function WeekList({ casa, ti, onPick }) {
  return (
    <div class="week">
      {DAY_NAMES.map((name, i) => {
        const parts = partsOf(onDay(casa, i))
        const head = <span class="wk-d"><b>{name.slice(0, 3)}</b>{i === ti && <small>Hoy</small>}</span>
        if (!parts.length) return <div class={`wk rest ${i === ti ? 'today' : ''}`}>{head}<span class="wk-r">Descanso</span></div>
        return (
          <button type="button" class={`wk ${i === ti ? 'today' : ''}`} onClick={() => onPick(i)}>
            {head}
            <span class="wk-p">{parts.map((p) => <span class={`wk-c c-${p.key}`}><span class="part-i">{iconOf(p)}</span><span><b>{p.label}</b><small>{partInfo(p)}</small></span></span>)}</span>
            <span class="chev" aria-hidden="true">›</span>
          </button>
        )
      })}
    </div>
  )
}

export function PartTabs({ parts, cur, onPick }) {
  if (parts.length < 2) return null
  return (
    <div class="ptabs" role="tablist">
      {parts.map((p) => (
        <button type="button" role="tab" aria-selected={cur === p.key} class={`ptab c-${p.key} ${cur === p.key ? 'on' : ''}`} onClick={() => onPick(p.key)}>
          {iconOf(p)}<span>{p.label}</span>
        </button>
      ))}
    </div>
  )
}

export function PartView({ part, casa, exById, vmax, logs, sub = '', week = true }) {
  const all = casa.items.filter((it) => partOf(it) === part.key)
  const total = groupFreq(casa, all), done = weekCount(logs, 'casa', all)
  const info = partInfo(part)
  return (
    <section class={`part c-${part.key}`}>
      <header class="part-h">
        <span class="part-i">{iconOf(part)}</span>
        <div><h2>{part.label}</h2><p>{[info, sub].filter(Boolean).join(' · ')}</p></div>
        {week && total > 0 && <div class="part-w" aria-label={`${done} de ${total} esta semana`}><span>{Array.from({ length: total }, (_, i) => <i class={i < done ? 'on' : ''} />)}</span>Esta semana</div>}
      </header>
      {part.key === 'aerobico' ? part.items.map((it) => <Aero item={it} range={it.borg || casa.borg} vmax={vmax} />)
        : part.key !== 'fuerza' ? <div class="exs">{part.items.map((it) => <Ex item={it} exById={exById} />)}</div>
          : planGroups(part.items).map(({ key, label, items }) => (
            <div class="blk">
              <div class="blk-h">{/^b\d/.test(key) && <b>{key.slice(1)}</b>}<h3>{label}</h3>{BLOCK_PAUSE[key.slice(1)] && <span>Pausa {BLOCK_PAUSE[key.slice(1)]}</span>}</div>
              <div class="exs">{items.map((it) => <Ex item={it} exById={exById} />)}</div>
            </div>
          ))}
    </section>
  )
}

function doseParts(item) {
  if (item.type === 'fuerza' || item.type === 'funcional') {
    const d = strengthDose(item)
    const what = d.sec ? fmtT(d.sec) : d.reps ? `${d.reps} ${item.modo === 'pasos' ? 'pasos' : 'repeticiones'}` : ''
    return [`${d.sets} series`, what, d.kg ? `${d.kg} kg` : ''].filter(Boolean)
  }
  if (item.type === 'flexibilidad') return [`${item.reps || 3} veces`, fmtT(num(item.sec) || 30)]
  if (item.type === 'equilibrio') return [`${item.sets || 3} series`, item.unit === 'reps' ? `${item.reps || 10} repeticiones` : fmtT(num(item.sec) || 30)]
  return [`${item.sets || 3} series`, `${item.reps || 10} repeticiones`]
}

function Ex({ item, exById }) {
  const [open, setOpen] = useState(false)
  const [z, setZ] = useState(false)
  const { name, img, how, care, video } = exInfo(item, exById)
  const dose = doseParts(item)
  const notes = [item.type === 'equilibrio' && item.near ? 'Hacelo cerca de un apoyo.' : '', item.note ? capSentences(item.note) : ''].filter(Boolean)
  const pause = item.type !== 'flexibilidad' && BLOCK_PAUSE[item.blk] ? `Pausa entre series: ${BLOCK_PAUSE[item.blk]}.`
    : (item.type === 'fuerza' || item.type === 'funcional') ? 'Pausa entre series: 1 a 2 min.' : ''
  const Dose = <span class="dose">{dose.map((d) => <span>{d}</span>)}</span>
  return (
    <>
      <button type="button" class="exc" onClick={() => setOpen(true)}>
        <span class="exc-img">{img && <img src={imgUrl(img)} alt="" loading="lazy" />}{video && <span class="play" aria-label="Con video">▶</span>}</span>
        <span class="exc-t"><b>{name}</b>{Dose}{notes.map((t) => <small>{t}</small>)}</span>
        <span class="chev" aria-hidden="true">›</span>
      </button>
      {open && (
        <Sheet title={name} onClose={() => setOpen(false)}>
          <div class="exd">
            {!video && img && <img class="exd-img" src={imgUrl(img)} alt={name} onClick={() => setZ(true)} />}
            {Dose}
            {notes.map((t) => <p class="bold">{t}</p>)}
            <HowBody how={how} care={care} video={video} pause={pause} />
            <SpeakBtn text={`${name}. ${dose.join(', ')}. ${how} ${care} ${notes.join(' ')}`} />
          </div>
        </Sheet>
      )}
      {z && <Zoom src={imgUrl(img)} onClose={() => setZ(false)} />}
    </>
  )
}

// Perfil de la sesión: ancho = minutos, alto = intensidad (tres alturas: extremos, suave, carga).
function Profile({ item, step }) {
  const w = step.w?.t || 0, r = step.r?.t || 0
  const main = step.k === 'continuo' ? [[w, 3]] : Array.from({ length: num(step.reps) || 1 }, () => [[w, 3], [r, 2]]).flat()
  const bars = [[180, 1], ...main, [180, 1]]
  return <div class="prof" aria-hidden="true">{bars.map(([t, h]) => <span class={`h${h}`} style={`flex:${t}`}>{Math.round(t / 60)}′</span>)}</div>
}

function Aero({ item, range, vmax }) {
  const step = item.ladder?.[item.step]
  const phases = aerobicPhases(item, vmax)
  return (
    <div class="aeroc">
      <div class="goals">
        <div><small>Equipo</small><b>{MODALITIES[item.modality]}</b></div>
        <div class="g-borg"><small>Borg</small><b>{fmtBorg(range)}</b></div>
        {num(item.fcTope) !== null && <div class="g-fc"><small>FC límite</small><b>{item.fcTope}</b></div>}
      </div>
      {phases ? <>
        <Profile item={item} step={step} />
        <ol class="phases">{phases.map((p) => <li class={p.hi ? 'hi' : ''}><b>{p.load}</b><span class="t">{p.t}</span>{p.note && <span class="note">{p.note}</span>}</li>)}</ol>
      </> : <>
        <div class="small muted mt">Entrada en calor: {warmText(item, vmax)}</div>
        <div class="aero-dose">{aerobicStepText(step, item.modality, vmax)}</div>
        <div class="small muted">Vuelta a la calma: {warmText(item, vmax)}</div>
      </>}
      <div class="mt"><SpeakBtn text={aerobicSpeech(item, range, vmax)} /></div>
    </div>
  )
}
