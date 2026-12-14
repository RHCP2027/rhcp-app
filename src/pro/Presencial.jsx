import { useState } from 'preact/hooks'
import { api } from '../lib/api.js'
import { SYMPTOMS, MODALITIES } from '../lib/defaults.js'
import { evaluateItem, aerobicStepText, strengthDose, classify, num, todayISO, simpleDose } from '../lib/engine.js'
import { Btn, Card, Field, Input, Num, Area, BorgSelect, Choice, Scale10, Empty, toast } from '../ui/ui.jsx'
import { exNamer } from './Patients.jsx'

const blank = () => ({ bd: null, bm: null, fc: '', spo2: '' })

export function Presencial({ p, logs, lib, onSaved, save }) {
  const sec = p.plan.sections.presencial
  const name = exNamer(lib)
  const vmax = p.ficha?.vmax
  const fcMax = num(p.ficha?.fcmaxTrabajo)
  const aero = sec.items.filter((i) => i.type === 'aerobico')
  const str = sec.items.filter((i) => i.type === 'fuerza' || i.type === 'funcional')
  const rest = sec.items.filter((i) => !['aerobico', 'fuerza', 'funcional'].includes(i.type))
  const [date, setDate] = useState(todayISO())
  const [basal, setBasal] = useState({ spo2: '', fc: '', ta: '', o2: p.ficha?.o2?.usa ? p.ficha.o2.reposo : '' })
  const [fin, setFin] = useState({ spo2: '', fc: '', ta: '' })
  const [blocks, setBlocks] = useState(() => Object.fromEntries(aero.map((it) => {
    const st = it.ladder?.[it.step]
    const n = st?.k === 'continuo' ? 1 : st?.k === 'HIIT' ? (st.sets || 1) : (st?.reps || 1)
    return [it.id, Array.from({ length: Math.min(n, 12) }, blank)]
  })))
  const [vals, setVals] = useState({})
  const [sym, setSym] = useState([])
  const [obs, setObs] = useState('')
  const [busy, setBusy] = useState(false)
  const setB = (id, i, k, v) => setBlocks((b) => { const y = { ...b, [id]: b[id].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }; return y })
  const setV = (id, k, v) => setVals((s) => ({ ...s, [id]: { ...(s[id] || {}), [k]: v } }))

  if (!sec.on || !sec.items.length) return <Card><Empty>La sección presencial no está activa o no tiene ejercicios. Armala en la pestaña Plan.</Empty></Card>

  const submit = async () => {
    const items = {}
    for (const it of aero) {
      const bl = blocks[it.id].filter((b) => b.bd !== null || b.bm !== null || num(b.fc) || num(b.spo2))
      if (!bl.length) continue
      const last = bl[bl.length - 1]
      items[it.id] = { step: it.step, blocks: bl, bd: last.bd, bm: last.bm }
    }
    for (const it of str) { const v = vals[it.id]; if (v?.rir !== undefined && v.rir !== null) items[it.id] = { step: it.step, rir: v.rir } }
    for (const it of rest) { const v = vals[it.id]; if (v?.done) items[it.id] = { done: true, cx: v.cx ?? null } }
    setBusy(true)
    try {
      await api.addLog({ patient_id: p.id, date, section: 'presencial', source: 'profesional', kind: 'sesion', data: { basal, final: fin, items, symptoms: sym, obs: obs.trim() } })
      toast('Sesión guardada'); onSaved()
    } catch (e) { toast(e.message); setBusy(false) }
  }

  return (
    <div class="stack">
      <Card>
        <div class="row-sb"><h3 style="margin:0">Sesión presencial</h3><Input type="date" value={date} onInput={setDate} style="max-width:180px" /></div>
        <p class="small muted">Borg objetivo {sec.borg.join('–')}. Todo es opcional.</p>
        <b>Basal</b>
        <div class="grid4 mt">
          <Field label="SpO2 %"><Num value={basal.spo2} onInput={(v) => setBasal({ ...basal, spo2: v })} /></Field>
          <Field label="FC"><Num value={basal.fc} onInput={(v) => setBasal({ ...basal, fc: v })} /></Field>
          <Field label="TA"><Input value={basal.ta} onInput={(v) => setBasal({ ...basal, ta: v })} placeholder="120/80" /></Field>
          <Field label="O2 L/min"><Num value={basal.o2} onInput={(v) => setBasal({ ...basal, o2: v })} /></Field>
        </div>
      </Card>

      {aero.map((it) => {
        const ev = evaluateItem(it, 'presencial', sec, logs)
        return (
          <Card>
            <div class="row-sb"><b>{MODALITIES[it.modality]} · escalón {it.step + 1}</b>{ev.offer && <span class="badge badge-blue">Apoyo: cumple criterio para avanzar</span>}</div>
            <div class="small">{aerobicStepText(it.ladder[it.step], it.modality, vmax)}</div>
            <div class="tbl-wrap mt">
              <table class="tbl">
                <thead><tr><th>Bloque alto</th><th>Borg D</th><th>Borg MMII</th><th>FC</th><th>SpO2</th><th /></tr></thead>
                <tbody>{blocks[it.id].map((b, i) => {
                  const c = classify(b.bd, b.bm, sec.borg)
                  return (
                    <tr>
                      <td>{i + 1}</td>
                      <td><BorgSelect value={b.bd} onChange={(v) => setB(it.id, i, 'bd', v)} /></td>
                      <td><BorgSelect value={b.bm} onChange={(v) => setB(it.id, i, 'bm', v)} /></td>
                      <td class={fcMax && num(b.fc) > fcMax ? 'red' : ''}><Num value={b.fc} onInput={(v) => setB(it.id, i, 'fc', v)} /></td>
                      <td><Num value={b.spo2} onInput={(v) => setB(it.id, i, 'spo2', v)} /></td>
                      <td>{c === 'bajo' ? <span class="red">↓ bajo</span> : c === 'sobre' ? <span class="red">↑ sobre</span> : c === 'rango' ? <span class="small" style="color:var(--grn)">en rango</span> : ''}</td>
                    </tr>
                  )
                })}</tbody>
              </table>
            </div>
            <Btn small kind="ghost" class="mt" onClick={() => setBlocks((x) => ({ ...x, [it.id]: [...x[it.id], blank()] }))}>+ Bloque</Btn>
          </Card>
        )
      })}

      {str.length > 0 && (
        <Card>
          <b>Fuerza y funcionales: repeticiones que le sobraban en la última serie</b>
          {str.map((it) => {
            const ev = evaluateItem(it, 'presencial', sec, logs)
            return (
              <div class="reg-block">
                <div class="row-sb"><span><b>{name(it.exId)}</b> <span class="small muted">{strengthDose(it).text}</span></span>{ev.offer && <span class="badge badge-blue">Cumple "2 por 2"</span>}</div>
                <div class="mt"><Choice value={vals[it.id]?.rir} onChange={(v) => setV(it.id, 'rir', v)} options={[{ v: 0, l: '0' }, { v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3+' }]} /></div>
              </div>
            )
          })}
        </Card>
      )}

      {rest.length > 0 && (
        <Card>
          <b>Equilibrio, flexibilidad y respiratorios</b>
          {rest.map((it) => (
            <div class="reg-block">
              <label class="check"><input type="checkbox" checked={!!vals[it.id]?.done} onChange={(e) => setV(it.id, 'done', e.currentTarget.checked)} /><span><b>{name(it.exId) || it.name}</b> <span class="small muted">{simpleDose(it)}</span></span></label>
              {vals[it.id]?.done && <><div class="small muted">Complejidad 0–10</div><Scale10 value={vals[it.id]?.cx} onChange={(v) => setV(it.id, 'cx', v)} /></>}
            </div>
          ))}
        </Card>
      )}

      <Card>
        <b>Final</b>
        <div class="grid3 mt">
          <Field label="SpO2 %"><Num value={fin.spo2} onInput={(v) => setFin({ ...fin, spo2: v })} /></Field>
          <Field label="FC"><Num value={fin.fc} onInput={(v) => setFin({ ...fin, fc: v })} /></Field>
          <Field label="TA"><Input value={fin.ta} onInput={(v) => setFin({ ...fin, ta: v })} placeholder="120/80" /></Field>
        </div>
        <div class="chips mt">
          {SYMPTOMS.map((s) => {
            const on = sym.includes(s.id)
            return <button type="button" class={`chip ${on ? 'on' : ''} ${s.alarm ? 'alarm' : ''}`} onClick={() => setSym((x) => (on ? x.filter((y) => y !== s.id) : [...x, s.id]))}>{s.label}</button>
          })}
        </div>
        <Field label="Observaciones" class="mt"><Area value={obs} onInput={setObs} rows={2} /></Field>
      </Card>

      <div class="sticky-save"><Btn disabled={busy} onClick={submit}>Guardar sesión</Btn></div>
    </div>
  )
}
