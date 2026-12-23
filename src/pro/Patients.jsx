import { useEffect, useMemo, useState } from 'preact/hooks'
import { api } from '../lib/api.js'
import { emptyPlan, emptyFicha, SECTIONS } from '../lib/defaults.js'
import { patientAlerts, weekSessions, plannedPerWeek, fmtDate } from '../lib/engine.js'
import { Btn, Card, Field, Input, Loading, Sheet, Empty, nav, toast } from '../ui/ui.jsx'

const BADGE = { 1: 'badge-red', 2: 'badge-org', 3: 'badge-amber', 4: 'badge-amber', 5: 'badge-blue', 6: 'badge-gray' }

export function exNamer(lib) {
  const m = Object.fromEntries(lib.map((e) => [e.id, e.name]))
  return (id) => m[id]
}

export function Patients({ me, lib, settings }) {
  const [list, setList] = useState(null)
  const [mine, setMine] = useState(localStorage.getItem('rhcp_mine') === '1')
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [arch, setArch] = useState(null)
  const showArch = async () => {
    if (arch) { setArch(null); return }
    try { setArch(await api.listArchived()) } catch (e) { toast(e.message) }
  }
  useEffect(() => { api.listPatients().then(setList).catch((e) => { toast(e.message); setList([]) }) }, [])
  const name = exNamer(lib)

  const rows = useMemo(() => {
    if (!list) return []
    return list
      .filter((p) => !mine || p.owner_email === me.email)
      .filter((p) => !q || `${p.first_name} ${p.last_name}`.toLowerCase().includes(q.toLowerCase()))
      .map((p) => {
        const alerts = patientAlerts(p, p.logs, name)
        const last = p.logs.filter((l) => l.kind === 'sesion').map((l) => l.date).sort().pop()
        const secs = ['casa', 'presencial'].filter((k) => p.plan?.sections?.[k]?.on && p.plan.sections[k].items?.length)
        return { p, alerts, last, secs, done: weekSessions(p.logs), planned: plannedPerWeek(p.plan) }
      })
      .sort((a, b) => (a.alerts[0]?.p || 9) - (b.alerts[0]?.p || 9) || `${a.p.last_name}`.localeCompare(`${b.p.last_name}`))
  }, [list, mine, q])

  if (!list) return <Loading />
  return (
    <div class="wrap">
      <div class="row-sb mb">
        <h1 style="margin:0">Pacientes</h1>
        <Btn onClick={() => setNuevo(true)}>+ Nuevo paciente</Btn>
      </div>
      <div class="row mb">
        <Input value={q} onInput={setQ} placeholder="Buscar por nombre" style="max-width:280px" />
        <div class="tabs" style="flex:none">
          <button type="button" class={`tab ${!mine ? 'on' : ''}`} onClick={() => { setMine(false); localStorage.setItem('rhcp_mine', '0') }}>Todos</button>
          <button type="button" class={`tab ${mine ? 'on' : ''}`} onClick={() => { setMine(true); localStorage.setItem('rhcp_mine', '1') }}>Mis pacientes</button>
        </div>
      </div>
      <div class="plist">
        <div class="prow prow-h"><span>Paciente</span><span>Sección</span><span>Último registro</span><span>Semana</span><span>Avisos</span></div>
        {rows.map(({ p, alerts, last, secs, done, planned }) => (
          <div class="prow" onClick={() => nav(`#/paciente/${p.id}`)}>
            <div><b>{p.last_name ? `${p.last_name}, ` : ''}{p.first_name}</b>{!p.link_active && <div class="small muted">Sin link activo</div>}</div>
            <div class="small">{secs.map((s) => SECTIONS[s]).join(' + ') || <span class="muted">Sin plan</span>}</div>
            <div class="small">{last ? fmtDate(last) : <span class="muted">–</span>}</div>
            <div class="small">{done} / {planned || '–'}</div>
            <div class="c-alerts row" style="gap:4px">
              {alerts.slice(0, 3).map((a) => <span class={`badge ${BADGE[a.p]}`}>{a.kind}</span>)}
              {alerts.length > 3 && <span class="badge badge-gray">+{alerts.length - 3}</span>}
            </div>
          </div>
        ))}
        {!rows.length && <Empty>No hay pacientes{mine ? ' asignados a vos' : ''}.</Empty>}
      </div>
      <div class="mt">
        <Btn kind="ghost" small onClick={showArch}>{arch ? 'Ocultar archivados' : 'Ver archivados'}</Btn>
        {arch && (
          <div class="plist mt">
            {arch.map((p) => (
              <div class="prow" onClick={() => nav(`#/paciente/${p.id}`)}>
                <div><b>{p.last_name ? `${p.last_name}, ` : ''}{p.first_name}</b></div>
                <div class="small muted">Archivado</div>
              </div>
            ))}
            {!arch.length && <Empty>No hay pacientes archivados.</Empty>}
          </div>
        )}
      </div>
      {nuevo && <NewPatient me={me} settings={settings} onClose={() => setNuevo(false)} />}
    </div>
  )
}

function NewPatient({ me, settings, onClose }) {
  const [f, setF] = useState({ first_name: '', last_name: '' })
  const [busy, setBusy] = useState(false)
  const create = async () => {
    setBusy(true)
    try {
      const plan = emptyPlan()
      plan.contacts = []
      const p = await api.savePatient({ first_name: f.first_name.trim(), last_name: f.last_name.trim(), owner_email: me.email, token: null, link_active: false, archived: false, ficha: emptyFicha(), plan })
      nav(`#/paciente/${p.id}/ficha`)
    } catch (e) { toast(e.message); setBusy(false) }
  }
  return (
    <Sheet title="Nuevo paciente" onClose={onClose} footer={<><Btn kind="line" onClick={onClose}>Cancelar</Btn><Btn disabled={busy || !f.first_name.trim()} onClick={create}>Crear</Btn></>}>
      <div class="stack">
        <Field label="Nombre"><Input value={f.first_name} onInput={(v) => setF({ ...f, first_name: v })} /></Field>
        <Field label="Apellido"><Input value={f.last_name} onInput={(v) => setF({ ...f, last_name: v })} /></Field>
        <p class="small muted">Después completás la ficha y el plan.</p>
      </div>
    </Sheet>
  )
}
