import { useState } from 'preact/hooks'
import { emptyFicha, SEXOS, TI_TIPOS } from '../lib/defaults.js'
import { oneRM } from '../lib/engine.js'
import { Btn, Card, Field, Input, Num, Area, Select, Check, BorgSelect } from '../ui/ui.jsx'
import { exNamer } from './Patients.jsx'

export function Ficha({ p, lib, save }) {
  const [f, setF] = useState(() => ({ ...emptyFicha(), ...(p.ficha || {}) }))
  const [names, setNames] = useState({ first_name: p.first_name, last_name: p.last_name || '' })
  const [dirty, setDirty] = useState(false)
  const set = (path, v) => {
    setDirty(true)
    setF((x) => {
      const y = JSON.parse(JSON.stringify(x)); const ks = path.split('.'); let o = y
      while (ks.length > 1) { const k = ks.shift(); o[k] ||= {}; o = o[k] }
      o[ks[0]] = v; return y
    })
  }
  const ti = { ...emptyFicha().ti, ...(f.ti || {}) }
  const name = exNamer(lib)
  const tests = []
  for (const sk of ['casa', 'presencial']) for (const it of p.plan.sections[sk].items) {
    if ((it.type === 'fuerza' || it.type === 'funcional') && it.test) tests.push(it)
  }
  return (
    <div class="stack">
      <Card class="stack">
        <h3>Datos</h3>
        <div class="grid2">
          <Field label="Nombre"><Input value={names.first_name} onInput={(v) => { setDirty(true); setNames({ ...names, first_name: v }) }} /></Field>
          <Field label="Apellido"><Input value={names.last_name} onInput={(v) => { setDirty(true); setNames({ ...names, last_name: v }) }} /></Field>
          <Field label="Edad"><Num value={f.age} onInput={(v) => set('age', v)} /></Field>
          <Field label="Sexo"><Select value={f.sexo} onChange={(v) => set('sexo', v)} options={SEXOS} /></Field>
          <Field label="Celular (WhatsApp)" hint="Con código de país. Ej.: 5492920123456"><Input type="tel" value={f.phone} onInput={(v) => set('phone', v)} /></Field>
        </div>
        <Field label="Motivo de ingreso"><Area value={f.motivo} onInput={(v) => set('motivo', v)} rows={2} /></Field>
        <Field label="Medicación" hint="Una por línea."><Area value={f.medicacion} onInput={(v) => set('medicacion', v)} rows={2} /></Field>
        <Check checked={f.betabloqueantes} onChange={(v) => set('betabloqueantes', v)} label="Toma betabloqueantes" />
        {f.betabloqueantes && <p class="small muted">Los betabloqueantes bajan la FC. Interpretar la FC junto con el Borg.</p>}
      </Card>

      <Card class="stack">
        <h3>PC6M</h3>
        <div class="grid3">
          <Field label="Metros"><Num value={f.pc6m.m} onInput={(v) => set('pc6m.m', v)} /></Field>
          <Field label="% del predicho"><Num value={f.pc6m.pct} onInput={(v) => set('pc6m.pct', v)} /></Field>
          <Field label="SpO2 mínima (%)"><Num value={f.pc6m.spo2} onInput={(v) => set('pc6m.spo2', v)} /></Field>
          <Field label="Borg final disnea"><BorgSelect value={f.pc6m.bd} onChange={(v) => set('pc6m.bd', v)} /></Field>
          <Field label="Borg final MMII"><BorgSelect value={f.pc6m.bm} onChange={(v) => set('pc6m.bm', v)} /></Field>
          <Field label="FC (lpm)"><Num value={f.pc6m.fc} onInput={(v) => set('pc6m.fc', v)} /></Field>
        </div>
      </Card>

      <Card class="stack">
        <h3>Ergometría</h3>
        <div class="grid3">
          <Field label="METs"><Num value={f.ergo.mets} onInput={(v) => set('ergo.mets', v)} /></Field>
          <Field label="FC pico (lpm)"><Num value={f.ergo.fcpico} onInput={(v) => set('ergo.fcpico', v)} /></Field>
          <div style="align-self:end"><Check checked={f.ergo.sintomas} onChange={(v) => set('ergo.sintomas', v)} label="Síntomas" /></div>
        </div>
        {f.ergo.sintomas && <Field label="Detalle de síntomas"><Input value={f.ergo.detalle} onInput={(v) => set('ergo.detalle', v)} /></Field>}
      </Card>

      <Card class="stack">
        <h3>Referencias para planificar</h3>
        <div class="grid2">
          <Field label="FC máxima de trabajo (lpm)" hint="Se marca en rojo si un registro la supera."><Num value={f.fcmaxTrabajo} onInput={(v) => set('fcmaxTrabajo', v)} /></Field>
        </div>
        <b class="mt">Test incremental</b>
        <div class="grid3">
          <Field label="Tipo de test"><Select value={ti.tipo} onChange={(v) => set('ti.tipo', v)} options={TI_TIPOS} /></Field>
          {ti.tipo === 'cinta' && <Field label="Velocidad máxima (km/h)" hint="Base del % en cinta."><Num value={f.vmax} onInput={(v) => set('vmax', v)} /></Field>}
          {ti.tipo === 'bici' && <>
            <Field label="Nivel máximo"><Num value={ti.nivel} onInput={(v) => set('ti.nivel', v)} /></Field>
            <Field label="RPM" hint="Vueltas de pedal por minuto."><Num value={ti.rpm} onInput={(v) => set('ti.rpm', v)} /></Field>
          </>}
          {ti.tipo === 'shuttle' && <>
            <Field label="Metros"><Num value={ti.metros} onInput={(v) => set('ti.metros', v)} /></Field>
            <Field label="Velocidad del último nivel (km/h)"><Num value={ti.vel} onInput={(v) => set('ti.vel', v)} /></Field>
          </>}
        </div>
        <div class="grid3">
          <Field label="Borg final disnea"><BorgSelect value={ti.bd} onChange={(v) => set('ti.bd', v)} /></Field>
          <Field label="Borg final MMII"><BorgSelect value={ti.bm} onChange={(v) => set('ti.bm', v)} /></Field>
          <Field label="FC final (lpm)"><Num value={ti.fc} onInput={(v) => set('ti.fc', v)} /></Field>
        </div>
        <b class="mt">Entrenamiento definido</b>
        <div class="grid3">
          <Field label="Método"><Input value={f.entrenamiento.metodo} onInput={(v) => set('entrenamiento.metodo', v)} /></Field>
          <Field label="%"><Input value={f.entrenamiento.pct} onInput={(v) => set('entrenamiento.pct', v)} /></Field>
          <Field label="Valores"><Input value={f.entrenamiento.valores} onInput={(v) => set('entrenamiento.valores', v)} /></Field>
        </div>
      </Card>

      <Card class="stack">
        <h3>Fuerza: test submáximo</h3>
        {tests.length ? (
          <table class="tbl">
            <thead><tr><th>Ejercicio</th><th>Test</th><th>1RM estimado</th></tr></thead>
            <tbody>{tests.map((it) => (
              <tr><td>{name(it.exId)}</td>
                <td>{it.modo === 'kg' ? `${it.test.kg || '–'} kg × ${it.test.reps || '–'}` : it.modo === 'seg' ? `${it.test.max || '–'} s máx.` : `${it.test.max || '–'} ${it.modo === 'pasos' ? 'pasos' : 'rep.'} máx.`}</td>
                <td>{it.modo === 'kg' && oneRM(it.test.kg, it.test.reps) ? `${Math.round(oneRM(it.test.kg, it.test.reps))} kg` : '–'}</td></tr>
            ))}</tbody>
          </table>
        ) : <p class="muted small">El test se carga en cada ejercicio del plan.</p>}
      </Card>

      <Card class="stack">
        <h3>O2 suplementario</h3>
        <Check checked={f.o2.usa} onChange={(v) => set('o2.usa', v)} label="Usa O2 suplementario" />
        {f.o2.usa && <div class="grid2">
          <Field label="Reposo (L/min)"><Num value={f.o2.reposo} onInput={(v) => set('o2.reposo', v)} /></Field>
          <Field label="Esfuerzo (L/min)"><Num value={f.o2.esfuerzo} onInput={(v) => set('o2.esfuerzo', v)} /></Field>
        </div>}
      </Card>

      <Card class="stack">
        <h3>Consentimiento</h3>
        <Check checked={f.consent.ok} onChange={(v) => set('consent.ok', v)} label="Consentimiento informado firmado (Ley 25.326)" />
        {f.consent.ok && <Field label="Fecha"><Input type="date" value={f.consent.fecha} onInput={(v) => set('consent.fecha', v)} /></Field>}
        <p class="small muted">Sin consentimiento no se genera el link del paciente.</p>
      </Card>

      <div class="sticky-save">
        {dirty && <span class="small muted" style="align-self:center">Cambios sin guardar</span>}
        <Btn disabled={!dirty || !names.first_name.trim()} onClick={async () => { const r = await save({ ficha: f, first_name: names.first_name.trim(), last_name: names.last_name.trim() }); if (r) setDirty(false) }}>Guardar ficha</Btn>
      </div>
    </div>
  )
}
