import { useEffect } from 'preact/hooks'
import { PATIENT_COMPONENTS } from '../lib/defaults.js'
import { fmtBorg, todayISO, fmtDate, freqText, routineText } from '../lib/engine.js'
import { ExerciseRow, AerobicBlock } from './parts.jsx'
import { Btn, nav } from '../ui/ui.jsx'
import { lines, capSentences } from '../lib/text.js'
import { APP_NAME } from '../config.js'

const ORDER = ['aerobico', 'fuerza', 'funcional', 'equilibrio', 'flexibilidad', 'respiratorio']

export function PrintPlan({ name, plan, exById, vmax, care, signs, alarm, contacts, back }) {
  useEffect(() => { document.title = `Plan de ${name}` }, [])
  const sk = plan.sections?.casa?.on && plan.sections.casa.items?.length ? 'casa' : 'presencial'
  const s = plan.sections?.[sk] || { items: [] }
  const g = {}
  for (const it of s.items || []) (g[it.type] ||= []).push(it)
  return (
    <div class="pdf">
      <div class="row no-print mb">
        <Btn kind="line" onClick={() => nav(back)}>Volver</Btn>
        <Btn onClick={() => window.print()}>Guardar como PDF</Btn>
        <span class="small muted">En el celular: Compartir → Imprimir → Guardar como PDF.</span>
      </div>
      <h1>{APP_NAME} · Plan de {name}</h1>
      <p class="muted">Actualizado el {fmtDate(todayISO())} · Plan {sk === 'casa' ? 'en casa' : 'presencial'} · Borg objetivo {fmtBorg(s.borg || [3, 4])}</p>
      {plan.message && <p><b>Mensaje del equipo:</b> {capSentences(plan.message)}</p>}
      {contacts?.length > 0 && <p><b>Contactos:</b> {contacts.map((c) => `${c.name} ${c.phone}`).join(' · ')}</p>}
      {ORDER.filter((k) => g[k]?.length).map((k) => (
        <div class="pdf-sec">
          <h2>{PATIENT_COMPONENTS[k]} · {freqText(s, k)}</h2>
          {k === 'aerobico'
            ? g[k].map((it) => <AerobicBlock item={it} range={it.borg || s.borg} vmax={vmax} print />)
            : g[k].map((it) => <ExerciseRow item={it} exById={exById} vmax={vmax} days={routineText(s, it)} print />)}
        </div>
      ))}
      <div class="pdf-sec">
        <h2>Cuidados</h2>
        <ul>{lines(care).map((l) => <li>{capSentences(l)}</li>)}</ul>
      </div>
      <div class="pdf-sec" style="border:2px solid #c62828;padding:10px;border-radius:8px">
        <h2 class="red" style="border:0">Señales de alarma</h2>
        {signs && <ul>{lines(signs).map((l) => <li>{capSentences(l)}</li>)}</ul>}
        <b>Qué hacer</b>
        <ol>{lines(alarm).map((l) => <li>{capSentences(l)}</li>)}</ol>
        <b>Emergencias: 911</b>
      </div>
      <div class="pdf-sec" style="break-before:page">
        <h2>Tu registro</h2>
        <p class="small">Borg disnea y Borg fatiga de miembros inferiores al terminar el último bloque rápido. Fuerza: cuántas más podías hacer en la última serie.</p>
        <div class="tbl-wrap"><table class="reg-table">
          <thead><tr><th>Fecha</th><th>Actividad</th><th>Borg disnea</th><th>Borg piernas</th><th>FC más alta</th><th>Saturación</th><th>Fuerza: me sobraban</th><th>Síntomas / comentario</th></tr></thead>
          <tbody>{Array.from({ length: 16 }, () => <tr>{Array.from({ length: 8 }, () => <td />)}</tr>)}</tbody>
        </table></div>
      </div>
    </div>
  )
}
