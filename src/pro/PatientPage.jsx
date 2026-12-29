import { useEffect, useState } from 'preact/hooks'
import QRCode from 'qrcode'
import { api } from '../lib/api.js'
import { SECTIONS, SYMPTOMS, newToken, DEFAULT_CARE, DEFAULT_ALARM, DEFAULT_SIGNS } from '../lib/defaults.js'
import { patientAlerts, evaluateItem, itemStepLabel, classify, fmtDate, num, todayISO, todayIdx, bikeLoadMissing, BIKE_LOAD_NOTICE } from '../lib/engine.js'
import { Btn, Card, Loading, Tabs, Empty, nav, toast } from '../ui/ui.jsx'
import { exNamer } from './Patients.jsx'
import { Ficha } from './Ficha.jsx'
import { PlanEditor } from './PlanEditor.jsx'
import { Presencial } from './Presencial.jsx'
import { PatientScreens } from '../patient/PatientApp.jsx'
import { PrintPlan } from '../patient/PrintPlan.jsx'

export const linkFor = (token) => `${location.origin}${location.pathname}#/p/${token}`

export function PatientPage({ id, tab, me, lib, settings, reloadLib }) {
  const [p, setP] = useState(null)
  const [logs, setLogs] = useState([])
  const load = async () => {
    try { const [pp, ll] = await Promise.all([api.getPatient(id), api.listLogs(id)]); setP(pp); setLogs(ll) } catch (e) { toast(e.message) }
  }
  useEffect(() => { setP(null); setLogs([]); load() }, [id])
  if (!p || p.id !== id) return <Loading />

  const save = async (patch, msg = 'Guardado') => {
    try { const np = await api.savePatient({ ...p, ...patch }); setP(np); toast(msg); return np } catch (e) { toast(`No se pudo guardar: ${e.message}`) }
  }
  const exById = Object.fromEntries(lib.map((e) => [e.id, e]))
  const setTab = (t) => nav(`#/paciente/${id}/${t}`)

  if (tab === 'ver') return <Preview p={p} logs={logs} lib={lib} settings={settings} reloadLib={reloadLib} />

  if (tab === 'pdf') {
    return <PrintPlan name={p.first_name} plan={p.plan} exById={exById} vmax={p.ficha?.vmax}
      care={p.plan.care || settings.care || DEFAULT_CARE} signs={p.plan.signs || settings.signs || DEFAULT_SIGNS} alarm={p.plan.alarm || settings.alarm || DEFAULT_ALARM}
      contacts={p.plan.contacts?.length ? p.plan.contacts : settings.contacts || []} back={`#/paciente/${id}`} />
  }

  const full = `${p.first_name} ${p.last_name}`.trim()
  const archive = async () => {
    if (!confirm(`¿Archivar a ${full}? Sale de la lista de pacientes y se desactiva su link. El plan y los registros se conservan. Se puede restaurar.`)) return
    if (await save({ archived: true, link_active: false }, 'Paciente archivado')) nav('#/pacientes')
  }
  const restore = async () => {
    if (!confirm(`¿Restaurar a ${full}? Vuelve a la lista. El link sigue desactivado: si hace falta, activalo en Resumen.`)) return
    await save({ archived: false }, 'Paciente restaurado')
  }
  const remove = async () => {
    if (!confirm(`¿Eliminar a ${full}? Se borran la ficha, el plan y todos sus registros. No se puede deshacer.`)) return
    const typed = prompt(`Para confirmar, escribí el apellido del paciente: ${p.last_name || p.first_name}`)
    if (typed === null) return
    if (typed.trim().toLowerCase() !== (p.last_name || p.first_name).trim().toLowerCase()) { toast('El apellido no coincide. No se eliminó.'); return }
    try { await api.deletePatient(p.id); toast('Paciente eliminado'); nav('#/pacientes') } catch (e) { toast(`No se pudo eliminar: ${e.message}`) }
  }
  const phone = String(p.ficha?.phone || '').replace(/\D/g, '')
  return (
    <div class="wrap">
      <div class="row-sb mb">
        <div>
          <h1 style="margin:0">{p.first_name} {p.last_name}</h1>
          <div class="muted small">{p.ficha?.age ? `${p.ficha.age} años · ` : ''}{p.ficha?.motivo || 'Sin motivo de ingreso'}</div>
        </div>
        <div class="row">
          {phone && <a class="btn btn-wa btn-sm" href={`https://wa.me/${phone}`} target="_blank" rel="noopener">WhatsApp</a>}
          <Btn small onClick={() => nav(`#/paciente/${id}/ver`)}>Ver como paciente</Btn>
          <Btn kind="line" small onClick={() => nav(`#/paciente/${id}/pdf`)}>PDF</Btn>
          {!p.archived && <Btn kind="line" small onClick={archive}>Archivar</Btn>}
          {me.is_admin && <Btn kind="danger" small onClick={remove}>Eliminar</Btn>}
        </div>
      </div>
      {p.archived && (
        <div class="card mb row-sb" style="background:#fff7e0">
          <div><b>Paciente archivado.</b> <span class="small">No aparece en la lista y su link no funciona. Los datos se conservan.</span></div>
          <Btn small onClick={restore}>Restaurar</Btn>
        </div>
      )}
      <Tabs tabs={{ resumen: 'Resumen', plan: 'Plan', ficha: 'Ficha', presencial: 'Sesión presencial' }} value={tab} onChange={setTab} />
      <div class="mt" key={p.id}>
        {tab === 'resumen' && <Resumen p={p} logs={logs} lib={lib} me={me} save={save} reload={load} />}
        {tab === 'plan' && <PlanEditor p={p} lib={lib} settings={settings} save={save} />}
        {tab === 'ficha' && <Ficha p={p} lib={lib} save={save} />}
        {tab === 'presencial' && <Presencial p={p} logs={logs} lib={lib} onSaved={async () => { await load(); setTab('resumen') }} save={save} />}
      </div>
    </div>
  )
}

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function Preview({ p, logs, lib, settings, reloadLib }) {
  const [day, setDay] = useState(todayIdx())
  useEffect(() => { reloadLib() }, [])
  const v = { id: p.id, first_name: p.first_name, plan: p.plan, vmax: p.ficha?.vmax, logs, exercises: lib, settings }
  return (
    <div class="wrap">
      <div class="row-sb mb">
        <div><b>Vista del paciente</b><div class="small muted">Es una vista previa. No guarda nada.</div></div>
        <Btn kind="line" small onClick={() => nav(`#/paciente/${p.id}`)}>Volver</Btn>
      </div>
      <div class="chips mb">
        {DAYS.map((d, i) => <button type="button" class={`chip ${day === i ? 'on' : ''}`} onClick={() => setDay(i)}>{d}{i === todayIdx() ? ' (hoy)' : ''}</button>)}
      </div>
      <div class="phone"><PatientScreens key={day} v={v} load={() => {}} preview={{ day, pdf: `#/paciente/${p.id}/pdf` }} /></div>
    </div>
  )
}

function LinkCard({ p, save }) {
  const [qr, setQr] = useState('')
  const url = p.token ? linkFor(p.token) : ''
  useEffect(() => { if (url) QRCode.toDataURL(url, { margin: 1, width: 360 }).then(setQr); else setQr('') }, [url])
  const consent = p.ficha?.consent?.ok
  if (!consent) {
    return (
      <Card>
        <h3>Link del paciente</h3>
        <p>Sin consentimiento firmado no se genera el link.</p>
        <Btn kind="ghost" onClick={() => nav(`#/paciente/${p.id}/ficha`)}>Ir a la ficha</Btn>
      </Card>
    )
  }
  const bikeNotice = p.plan?.sections?.casa?.on && p.plan.sections.casa.items.some(bikeLoadMissing)
  const notice = bikeNotice && <p class="small" style="color:var(--amb);margin:0 0 8px"><b>Bici.</b> {BIKE_LOAD_NOTICE}</p>
  if (!p.token) {
    return (
      <Card>
        <h3>Link del paciente</h3>
        {notice}
        <Btn onClick={() => save({ token: newToken(), link_active: true, link_since: new Date().toISOString() }, 'Link generado')}>Generar link</Btn>
      </Card>
    )
  }
  const phone = String(p.ficha?.phone || '').replace(/\D/g, '')
  const text = `Hola ${p.first_name}. Este es tu plan de ejercicios del programa RHCP: ${url}`
  return (
    <Card>
      <div class="row-sb"><h3 style="margin:0">Link del paciente</h3>{p.link_active ? <span class="badge badge-grn">Activo</span> : <span class="badge badge-red">Desactivado</span>}</div>
      <div class="row mt" style="align-items:flex-start">
        {qr && p.link_active && <img class="qr" src={qr} alt="Código QR del link" />}
        <div class="stack" style="flex:1;min-width:220px">
          {notice}
          <div class="linkbox">{url}</div>
          <div class="row">
            <Btn small kind="ghost" onClick={async () => { await navigator.clipboard?.writeText(url); toast('Link copiado') }}>Copiar</Btn>
            <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`}>Enviar por WhatsApp</a>
            <a class="btn btn-line btn-sm" href={url} target="_blank" rel="noopener">Abrir el link</a>
          </div>
          <div class="row">
            {p.link_active
              ? <Btn small kind="danger" onClick={() => save({ link_active: false }, 'Link desactivado')}>Desactivar</Btn>
              : <Btn small kind="ghost" onClick={() => save({ link_active: true }, 'Link activado')}>Activar</Btn>}
            <Btn small kind="line" onClick={() => { if (confirm('El link anterior deja de funcionar. ¿Generar uno nuevo?')) save({ token: newToken(), link_active: true }, 'Link nuevo generado') }}>Generar uno nuevo</Btn>
          </div>
        </div>
      </div>
    </Card>
  )
}

function Resumen({ p, logs, lib, me, save, reload }) {
  const name = exNamer(lib)
  const alerts = patientAlerts(p, logs, name)
  const plan = p.plan
  const advance = async (sk, itemId) => {
    const np = JSON.parse(JSON.stringify(plan))
    const it = np.sections[sk].items.find((i) => i.id === itemId)
    if (it.step < it.ladder.length - 1) it.step += 1
    await save({ plan: np }, 'Escalón actualizado')
    await api.addLog({ patient_id: p.id, date: todayISO(), section: sk, source: 'profesional', kind: 'oferta', data: { itemId, from: it.step - 1, to: it.step, choice: 'avanzar', by: me.email }, reviewed_at: new Date().toISOString(), reviewed_by: me.email })
    reload()
  }
  return (
    <div class="stack">
      <Card>
        <div class="row-sb"><h3 style="margin:0">Avisos</h3>
          {alerts.some((a) => a.logId) && <Btn small kind="ghost" onClick={async () => { await api.reviewLogs(p.id, me.email); toast('Avisos marcados como vistos'); reload() }}>Marcar como vistos</Btn>}
        </div>
        <div class="mt">
          {alerts.map((a) => (
            <div class={`alert alert-${a.p}`}>
              <div style="flex:1"><b>{a.kind}.</b> {a.text}</div>
              {a.itemId && <Btn small onClick={() => advance(a.section, a.itemId)}>Avanzar escalón</Btn>}
            </div>
          ))}
          {!alerts.length && <Empty>Sin avisos.</Empty>}
        </div>
      </Card>
      <LinkCard p={p} save={save} />
      <Card>
        <h3>Escalón actual</h3>
        {['casa', 'presencial'].filter((k) => plan.sections[k].on && plan.sections[k].items.length).map((k) => (
          <div class="mt">
            <b>{SECTIONS[k]}</b> <span class="muted small">Borg {plan.sections[k].borg.join('–')}</span>
            <ul style="margin:6px 0">
              {plan.sections[k].items.filter((i) => i.ladder).map((it) => {
                const ev = evaluateItem(it, k, plan.sections[k], logs)
                return <li>{it.type === 'aerobico' ? `Aeróbico ${it.modality}` : name(it.exId)}: escalón {it.step + 1} de {it.ladder.length} · {itemStepLabel(it)} {(ev.offer || ev.ready) && <span class="badge badge-blue">Cumple criterio</span>}</li>
              })}
            </ul>
          </div>
        ))}
        {!['casa', 'presencial'].some((k) => plan.sections[k].on && plan.sections[k].items.length) && <Empty>Todavía no tiene plan. Armalo en la pestaña Plan.</Empty>}
      </Card>
      <LogTable p={p} logs={logs} lib={lib} reload={reload} />
    </div>
  )
}

function LogTable({ p, logs, lib, reload }) {
  const name = exNamer(lib)
  const items = {}
  for (const sk of ['casa', 'presencial']) for (const it of p.plan.sections[sk].items) items[it.id] = { it, sk }
  const fcMax = num(p.ficha?.fcmaxTrabajo)
  const rows = logs.filter((l) => l.kind === 'sesion').sort((a, b) => (b.created_at || b.date).localeCompare(a.created_at || a.date))
  return (
    <Card>
      <h3>Registros</h3>
      {!rows.length ? <Empty>Sin registros.</Empty> : (
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Fecha</th><th>Sección</th><th>Aeróbico (D / MMII)</th><th>FC</th><th>SpO2</th><th>Fuerza (sobraban)</th><th>Complejidad</th><th>Síntomas</th><th>Observación</th><th /></tr></thead>
            <tbody>
              {rows.map((l) => {
                const aero = [], fz = [], cx = []
                let fc = [], sp = []
                for (const [id, e] of Object.entries(l.data?.items || {})) {
                  const ref = items[id]
                  const it = ref?.it
                  if (!it) continue
                  if (it.type === 'aerobico') {
                    const range = it.borg || p.plan.sections[ref.sk].borg
                    const c = classify(e.bd, e.bm, range)
                    aero.push(<span class={c && c !== 'rango' ? 'red' : ''}>D{e.bd ?? '–'} / {e.bm ?? '–'}{c === 'bajo' ? ' ↓' : c === 'sobre' ? ' ↑' : ''} </span>)
                    for (const b of e.blocks || []) { if (num(b.fc)) fc.push(num(b.fc)); if (num(b.spo2)) sp.push(num(b.spo2)) }
                    if (num(e.fcmax)) fc.push(num(e.fcmax))
                    if (num(e.spo2)) sp.push(num(e.spo2))
                  } else if (it.type === 'fuerza' || it.type === 'funcional') {
                    if (e.rir !== null && e.rir !== undefined) fz.push(`${name(it.exId)?.split(' ')[0]} ${e.rir >= 3 ? '3+' : e.rir}`)
                  } else if (e.cx !== null && e.cx !== undefined) cx.push(`${name(it.exId)?.split(' ')[0] || it.name} ${e.cx}`)
                }
                const fcTop = fc.length ? Math.max(...fc) : null
                const spLow = sp.length ? Math.min(...sp) : null
                const sy = (l.data?.symptoms || []).map((s) => SYMPTOMS.find((x) => x.id === s)?.label || s)
                return (
                  <tr>
                    <td>{fmtDate(l.date)}</td>
                    <td>{SECTIONS[l.section] || l.section}</td>
                    <td>{aero.length ? aero : '–'}</td>
                    <td class={fcMax && fcTop > fcMax ? 'red' : ''}>{fcTop ?? '–'}</td>
                    <td>{spLow ?? '–'}</td>
                    <td class="wrap">{fz.join(' · ') || '–'}</td>
                    <td class="wrap">{cx.join(' · ') || '–'}</td>
                    <td class="wrap">{sy.length ? <span class={sy.some((s) => /pecho|Mareo/.test(s)) ? 'red' : ''}>{sy.join(', ')}</span> : '–'}</td>
                    <td class="wrap">{l.data?.obs || ''}</td>
                    <td><button type="button" class="icon-btn" title="Borrar registro" onClick={async () => { if (confirm('¿Borrar este registro?')) { await api.deleteLog(l.id); reload() } }}>🗑</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p class="small muted mt">En rojo: Borg fuera del rango (↓ bajo, ↑ sobre) y FC por encima de la FC máxima de trabajo{fcMax ? ` (${fcMax} lpm)` : ''}.</p>
    </Card>
  )
}
