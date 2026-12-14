import { useEffect, useState } from 'preact/hooks'
import { api, MODE } from '../lib/api.js'
import { DEFAULT_CARE, DEFAULT_ALARM, DEFAULT_SIGNS } from '../lib/defaults.js'
import { todayISO } from '../lib/engine.js'
import { Btn, Card, Field, Input, Area, Check, Empty, toast } from '../ui/ui.jsx'

export function Settings({ me, settings, onSettings }) {
  const [s, setS] = useState({ care: '', signs: '', alarm: '', contacts: [], ...settings })
  const [team, setTeam] = useState(null)
  const [nm, setNm] = useState({ email: '', name: '', is_admin: false })
  useEffect(() => { api.listTeam().then(setTeam).catch(() => setTeam([])) }, [])

  const download = (name, text, type) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type }))
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const backup = async () => {
    const d = await api.exportAll()
    download(`respaldo-rhcp-${todayISO()}.json`, JSON.stringify(d, null, 1), 'application/json')
    const head = ['paciente', 'fecha', 'seccion', 'origen', 'tipo', 'datos']
    const pn = Object.fromEntries(d.patients.map((p) => [p.id, `${p.last_name || ''} ${p.first_name}`.trim()]))
    const esc = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`
    const csv = [head.join(','), ...d.logs.map((l) => [pn[l.patient_id], l.date, l.section, l.source, l.kind, JSON.stringify(l.data)].map(esc).join(','))].join('\n')
    download(`registros-rhcp-${todayISO()}.csv`, '﻿' + csv, 'text/csv')
    toast('Respaldo descargado. Subilo a la carpeta del Drive del programa.')
  }

  return (
    <div class="wrap stack">
      <h1>Ajustes</h1>
      <Card class="stack">
        <h3>Textos del programa</h3>
        <p class="small muted">Se usan en todos los planes que no tengan un texto propio.</p>
        <Field label="Cuidados" hint="Una indicación por línea."><Area value={s.care} onInput={(v) => setS({ ...s, care: v })} rows={4} placeholder={DEFAULT_CARE} /></Field>
        <Field label="Señales de alarma" hint="Una por línea."><Area value={s.signs} onInput={(v) => setS({ ...s, signs: v })} rows={5} placeholder={DEFAULT_SIGNS} /></Field>
        <Field label="Qué hacer ante dolor de pecho o mareo" hint="Un paso por línea."><Area value={s.alarm} onInput={(v) => setS({ ...s, alarm: v })} rows={4} placeholder={DEFAULT_ALARM} /></Field>
        <div>
          <div class="row-sb"><span class="field-label">Contactos del programa</span><Btn small kind="ghost" onClick={() => setS({ ...s, contacts: [...(s.contacts || []), { name: '', phone: '' }] })}>+ Contacto</Btn></div>
          {(s.contacts || []).map((c, i) => (
            <div class="row mt">
              <Input value={c.name} placeholder="Nombre" onInput={(v) => { const cs = [...s.contacts]; cs[i] = { ...c, name: v }; setS({ ...s, contacts: cs }) }} style="flex:1" />
              <Input value={c.phone} placeholder="Teléfono" onInput={(v) => { const cs = [...s.contacts]; cs[i] = { ...c, phone: v }; setS({ ...s, contacts: cs }) }} style="flex:1" />
              <button type="button" class="icon-btn" onClick={() => setS({ ...s, contacts: s.contacts.filter((_, j) => j !== i) })}>✕</button>
            </div>
          ))}
        </div>
        <div><Btn onClick={async () => { try { await api.saveSettings(s); onSettings(s); toast('Ajustes guardados') } catch (e) { toast(e.message) } }}>Guardar</Btn></div>
      </Card>

      <Card class="stack">
        <h3>Equipo</h3>
        <p class="small muted">Solo las personas de esta lista pueden ver pacientes. Cada una crea su usuario con su email desde la pantalla de ingreso.</p>
        {!team ? <Empty>Cargando…</Empty> : (
          <table class="tbl">
            <thead><tr><th>Email</th><th>Nombre</th><th>Administrador</th><th /></tr></thead>
            <tbody>{team.map((m) => (
              <tr><td>{m.email}</td><td>{m.name}</td><td>{m.is_admin ? 'Sí' : 'No'}</td>
                <td>{me.is_admin && m.email !== me.email && <button type="button" class="icon-btn" onClick={async () => { if (confirm(`¿Quitar a ${m.email}?`)) { await api.removeTeam(m.email); setTeam(await api.listTeam()) } }}>✕</button>}</td></tr>
            ))}</tbody>
          </table>
        )}
        {me.is_admin ? (
          <div class="row">
            <Input value={nm.email} onInput={(v) => setNm({ ...nm, email: v })} placeholder="email@ejemplo.com" type="email" style="flex:2;min-width:200px" />
            <Input value={nm.name} onInput={(v) => setNm({ ...nm, name: v })} placeholder="Nombre" style="flex:1;min-width:140px" />
            <Check checked={nm.is_admin} onChange={(v) => setNm({ ...nm, is_admin: v })} label="Admin" />
            <Btn small disabled={!nm.email.includes('@')} onClick={async () => { try { await api.saveTeam({ ...nm, active: true }); setNm({ email: '', name: '', is_admin: false }); setTeam(await api.listTeam()); toast('Agregado') } catch (e) { toast(e.message) } }}>Agregar</Btn>
          </div>
        ) : <p class="small muted">Solo un administrador puede sumar personas.</p>}
      </Card>

      <Card class="stack">
        <h3>Respaldo</h3>
        <p class="small muted">Descarga todos los datos (JSON) y los registros (CSV para planilla). Guardalos en el Drive del programa.</p>
        <div><Btn kind="ghost" onClick={backup}>Descargar respaldo</Btn></div>
        {MODE === 'demo' && <div><Btn kind="danger" small onClick={async () => { if (confirm('¿Volver a los datos de ejemplo?')) { await api.resetDemo(); location.reload() } }}>Volver a los datos de ejemplo</Btn></div>}
      </Card>
    </div>
  )
}
