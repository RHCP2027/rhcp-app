import { useEffect, useMemo, useState } from 'preact/hooks'
import { api } from '../lib/api.js'
import { DAY_NAMES, PATIENT_COMPONENTS, SYMPTOMS, DEFAULT_CARE, DEFAULT_ALARM, DEFAULT_SIGNS } from '../lib/defaults.js'
import { evaluateItem, fmtBorg, todayISO, itemDose, num, todayIdx, itemDays, planGroups } from '../lib/engine.js'
import { Btn, Loading, SpeakBtn, Sheet, BorgPicker, Choice, Scale10, Num, Area, Card, toast, Toaster, nav } from '../ui/ui.jsx'
import { exInfo } from './parts.jsx'
import { DayStrip, WeekList, PartTabs, PartView, partsOf, onDay } from './dayview.jsx'
import { PrintPlan } from './PrintPlan.jsx'
import { speak } from '../lib/speech.js'
import { lines, capSentences } from '../lib/text.js'


const NavIcon = {
  hoy: <svg viewBox="0 0 24 24"><path fill="currentColor" d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm-7-8h5v5h-5z" /></svg>,
  plan: <svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z" /></svg>,
  cuidados: <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z" /></svg>,
}

export function PatientApp({ token, sub }) {
  const [v, setV] = useState(undefined)

  const load = async () => {
    try { setV(await api.patientView(token)) } catch (e) { setV({ error: e.message }) }
  }
  useEffect(() => { localStorage.setItem('rhcp_patient_token', token); load() }, [token])

  if (v === undefined) return <Loading />
  if (!v || v.error) {
    return (
      <div class="wrap-narrow" style="padding-top:60px;text-align:center">
        <h1>Este link no está activo</h1>
        <p>{v?.error ? 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.' : 'Pedile un link nuevo al equipo del programa.'}</p>
        {v?.error && <Btn onClick={() => { setV(undefined); load() }}>Reintentar</Btn>}
      </div>
    )
  }

  return <PatientScreens v={v} token={token} sub={sub} load={load} />
}

// preview: el profesional mira el plan como el paciente. No guarda registros ni avances.
export function PatientScreens({ v, token, sub, load, preview = null }) {
  const [tab, setTab] = useState('hoy')
  const [reg, setReg] = useState(false)
  const [alarm, setAlarm] = useState(false)
  const [off, setOff] = useState(0)
  const day = preview ? preview.day : todayIdx()
  const pdfTo = preview ? preview.pdf : `#/p/${token}/pdf`

  const exById = Object.fromEntries((v.exercises || []).map((e) => [e.id, e]))
  const settings = v.settings || {}
  const plan = v.plan || {}
  const care = plan.care || settings.care || DEFAULT_CARE
  const alarmText = plan.alarm || settings.alarm || DEFAULT_ALARM
  const signs = plan.signs || settings.signs || DEFAULT_SIGNS
  const contacts = plan.contacts?.length ? plan.contacts : settings.contacts || []

  const casa = plan.sections?.casa

  if (sub === 'pdf') return <PrintPlan name={v.first_name} plan={plan} exById={exById} vmax={v.vmax} care={care} signs={signs} alarm={alarmText} contacts={contacts} back={`#/p/${token}`} />

  return (
    <div class="p-app">
      <div class="p-head">
        <h1>{tab === 'hoy' ? `Hola, ${v.first_name}` : tab === 'plan' ? 'Mi plan' : 'Cuidados'}</h1>
        {tab === 'hoy' && casa?.on && casa.items?.length ? <DayStrip casa={casa} ti={day} off={off} setOff={setOff} logs={v.logs} />
          : <p>{tab === 'hoy' ? 'Esto es lo que te toca.' : tab === 'plan' ? 'Qué te toca cada día.' : 'Y qué hacer si te sentís mal.'}</p>}
      </div>
      <div class="p-body">
        {tab === 'hoy' && <Hoy v={v} plan={plan} exById={exById} token={token} ti={day} off={off} setOff={setOff} preview={!!preview} onReg={() => setReg(true)} reload={load} />}
        {tab === 'plan' && <MiPlan v={v} plan={plan} exById={exById} pdfTo={pdfTo} ti={day} />}
        {tab === 'cuidados' && <Cuidados care={care} signs={signs} alarm={alarmText} contacts={contacts} />}
      </div>
      <nav class="p-nav">
        {[['hoy', 'Hoy'], ['plan', 'Mi plan'], ['cuidados', 'Cuidados']].map(([k, l]) => (
          <button type="button" class={tab === k ? 'on' : ''} onClick={() => { setTab(k); scrollTo(0, 0) }}>{NavIcon[k]}{l}</button>
        ))}
      </nav>
      {reg && <Registro v={v} plan={plan} exById={exById} token={token} ti={day} preview={!!preview} onClose={() => setReg(false)}
        onSaved={async (hasAlarm) => { setReg(false); await load(); if (hasAlarm) setAlarm(true); else toast('¡Registrado! Gracias.') }} />}
      {alarm && <Alarma text={alarmText} contacts={contacts} onClose={() => setAlarm(false)} />}
      {!preview && <Toaster />}
    </div>
  )
}

const nextParts = (items) => partsOf(items).map((p) => p.label.toLowerCase())

const PREVIEW_MSG = 'Vista previa: no se guarda nada.'

function Hoy({ v, plan, exById, token, onReg, reload, ti, off, setOff, preview }) {
  const casa = plan.sections?.casa
  const pres = plan.sections?.presencial
  const hasCasa = casa?.on && casa.items?.length
  const evals = useMemo(() => (hasCasa ? casa.items.map((it) => [it, evaluateItem(it, 'casa', casa, v.logs)]) : []), [v])
  const offers = evals.filter(([, e]) => e.offer)
  const subi = evals.filter(([, e]) => e.subiRitmo)
  const [busy, setBusy] = useState(false)
  const di = (ti + off + 7) % 7
  const anyDays = hasCasa && casa.items.some((it) => itemDays(casa, it).length)
  const parts = partsOf(hasCasa ? onDay(casa, di) : [])
  const [pick, setPick] = useState('')
  useEffect(() => setPick(''), [off])
  const part = parts.find((p) => p.key === pick) || parts[0]
  let rest = null
  if (anyDays && !parts.length) {
    rest = {}
    for (let i = 1; i <= 7; i++) {
      const idx = (di + i) % 7
      const comps = nextParts(casa.items.filter((it) => itemDays(casa, it).includes(idx)))
      if (comps.length) {
        rest.next = { when: i + off === 0 ? 'hoy' : i + off === 1 ? 'mañana' : `el ${DAY_NAMES[idx]}`, what: comps.length > 1 ? `${comps.slice(0, -1).join(', ')} y ${comps[comps.length - 1]}` : comps[0] }
        break
      }
    }
  }

  const respond = async (it, choice) => {
    if (preview) { toast(PREVIEW_MSG); return }
    setBusy(true)
    try {
      if (choice === 'avanzar') await api.patientAdvance(token, it.id, it.step)
      await api.patientLog(token, { section: 'casa', kind: 'oferta', date: todayISO(), data: { itemId: it.id, from: it.step, to: it.step + 1, choice } })
      toast(choice === 'avanzar' ? '¡Bien! Ya tenés tu nuevo objetivo.' : 'Perfecto, seguís igual.')
      await reload()
    } catch (e) { toast('No se pudo guardar. Probá de nuevo.') }
    setBusy(false)
  }

  if (!hasCasa) {
    return (
      <Card class="mt">
        <h2>Tus sesiones son presenciales</h2>
        <p>El equipo te acompaña en cada sesión.</p>
        {pres?.on && <p class="muted">Tu Borg objetivo: <span class="borg-chip">{fmtBorg(pres.borg)}</span></p>}
      </Card>
    )
  }

  return (
    <div class="stack" style="margin-top:0">
      {plan.message && <div class="msg mt"><b>Mensaje del equipo</b><br />{capSentences(plan.message)}</div>}
      {offers.map(([it]) => {
        const next = { ...it, step: it.step + 1 }
        const name = it.type === 'aerobico' ? PATIENT_COMPONENTS.aerobico : exInfo(it, exById).name
        return (
          <div class="banner banner-go">
            <h2 style="margin:0 0 4px">¡Estás listo para avanzar!</h2>
            <p><b>{name}</b><br />Ahora: {itemDose(it, v.vmax)}<br />Nuevo: <b>{itemDose(next, v.vmax)}</b></p>
            <div class="row">
              <Btn disabled={busy} onClick={() => respond(it, 'avanzar')}>Avanzar</Btn>
              <Btn kind="line" disabled={busy} onClick={() => respond(it, 'seguir')}>Seguir igual</Btn>
            </div>
          </div>
        )
      })}
      {subi.map(() => (
        <div class="banner banner-up"><h2 style="margin:0">Subí el ritmo</h2><p style="margin:4px 0 0">La última vez te costó menos de lo buscado. Caminá un poco más rápido en la parte rápida.</p></div>
      ))}
      {!plan.message && !offers.length && !subi.length && <div style="height:4px" />}
      <h2 class="day-t">{off === 0 ? 'Hoy' : off === -1 ? 'Ayer' : off === 1 ? 'Mañana' : ''}{Math.abs(off) < 2 ? ', ' : ''}{Math.abs(off) < 2 ? DAY_NAMES[di] : cap(DAY_NAMES[di])}</h2>
      {rest && (
        <Card>
          <h2>Día de descanso</h2>
          {rest.next && <p style="margin:0">Próximo: <b>{rest.next.when}</b>, {rest.next.what}.</p>}
        </Card>
      )}
      <PartTabs parts={parts} cur={part?.key} onPick={setPick} />
      {part && <PartView part={part} casa={casa} exById={exById} vmax={v.vmax} logs={v.logs} />}
      {off === 0
        ? <Btn block class="btn-big" onClick={onReg}>Registrar lo que hice hoy</Btn>
        : <Btn block kind="line" onClick={() => { setOff(0); scrollTo(0, 0) }}>Volver a hoy</Btn>}
      <div style="height:8px" />
    </div>
  )
}

const cap = (t) => t[0].toUpperCase() + t.slice(1)

// La semana completa de un vistazo; al tocar un día se abre lo que toca.
function MiPlan({ v, plan, exById, pdfTo, ti }) {
  const casa = plan.sections?.casa
  const [d, setD] = useState(null)
  const [pick, setPick] = useState('')
  if (!casa?.on || !casa.items?.length) return <div class="stack mt"><Card><p>Tus sesiones son presenciales con el equipo.</p></Card></div>
  const go = (x) => { setD(x); setPick(''); scrollTo(0, 0) }
  if (d !== null) {
    const parts = partsOf(onDay(casa, d))
    const part = parts.find((p) => p.key === pick) || parts[0]
    return (
      <div class="stack" style="padding-top:22px">
        <div class="row"><Btn kind="line" class="btn-sm" onClick={() => go(null)}>‹ Semana</Btn><h2 style="margin:0">{cap(DAY_NAMES[d])}</h2></div>
        <PartTabs parts={parts} cur={part.key} onPick={setPick} />
        <PartView part={part} casa={casa} exById={exById} vmax={v.vmax} logs={v.logs} week={false} />
        <div style="height:8px" />
      </div>
    )
  }
  return (
    <div class="stack" style="padding-top:22px">
      <WeekList casa={casa} ti={ti} onPick={go} />
      <Btn block kind="line" onClick={() => nav(pdfTo)}>Descargar PDF</Btn>
      <div style="height:8px" />
    </div>
  )
}

function Cuidados({ care, signs, alarm, contacts }) {
  return (
    <div class="stack mt">
      <Card>
        <div class="row-sb"><h2>Cuidados</h2><SpeakBtn text={lines(care).join('. ')} /></div>
        <ul>{lines(care).map((l) => <li>{capSentences(l)}</li>)}</ul>
      </Card>
      <Card style="border:2px solid var(--red)">
        <div class="row-sb"><h2 class="red">Señales de alarma</h2><SpeakBtn text={`Señales de alarma. ${lines(signs).join('. ')}. Qué hacer. ${lines(alarm).join('. ')}`} /></div>
        <ul>{lines(signs).map((l) => <li>{capSentences(l)}</li>)}</ul>
        <h3>Qué hacer</h3>
        <ol class="alarm-steps">{lines(alarm).map((l) => <li>{capSentences(l)}</li>)}</ol>
        <a class="btn btn-alarm btn-block btn-big" href="tel:911">Llamar al 911</a>
      </Card>
      {contacts.length > 0 && (
        <Card>
          <h2>Contactos del equipo</h2>
          {contacts.map((c) => <p><b>{c.name}</b><br /><a href={`tel:${String(c.phone).replace(/[^\d+]/g, '')}`}>{c.phone}</a></p>)}
        </Card>
      )}
    </div>
  )
}

export function Alarma({ text, contacts, onClose }) {
  useEffect(() => { speak(`Qué hacer ahora. ${lines(text).join('. ')}`) }, [])
  return (
    <div class="alarm-screen" role="alertdialog">
      <div class="alarm-top"><h1>Qué hacer ahora</h1></div>
      <div class="wrap-narrow">
        <ol class="alarm-steps">{lines(text).map((l) => <li>{capSentences(l)}</li>)}</ol>
        <a class="btn btn-alarm btn-block btn-big" href="tel:911">Llamar al 911</a>
        {contacts.map((c) => <a class="btn btn-line btn-block mt" href={`tel:${String(c.phone).replace(/[^\d+]/g, '')}`}>Llamar a {c.name}</a>)}
        <div class="row mt"><SpeakBtn text={`Qué hacer ahora. ${lines(text).join('. ')}`} label="Escuchar de nuevo" /></div>
        <Btn kind="line" block class="mt" onClick={onClose}>Cerrar</Btn>
        <p class="small muted mt">El equipo ve este aviso cuando revisa la app. No es una llamada de emergencia.</p>
      </div>
    </div>
  )
}

function question(item) {
  const step = item.ladder?.[item.step]
  if (step?.k === 'continuo') return 'al terminar la parte principal'
  if (step?.k === 'HIIT') return 'al terminar la última serie'
  return 'al terminar el último bloque rápido'
}

function Registro({ v, plan, exById, token, onClose, onSaved, ti, preview }) {
  const casa = plan.sections.casa
  // Los ejercicios de la otra rutina quedan aparte, para no registrarlos por error.
  const [other, setOther] = useState(false)
  const offToday = (it) => { const d = itemDays(casa, it); return !!(it.rut || it.blk) && d.length > 0 && !d.includes(ti) }
  const hasOther = casa.items.some(offToday)
  const gs = planGroups(casa.items.filter((it) => other || !offToday(it)))
  const [did, setDid] = useState({})
  const [items, setItems] = useState({})
  const [sym, setSym] = useState([])
  const [obs, setObs] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (id, k, val) => setItems((s) => ({ ...s, [id]: { ...(s[id] || {}), [k]: val } }))

  const save = async () => {
    if (preview) { toast(PREVIEW_MSG); onClose(); return }
    const out = {}
    for (const { key, items: its } of gs) {
      if (!did[key]) continue
      for (const it of its) {
        const k = it.type
        const e = items[it.id] || {}
        if (k === 'aerobico') out[it.id] = { step: it.step, bd: e.bd ?? null, bm: e.bm ?? null, fcmax: e.fcmax || null, spo2: e.spo2 || null }
        else if (k === 'fuerza' || k === 'funcional') { if (e.skip) continue; out[it.id] = { step: it.step, rir: e.rir ?? null } }
        else out[it.id] = { done: true, cx: e.cx ?? null }
      }
    }
    if (!Object.keys(out).length && !sym.length && !obs.trim()) { toast('Marcá al menos una actividad.'); return }
    setBusy(true)
    try {
      await api.patientLog(token, { section: 'casa', kind: 'sesion', date: todayISO(), data: { items: out, symptoms: sym, obs: obs.trim().slice(0, 200) } })
      onSaved(sym.some((s) => SYMPTOMS.find((x) => x.id === s)?.alarm))
    } catch (e) { toast('No se pudo guardar. Revisá la conexión.'); setBusy(false) }
  }

  return (
    <Sheet title="Registrar hoy" onClose={onClose} footer={<><Btn kind="line" onClick={onClose}>Cancelar</Btn><Btn disabled={busy} onClick={save}>Guardar</Btn></>}>
      <p class="muted small">Todo es opcional. Marcá lo que hiciste.</p>
      {hasOther && <button type="button" class="link-btn" onClick={() => setOther(!other)}>{other ? 'Ver solo la rutina de hoy' : 'Hice la rutina de otro día'}</button>}
      {gs.map(({ key, label, items: its }) => (
        <Card class="card-tight">
          <div class="toggle-card" onClick={() => setDid((d) => ({ ...d, [key]: !d[key] }))}>
            <b>{label}</b>
            <button type="button" class={`switch ${did[key] ? 'on' : ''}`} aria-label={`Hice ${label}`} />
          </div>
          {did[key] && its.map((it) => {
            const k = it.type
            const e = items[it.id] || {}
            if (k === 'aerobico') {
              const range = it.borg || casa.borg
              return (
                <div class="reg-block">
                  <div class="reg-q">Borg disnea: ¿cuánto te faltaba el aire {question(it)}?</div>
                  <BorgPicker value={e.bd} onChange={(x) => set(it.id, 'bd', x)} range={range} />
                  <div class="reg-q">Borg fatiga de miembros inferiores: ¿qué tan cansadas sentías las piernas?</div>
                  <BorgPicker value={e.bm} onChange={(x) => set(it.id, 'bm', x)} range={range} />
                  <details class="mt">
                    <summary class="link-btn">Si te tomaste los valores</summary>
                    <div class="grid2 mt">
                      <label class="field"><span class="field-label">FC más alta</span><Num value={e.fcmax} onInput={(x) => set(it.id, 'fcmax', x)} /></label>
                      <label class="field"><span class="field-label">Saturación más baja (%)</span><Num value={e.spo2} onInput={(x) => set(it.id, 'spo2', x)} /></label>
                    </div>
                  </details>
                </div>
              )
            }
            if (k === 'fuerza' || k === 'funcional') {
              const { name } = exInfo(it, exById)
              return (
                <div class="reg-block">
                  <b>{name}</b> <span class="muted small">{itemDose(it, v.vmax)}</span>
                  <div class="reg-q" style="font-weight:500">En la última serie, ¿cuántas más podías hacer?</div>
                  <Choice value={e.rir} onChange={(x) => set(it.id, 'rir', x)} options={[{ v: 0, l: '0' }, { v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3 o más' }]} />
                </div>
              )
            }
            return (
              <div class="reg-block">
                <b>{exInfo(it, exById).name}</b>
                <div class="reg-q" style="font-weight:500">¿Qué tan difícil fue? (0 = nada, 10 = muchísimo)</div>
                <Scale10 value={e.cx} onChange={(x) => set(it.id, 'cx', x)} />
              </div>
            )
          })}
        </Card>
      ))}
      <Card class="card-tight">
        <b>¿Sentiste algo de esto?</b>
        <div class="chips mt">
          {SYMPTOMS.map((s) => {
            const on = sym.includes(s.id)
            return <button type="button" class={`chip ${on ? 'on' : ''} ${s.alarm ? 'alarm' : ''}`} onClick={() => setSym((x) => (on ? x.filter((y) => y !== s.id) : [...x, s.id]))}>{s.label}</button>
          })}
        </div>
      </Card>
      <Card class="card-tight">
        <b>Comentario para el equipo</b>
        <Area value={obs} onInput={setObs} rows={2} maxLength={200} placeholder="Opcional" />
        <div class="small muted">{obs.length}/200</div>
      </Card>
    </Sheet>
  )
}
