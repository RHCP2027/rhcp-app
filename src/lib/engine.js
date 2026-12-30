// Reglas: dosis, clasificación de Borg, progresión y avisos.
import { SYMPTOMS, BALANCE_LEVELS, DAY_SHORT, BLOCKS, PATIENT_COMPONENTS } from './defaults.js'

// ---------- Formato ----------
export const num = (x) => (x === '' || x === null || x === undefined || isNaN(Number(x)) ? null : Number(x))
export const fmt1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',')
export function fmtT(sec) {
  if (!sec && sec !== 0) return ''
  if (sec < 60) return `${sec} s`
  if (sec % 60 === 0) return `${sec / 60} min`
  const m = Math.floor(sec / 60), s = sec % 60
  return `${m}:${String(s).padStart(2, '0')} min`
}
export const fmtBorg = (r) => `${String(r[0]).replace('.', ',')}–${String(r[1]).replace('.', ',')}`

export function todayISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}
export function weekStart(d = new Date()) {
  const x = new Date(d); const day = (x.getDay() + 6) % 7
  x.setDate(x.getDate() - day); return todayISO(x)
}
export function fmtDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}`
}
export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 86400000)
}

// ---------- Dosis aeróbica ----------
function intensity(part, modality, vmax, label) {
  if (modality === 'cinta') {
    const v = num(vmax)
    if (v && num(part.pct)) return `${fmt1((v * part.pct) / 100)} km/h`
    return num(part.pct) ? `${part.pct} %` : ''
  }
  if (modality === 'bici') {
    const a = []
    if (part.lvl) a.push(`Nivel ${part.lvl}`)
    if (part.rpm) a.push(`${part.rpm} rpm`)
    return a.join(' · ')
  }
  return label
}

// Bici con algún bloque sin nivel ni RPM. La pausa del HIIT puede ser pasiva.
export function bikeLoadMissing(item) {
  if (item?.type !== 'aerobico' || item.modality !== 'bici') return false
  const empty = (part) => !num(part?.lvl) && !num(part?.rpm)
  return (item.ladder || []).some((s) => empty(s.w) || (s.k === 'MCV' && empty(s.r)))
}
export const BIKE_LOAD_NOTICE = 'Falta el nivel o las RPM. El paciente verá los minutos y el Borg.'

export function aerobicStepText(step, modality, vmax) {
  if (!step) return ''
  const w = step.w || {}, r = step.r || {}
  if (step.k === 'continuo') {
    const i = intensity(w, modality, vmax, 'Ritmo rápido')
    return [i, fmtT(w.t)].filter(Boolean).join(' · ')
  }
  const wi = intensity(w, modality, vmax, 'Rápido')
  const passive = !num(r.pct) && !r.lvl
  const ri = passive ? 'pausa' : intensity(r, modality, vmax, 'suave')
  let s = `${[wi, fmtT(w.t)].filter(Boolean).join(' · ')} / ${[ri, fmtT(r.t)].filter(Boolean).join(' · ')} · ×${step.reps}`
  if (step.k === 'HIIT' && step.sets > 1) s += ` · ${step.sets} series (descanso ${fmtT(step.macro || 180)})`
  return s
}

// Etiqueta para el profesional: bloque completo (carga + recuperación).
function partShort(part, modality, which) {
  const p = part || {}
  if (modality === 'cinta') {
    if (which === 'r' && !num(p.pct)) return 'pausa'
    return num(p.pct) ? `al ${p.pct} %` : ''
  }
  if (modality === 'bici') {
    const v = [p.lvl ? `nivel ${p.lvl}` : '', p.rpm ? `${p.rpm} rpm` : ''].filter(Boolean).join(' · ')
    if (v) return v
  }
  if (which === 'r' && num(p.pct) === 0) return 'pausa'
  return which === 'w' ? 'rápido' : 'suave'
}

export function aerobicStepShort(step, modality) {
  if (!step) return ''
  const blk = (which) => [fmtT((step[which] || {}).t), partShort(step[which], modality, which)].filter(Boolean).join(' ')
  if (step.k === 'continuo') return `Continuo: ${blk('w')}`
  const pair = `${step.reps} × (${blk('w')} + ${blk('r')})`
  if (step.k === 'HIIT') return `HIIT: ${step.sets > 1 ? `${step.sets} series de ` : ''}${pair}`
  return `MCV: ${pair}`
}

export function warmText(item, vmax) {
  const m = item.modality
  if (m === 'cinta' && num(vmax)) return `${fmt1(num(vmax) * 0.5)} km/h · 3 min`
  if (m === 'bici' && num(item.warmLvl)) return `Nivel ${item.warmLvl} · 3 min`
  return 'Suave · 3 min'
}

// Sesión aeróbica en orden, un renglón por tramo. El HIIT queda resumido: tiene demasiadas repeticiones.
export function aerobicPhases(item, vmax) {
  const step = item.ladder?.[item.step]
  if (!step || step.k === 'HIIT') return null
  const m = item.modality, w = step.w || {}, r = step.r || {}
  const ends = warmText(item, vmax).split(' · ')
  const end = { load: ends[0], t: ends[1] }
  const hi = { load: intensity(w, m, vmax, 'Rápido') || 'Rápido', t: fmtT(w.t), hi: true }
  const lo = { load: intensity(r, m, vmax, 'Suave') || 'Suave', t: fmtT(r.t) }
  const main = step.k === 'continuo' ? [hi] : Array.from({ length: num(step.reps) || 1 }, () => [hi, lo]).flat()
  return [{ ...end, note: 'Entrada en calor' }, ...main, { ...end, note: 'Vuelta a la calma' }]
}

export function sessionMinutes(step) {
  if (!step) return 0
  const w = step.w || {}, r = step.r || {}
  if (step.k === 'continuo') return Math.round((w.t || 0) / 60) + 6
  const sets = step.k === 'HIIT' ? (step.sets || 1) : 1
  const per = (w.t || 0) * step.reps + (r.t || 0) * step.reps
  const macro = step.k === 'HIIT' ? (step.macro || 0) * Math.max(0, sets - 1) : 0
  return Math.round((per * sets + macro) / 60) + 6
}

// ---------- Dosis de fuerza ----------
export function oneRM(kg, reps) {
  kg = num(kg); reps = num(reps)
  if (!kg || !reps) return null
  return kg / (1.0278 - 0.0278 * reps)
}

export function strengthDose(item, step = item.ladder?.[item.step]) {
  if (!step) return { text: '', kg: null }
  const t = item.test || {}
  if (item.modo === 'kg') {
    const rm = oneRM(t.kg, t.reps)
    const kg = rm ? Math.round((rm * step.pct) / 100) : num(item.kgManual)
    return { text: `${step.sets} × ${step.reps}${kg ? ` · ${kg} kg` : ''}`, kg, sets: step.sets, reps: step.reps }
  }
  const max = num(t.max)
  if (item.modo === 'seg') {
    const s = max ? Math.floor((max * step.pct) / 100) : num(item.manual)
    return { text: `${step.sets} × ${s ? fmtT(s) : '…'}`, sets: step.sets, sec: s }
  }
  const r = max ? Math.floor((max * step.pct) / 100) : num(item.manual)
  return { text: `${step.sets} × ${r || '…'}${item.modo === 'pasos' ? ' pasos' : ''}`, sets: step.sets, reps: r }
}

export function strengthStepShort(item, step) {
  if (!step) return ''
  if (item.modo === 'kg') return `${step.sets}×${step.reps} al ${step.pct} %`
  return `${step.sets} series al ${step.pct} %`
}

export function simpleDose(item) {
  if (item.type === 'equilibrio') return `${item.sets || 3} × ${item.unit === 'reps' ? `${item.reps || 10}` : fmtT(num(item.sec) || 30)}`
  if (item.type === 'flexibilidad') return `${item.reps || 3} × ${fmtT(num(item.sec) || 30)}`
  if (item.type === 'respiratorio') return `${item.sets || 3} × ${item.reps || 10}`
  return ''
}

export function itemDose(item, vmax) {
  if (item.type === 'aerobico') return aerobicStepText(item.ladder?.[item.step], item.modality, vmax)
  if (item.type === 'fuerza' || item.type === 'funcional') return strengthDose(item).text
  return simpleDose(item)
}

export function itemStepLabel(item) {
  if (item.type === 'aerobico') return aerobicStepShort(item.ladder?.[item.step], item.modality)
  if (item.type === 'fuerza' || item.type === 'funcional') return strengthStepShort(item, item.ladder?.[item.step])
  if (item.type === 'equilibrio') return BALANCE_LEVELS[item.level || 0]
  return ''
}

// ---------- Borg ----------
export function classify(bd, bm, range) {
  const a = num(bd), b = num(bm)
  const vals = [a, b].filter((x) => x !== null)
  if (!vals.length || !range) return null
  const [lo, hi] = range
  if (vals.some((v) => v > hi)) return 'sobre'
  if (vals.every((v) => v < lo)) return 'bajo'
  return 'rango'
}

// ---------- Historial por ítem ----------
export function entriesFor(logs, itemId) {
  const out = []
  for (const l of logs || []) {
    if (l.kind !== 'sesion') continue
    const e = l.data?.items?.[itemId]
    if (e && e.done !== false) out.push({ ...e, symptoms: l.data?.symptoms || [], date: l.date, logId: l.id, created_at: l.created_at, reviewed: !!l.reviewed_at })
  }
  return out.sort((a, b) => (a.created_at || a.date).localeCompare(b.created_at || b.date))
}

function lastResponse(logs, itemId, step) {
  let last = null
  for (const l of logs || []) {
    if (l.kind === 'oferta' && l.data?.itemId === itemId && l.data?.from === step) {
      if (!last || (l.created_at || '') > (last.created_at || '')) last = l
    }
  }
  return last
}

// Evalúa un ítem: oferta de progresión y avisos clínicos.
export function evaluateItem(item, sectionKey, section, logs) {
  const res = { offer: false, reason: '', status: null, noEficaz: false, lastStep: false, subiRitmo: false, reevaluar: false, ready: null, lastEntry: null }
  const ladder = item.ladder || []
  res.lastStep = item.step >= ladder.length - 1
  if (item.type !== 'aerobico' && item.type !== 'fuerza' && item.type !== 'funcional') return res

  const resp = lastResponse(logs, item.id, item.step)
  let ent = entriesFor(logs, item.id).filter((e) => (e.step ?? item.step) === item.step)
  if (resp) ent = ent.filter((e) => (e.created_at || e.date) > (resp.created_at || resp.date))
  res.lastEntry = ent[ent.length - 1] || null

  if (item.type === 'aerobico') {
    const range = item.borg || section.borg
    const cls = ent.map((e) => classify(e.bd, e.bm, range))
    res.status = cls[cls.length - 1] || null
    // Regla propia del ejercicio: avisa solo al profesional, que decide. El paciente no recibe la oferta.
    const n = num(item.advN)
    if (n) {
      const lastN = ent.slice(-n)
      const top = num(item.fcTope)
      const ok = (e) => num(e.bd) !== null && num(e.bm) !== null && classify(e.bd, e.bm, range) === 'bajo' &&
        !e.symptoms?.length && !(top && num(e.fcmax) > top)
      if (lastN.length === n && lastN.every(ok)) res.ready = lastN
      return res
    }
    const walkHome = item.modality === 'caminata' && sectionKey === 'casa'
    if (walkHome) {
      if (res.status === 'bajo') { res.subiRitmo = true; res.noEficaz = true }
      const inRange = cls.filter((c) => c === 'rango').length
      if (inRange >= 4 && !res.lastStep) { res.offer = true; res.reason = '4 sesiones con el Borg en rango' }
    } else {
      const two = cls.slice(-2)
      if (two.length === 2 && two.every((c) => c === 'bajo')) {
        res.noEficaz = true
        if (!res.lastStep) { res.offer = true; res.reason = 'Borg bajo el rango en 2 sesiones seguidas' }
      }
    }
    if (res.noEficaz && res.lastStep) res.reevaluar = true
    return res
  }

  // Fuerza y funcionales: regla "2 por 2".
  const two = ent.slice(-2)
  if (two.length === 2 && two.every((e) => num(e.rir) !== null && num(e.rir) >= 2)) {
    if (!res.lastStep) { res.offer = true; res.reason = 'Le sobraron 2 o más repeticiones en 2 sesiones seguidas' }
    else res.reevaluar = true
  }
  return res
}

// ---------- Días asignados (0 = lunes) ----------
export const todayIdx = (d = new Date()) => (d.getDay() + 6) % 7
const sorted = (arr) => [...new Set(arr)].sort((a, b) => a - b)
// Días de un ejercicio: los de su rutina (A o B) o, si no tiene, los del componente. Vacío = todos los días.
export const itemDays = (section, it) => {
  const r = it.rut && section?.routines?.[it.rut]
  return sorted(r?.length ? r : section?.days?.[it.type] || [])
}
// Días de un componente: la suma de los días de sus ejercicios. Vacío = todos los días.
export const daysOf = (section, comp) => {
  const its = (section?.items || []).filter((i) => i.type === comp)
  if (!its.length) return sorted(section?.days?.[comp] || [])
  const ds = its.map((i) => itemDays(section, i))
  return ds.some((d) => !d.length) ? [] : sorted(ds.flat())
}
export const compFreq = (section, comp) => daysOf(section, comp).length || num(section?.freq?.[comp]) || 0
export const daysText = (arr) => arr.map((i) => DAY_SHORT[i]).join(' · ')
export const routineText = (section, it) => {
  const d = it.rut && section?.routines?.[it.rut]
  return d?.length ? `Rutina ${it.rut} · ${daysText(sorted(d))}` : ''
}

// ---------- Grupos que ve el paciente ----------
// Aeróbico, después los bloques 1-2-3 y al final los ejercicios sin bloque, por tipo.
const GROUP_ORDER = ['aerobico', 'b1', 'b2', 'b3', 'fuerza', 'funcional', 'equilibrio', 'flexibilidad', 'respiratorio']
export function planGroups(items) {
  const g = {}
  for (const it of items || []) (g[it.type !== 'aerobico' && BLOCKS[it.blk] ? `b${it.blk}` : it.type] ||= []).push(it)
  return GROUP_ORDER.filter((k) => g[k]?.length).map((k) => ({ key: k, label: BLOCKS[k.slice(1)] || PATIENT_COMPONENTS[k], items: g[k] }))
}
export function groupDays(section, items) {
  const ds = items.map((i) => itemDays(section, i))
  return ds.some((d) => !d.length) ? [] : sorted(ds.flat())
}
export const groupFreq = (section, items) => groupDays(section, items).length || Math.max(0, ...items.map((i) => num(section?.freq?.[i.type]) || 0))
export function groupFreqText(section, items) {
  const d = groupDays(section, items)
  return d.length ? daysText(d) : `${groupFreq(section, items)} veces por semana`
}

// ---------- Semana ----------
// Días de esta semana con registro de alguno de estos ejercicios.
export function weekCount(logs, sectionKey, items) {
  const ws = weekStart()
  const ids = new Set(items.map((i) => i.id))
  const days = new Set()
  for (const l of logs || []) {
    if (l.kind !== 'sesion' || l.section !== sectionKey || l.date < ws) continue
    const it = l.data?.items || {}
    if (Object.keys(it).some((k) => ids.has(k) && it[k].done !== false)) days.add(l.date)
  }
  return days.size
}

export function weekSessions(logs) {
  const ws = weekStart()
  return new Set((logs || []).filter((l) => l.kind === 'sesion' && l.date >= ws).map((l) => l.date + l.section)).size
}

export function plannedPerWeek(plan) {
  let n = 0
  for (const k of ['casa', 'presencial']) {
    const s = plan?.sections?.[k]
    if (!s?.on || !s.items?.length) continue
    const comps = new Set(s.items.map((i) => i.type))
    n += Math.max(0, ...[...comps].map((c) => compFreq(s, c)))
  }
  return n
}

// ---------- Avisos para el profesional ----------
const range0 = (it, s) => (it.borg || s.borg)[0]
// prioridad: 1 alarma, 2 síntomas, 3 estímulo no eficaz, 4 Borg sobre rango, 5 progresión, 6 falta de registro
export function patientAlerts(patient, logs, exName = (id) => id) {
  const plan = patient.plan || {}
  const alerts = []
  const itemsById = {}
  for (const sk of ['casa', 'presencial']) for (const it of plan.sections?.[sk]?.items || []) itemsById[it.id] = { it, sk }
  const label = (it) => (it.type === 'aerobico' ? `Aeróbico (${it.modality})` : exName(it.exId) || it.name || 'Ejercicio')

  for (const l of logs || []) {
    if (l.reviewed_at) continue
    if (l.kind === 'sesion') {
      const sy = l.data?.symptoms || []
      const alarm = sy.filter((s) => SYMPTOMS.find((x) => x.id === s)?.alarm)
      const other = sy.filter((s) => !SYMPTOMS.find((x) => x.id === s)?.alarm)
      const names = (arr) => arr.map((s) => SYMPTOMS.find((x) => x.id === s)?.label || s).join(', ')
      if (alarm.length) alerts.push({ p: 1, kind: 'Alarma', text: `${names(alarm)} (${fmtDate(l.date)})`, logId: l.id })
      if (other.length) alerts.push({ p: 2, kind: 'Síntomas', text: `${names(other)} (${fmtDate(l.date)})`, logId: l.id })
      for (const [id, e] of Object.entries(l.data?.items || {})) {
        const ref = itemsById[id]
        if (!ref || ref.it.type !== 'aerobico') continue
        const range = ref.it.borg || plan.sections[ref.sk].borg
        if (classify(e.bd, e.bm, range) === 'sobre') alerts.push({ p: 4, kind: 'Borg sobre el rango', text: `${label(ref.it)}: disnea ${e.bd ?? '–'}, MMII ${e.bm ?? '–'} (${fmtDate(l.date)})`, logId: l.id })
        const top = num(ref.it.fcTope)
        if (top && num(e.fcmax) > top) alerts.push({ p: 4, kind: 'FC sobre el límite', text: `${label(ref.it)}: ${e.fcmax} lpm, límite ${top} (${fmtDate(l.date)})`, logId: l.id })
      }
    }
    if (l.kind === 'oferta') {
      const ref = itemsById[l.data?.itemId]
      const what = ref ? label(ref.it) : 'Ejercicio'
      alerts.push({ p: 5, kind: 'Progresión', text: `${what}: ${l.data?.choice === 'avanzar' ? 'el paciente avanzó de escalón' : 'el paciente eligió seguir igual'} (${fmtDate(l.date)})`, logId: l.id })
    }
  }

  for (const [id, { it, sk }] of Object.entries(itemsById)) {
    const s = plan.sections[sk]
    if (!s.on) continue
    const ev = evaluateItem(it, sk, s, logs)
    const fresh = ev.lastEntry && !ev.lastEntry.reviewed
    if (ev.noEficaz && fresh) {
      alerts.push({ p: 3, kind: 'Estímulo no eficaz', text: ev.reevaluar ? `${label(it)}: último escalón. Reevaluar, cambiar de método o sumar tiempo.` : `${label(it)}: Borg bajo el rango.`, logId: ev.lastEntry.logId })
    }
    if (ev.reevaluar && it.type !== 'aerobico' && fresh) {
      alerts.push({ p: 5, kind: 'Reevaluación', text: `${label(it)}: completó la escalera. Reevaluar ${it.modo === 'kg' ? 'el 1RM' : 'o pasar a una variante más difícil'}.`, logId: ev.lastEntry.logId })
    }
    if (ev.ready && fresh) {
      const vals = (k) => ev.ready.map((e) => num(e[k]) ?? 'sin dato').join(', ')
      alerts.push({ p: 5, kind: 'Listo para avanzar', text: `${label(it)}: ${ev.ready.length} sesiones seguidas con Borg menor a ${String(range0(it, s)).replace('.', ',')}. FC más alta: ${vals('fcmax')}. Saturación: ${vals('spo2')}. Decidís vos.`, logId: ev.lastEntry.logId })
    }
    if (ev.offer) {
      alerts.push({ p: 5, kind: 'Progresión', text: sk === 'casa' ? `${label(it)}: cumple el criterio. Se le ofrece avanzar.` : `${label(it)}: cumple el criterio para avanzar (presencial, decidís vos).`, logId: null, itemId: id, section: sk })
    }
  }

  // Falta de registro en casa: 2 sesiones planificadas seguidas sin registro.
  const casa = plan.sections?.casa
  if (casa?.on && casa.items?.length) {
    const comps = new Set(casa.items.map((i) => i.type))
    const f = Math.max(0, ...[...comps].map((c) => compFreq(casa, c)))
    if (f > 0) {
      const last = (logs || []).filter((l) => l.kind === 'sesion' && l.section === 'casa').map((l) => l.date).sort().pop()
      const from = last || (patient.link_since || patient.created_at || '').slice(0, 10)
      if (from) {
        const gap = daysBetween(from, todayISO())
        const limit = Math.ceil((2 * 7) / f)
        if (gap > limit) alerts.push({ p: 6, kind: 'Falta de registro', text: last ? `Último registro en casa: ${fmtDate(last)} (${gap} días).` : `Sin registros en casa desde el alta (${gap} días).`, logId: null })
      }
    }
  }
  return alerts.sort((a, b) => a.p - b.p)
}

export const ALERT_COLORS = { 1: 'red', 2: 'orange', 3: 'amber', 4: 'amber', 5: 'blue', 6: 'gray' }
