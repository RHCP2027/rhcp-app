import { useState } from 'preact/hooks'
import { imgUrl } from '../lib/api.js'
import { DAYS, DAY_NAMES, BLOCKS, COMPONENTS, SECTIONS, MODALITIES, METHODS, CATEGORIES, BALANCE_LEVELS, baseAerobicLadder, baseStrengthLadder, uid, DEFAULT_CARE, DEFAULT_ALARM, DEFAULT_SIGNS } from '../lib/defaults.js'
import { itemDose, itemStepLabel, aerobicStepText, strengthDose, oneRM, num, fmtT, bikeLoadMissing, BIKE_LOAD_NOTICE, daysOf, compFreq } from '../lib/engine.js'
import { Btn, Card, Field, Input, Num, Area, Select, Check, Tabs, Sheet, BorgSelect, Empty, toast } from '../ui/ui.jsx'

const clone = (x) => JSON.parse(JSON.stringify(x))
const DEFAULT_CAT = { fuerza: 'fuerza', funcional: 'funcional', equilibrio: 'equilibrio', flexibilidad: 'flexibilidad', respiratorio: 'respiratorio' }
const EMOJI = { cinta: '🏃', bici: '🚴', caminata: '🚶' }

export function PlanEditor({ p, lib, settings, save }) {
  const [plan, setPlan] = useState(() => clone(p.plan))
  const [sk, setSk] = useState(p.plan.sections.casa.on || !p.plan.sections.presencial.on ? 'casa' : 'presencial')
  const [dirty, setDirty] = useState(false)
  const [edit, setEdit] = useState(null) // {item, isNew}
  const [pick, setPick] = useState(null) // component
  const exById = Object.fromEntries(lib.map((e) => [e.id, e]))
  const vmax = p.ficha?.vmax

  const upd = (fn) => { setPlan((x) => { const y = clone(x); fn(y); return y }); setDirty(true) }
  const sec = plan.sections[sk]

  const putItem = (item) => upd((y) => {
    const arr = y.sections[sk].items; const i = arr.findIndex((x) => x.id === item.id)
    if (i >= 0) arr[i] = item; else arr.push(item)
  })
  const addFor = (comp) => {
    if (comp === 'aerobico') {
      const modality = sk === 'casa' ? 'caminata' : 'cinta'
      setEdit({ isNew: true, item: { id: uid(), type: 'aerobico', modality, method: 'MCV', ladder: baseAerobicLadder('MCV'), step: 0 } })
    } else if (comp === 'respiratorio' && !lib.some((e) => e.cat === 'respiratorio')) {
      setEdit({ isNew: true, item: { id: uid(), type: 'respiratorio', exId: null, name: '', how: '', sets: 3, reps: 10 } })
    } else setPick({ comp })
  }
  const onPick = (ex) => {
    const comp = pick.comp
    if (pick.item) { setEdit({ ...edit, item: { ...pick.item, exId: ex.id, img: 0 } }); setPick(null); return }
    setPick(null)
    let item = { id: uid(), type: comp, exId: ex.id, img: 0 }
    if (comp === 'fuerza' || comp === 'funcional') { const modo = ex.modo || (comp === 'fuerza' ? 'kg' : 'reps'); item = { ...item, modo, test: {}, ladder: baseStrengthLadder(modo), step: 0 } }
    if (comp === 'equilibrio') item = { ...item, level: 0, sets: 3, unit: 'seg', sec: 30, near: true }
    if (comp === 'flexibilidad') item = { ...item, reps: 3, sec: 30 }
    if (comp === 'respiratorio') item = { ...item, sets: 3, reps: 10 }
    setEdit({ isNew: true, item })
  }

  return (
    <div class="stack">
      <Tabs tabs={{ casa: `Casa${plan.sections.casa.on ? '' : ' (inactiva)'}`, presencial: `Presencial${plan.sections.presencial.on ? '' : ' (inactiva)'}` }} value={sk} onChange={setSk} />
      <Card>
        <div class="row-sb">
          <Check checked={sec.on} onChange={(v) => upd((y) => { y.sections[sk].on = v })} label={`Sección ${SECTIONS[sk].toLowerCase()} activa`} />
          <div class="borg-range">
            <span class="field-label">Borg objetivo</span>
            <BorgSelect value={sec.borg[0]} onChange={(v) => upd((y) => { y.sections[sk].borg[0] = v ?? 0 })} />
            <span>a</span>
            <BorgSelect value={sec.borg[1]} onChange={(v) => upd((y) => { y.sections[sk].borg[1] = v ?? 10 })} />
          </div>
        </div>
        <p class="small muted" style="margin:6px 0 0">{sk === 'casa' ? 'Registra el paciente. La app le ofrece avanzar y te avisa.' : 'Registrás vos en la sesión. La app te muestra el criterio como apoyo.'} Mismo rango para disnea y MMII.</p>
      </Card>

      <Card>
        <h3 style="margin:0">Rutinas y bloques</h3>
        <p class="small muted" style="margin:4px 0 0">Opcional. Elegí los días y marcá A o B en cada ejercicio. Sin letra, usa los días de su grupo.</p>
        <p class="small muted" style="margin:4px 0 0">Bloques: 1 Activación, 2 Principal, 3 Final. El paciente los ve en ese orden.</p>
        {['A', 'B'].map((r) => {
          const cur = sec.routines?.[r] || []
          const used = sec.items.some((i) => i.rut === r)
          return (
            <div class="days mt" role="group" aria-label={`Días de la rutina ${r}`}>
              <b style="min-width:66px">Rutina {r}</b>
              <DayButtons value={cur} onChange={(d) => upd((y) => { const s = y.sections[sk]; s.routines ||= {}; s.routines[r] = d })} />
              {used && !cur.length && <span class="small" style="color:var(--amb)">Falta elegir los días.</span>}
            </div>
          )
        })}
      </Card>

      {Object.entries(COMPONENTS).map(([comp, label]) => {
        const items = sec.items.filter((i) => i.type === comp)
        return (
          <Card>
            <div class="row-sb">
              <h3 style="margin:0">{label}</h3>
              <div class="row">
                <span class="small muted">Veces por semana</span>
                <Num value={daysOf(sec, comp).length ? compFreq(sec, comp) : sec.freq?.[comp]} disabled={!!daysOf(sec, comp).length} title={daysOf(sec, comp).length ? 'Se calcula con los días marcados' : ''} onInput={(v) => upd((y) => { y.sections[sk].freq[comp] = v })} style="max-width:70px" />
                <Btn small kind="ghost" onClick={() => addFor(comp)}>+ Agregar</Btn>
              </div>
            </div>
            <div class="days mt" role="group" aria-label="Días de la semana">
              <DayButtons value={sec.days?.[comp] || []} onChange={(d) => upd((y) => {
                const s = y.sections[sk]; s.days ||= {}; s.days[comp] = d
                if (d.length) s.freq[comp] = d.length
              })} />
              <span class="small muted">{sec.days?.[comp]?.length ? 'El paciente lo ve en Hoy esos días.' : daysOf(sec, comp).length ? 'Usa los días de las rutinas A y B.' : 'Opcional. Sin días, se ve todos los días.'}</span>
            </div>
            <div class="mt">
              {items.map((it) => <ItemCard it={it} exById={exById} vmax={vmax}
                onBlk={(b) => upd((y) => { const x = y.sections[sk].items.find((i) => i.id === it.id); x.blk = x.blk === b ? null : b })}
                onRut={(r) => upd((y) => { const x = y.sections[sk].items.find((i) => i.id === it.id); x.rut = x.rut === r ? null : r })}
                onEdit={() => setEdit({ item: clone(it) })}
                onStep={(d) => upd((y) => { const x = y.sections[sk].items.find((i) => i.id === it.id); x.step = Math.max(0, Math.min(x.ladder.length - 1, x.step + d)) })}
                onDel={() => { if (confirm('¿Quitar del plan?')) upd((y) => { y.sections[sk].items = y.sections[sk].items.filter((i) => i.id !== it.id) }) }} />)}
              {!items.length && <p class="small muted" style="margin:0">Sin ejercicios.</p>}
            </div>
          </Card>
        )
      })}

      <Card class="stack">
        <h3>Textos del plan</h3>
        <Field label="Mensaje para el paciente" hint="Aparece arriba en la pantalla Hoy."><Area value={plan.message} onInput={(v) => upd((y) => { y.message = v })} rows={2} /></Field>
        <Field label="Cuidados" hint="Una indicación por línea. Vacío = texto del programa."><Area value={plan.care} onInput={(v) => upd((y) => { y.care = v })} rows={4} placeholder={settings.care || DEFAULT_CARE} /></Field>
        <Field label="Señales de alarma" hint="Una por línea. Vacío = texto del programa."><Area value={plan.signs} onInput={(v) => upd((y) => { y.signs = v })} rows={4} placeholder={settings.signs || DEFAULT_SIGNS} /></Field>
        <Field label="Qué hacer ante dolor de pecho o mareo" hint="Un paso por línea. Se muestra en la pantalla de alarma."><Area value={plan.alarm} onInput={(v) => upd((y) => { y.alarm = v })} rows={4} placeholder={settings.alarm || DEFAULT_ALARM} /></Field>
        <div>
          <div class="row-sb"><span class="field-label">Contactos</span><Btn small kind="ghost" onClick={() => upd((y) => { y.contacts = [...(y.contacts || []), { name: '', phone: '' }] })}>+ Contacto</Btn></div>
          {(plan.contacts || []).map((c, i) => (
            <div class="row mt">
              <Input value={c.name} placeholder="Nombre" onInput={(v) => upd((y) => { y.contacts[i].name = v })} style="flex:1" />
              <Input value={c.phone} placeholder="Teléfono" type="tel" onInput={(v) => upd((y) => { y.contacts[i].phone = v })} style="flex:1" />
              <button type="button" class="icon-btn" onClick={() => upd((y) => { y.contacts.splice(i, 1) })}>✕</button>
            </div>
          ))}
          {!(plan.contacts || []).length && <p class="small muted">Si queda vacío se usan los contactos del programa.</p>}
        </div>
      </Card>

      <div class="sticky-save">
        {dirty && <span class="small muted" style="align-self:center">Cambios sin guardar</span>}
        <Btn kind="line" disabled={!dirty} onClick={() => { setPlan(clone(p.plan)); setDirty(false) }}>Descartar</Btn>
        <Btn disabled={!dirty} onClick={async () => { const r = await save({ plan }, 'Plan guardado'); if (r) setDirty(false) }}>Guardar plan</Btn>
      </div>

      {edit && <ItemEditor key={`${edit.item.id}-${edit.item.exId}`} item={edit.item} isNew={edit.isNew} sk={sk} exById={exById} vmax={vmax} ti={p.ficha?.ti}
        onPickEx={(item) => setPick({ comp: item.type, item })}
        onClose={() => setEdit(null)} onOk={(it) => { putItem(it); setEdit(null) }} />}
      {pick && <Picker lib={lib} cat={DEFAULT_CAT[pick.comp]} onClose={() => setPick(null)} onPick={onPick} />}
    </div>
  )
}

function DayButtons({ value, onChange }) {
  return DAYS.map((d, i) => {
    const on = value.includes(i)
    return <button type="button" class={`day ${on ? 'on' : ''}`} aria-label={DAY_NAMES[i]} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort((a, b) => a - b))}>{d}</button>
  })
}

function ItemCard({ it, exById, vmax, onBlk, onRut, onEdit, onStep, onDel }) {
  const ex = it.exId ? exById[it.exId] : null
  const name = it.type === 'aerobico' ? `${MODALITIES[it.modality]} · ${it.method}` : ex?.name || it.name || 'Ejercicio'
  const img = ex?.images?.[it.img || 0]
  return (
    <div class="item-card">
      {img ? <img src={imgUrl(img)} alt="" /> : <div class="item-ph">{EMOJI[it.modality] || '•'}</div>}
      <div>
        <b>{name}</b>
        <div class="small">{itemDose(it, vmax) || <span class="muted">Sin dosis</span>}</div>
        {it.ladder && <div class="small muted">Escalón {it.step + 1} de {it.ladder.length} · {itemStepLabel(it)}</div>}
        {it.type === 'equilibrio' && <div class="small muted">{BALANCE_LEVELS[it.level || 0]}{it.near ? ' · cerca de un apoyo' : ''}</div>}
      </div>
      <div class="row" style="gap:4px;justify-content:flex-end">
        {it.type !== 'aerobico' && ['A', 'B'].map((r) => <button type="button" class={`day day-sm ${it.rut === r ? 'on' : ''}`} aria-pressed={it.rut === r} title={`Rutina ${r}`} onClick={() => onRut(r)}>{r}</button>)}
        {it.type !== 'aerobico' && [1, 2, 3].map((b) => <button type="button" class={`day day-sm day-blk ${it.blk === b ? 'on' : ''}`} aria-pressed={it.blk === b} title={`Bloque ${b}: ${BLOCKS[b]}`} onClick={() => onBlk(b)}>{b}</button>)}
        {it.ladder && <><Btn small kind="line" title="Escalón anterior" onClick={() => onStep(-1)}>◀</Btn><Btn small kind="line" title="Escalón siguiente" onClick={() => onStep(1)}>▶</Btn></>}
        <Btn small kind="ghost" onClick={onEdit}>Editar</Btn>
        <button type="button" class="icon-btn" title="Quitar" onClick={onDel}>✕</button>
      </div>
    </div>
  )
}

export function Picker({ lib, cat, onPick, onClose }) {
  const [c, setC] = useState(cat || '')
  const [q, setQ] = useState('')
  const list = lib.filter((e) => e.active !== false && (!c || e.cat === c) && (!q || e.name.toLowerCase().includes(q.toLowerCase())))
  return (
    <Sheet title="Elegir ejercicio" onClose={onClose} wide>
      <div class="row mb">
        <Input value={q} onInput={setQ} placeholder="Buscar" style="max-width:240px" />
        <div class="chips">
          <button type="button" class={`chip ${!c ? 'on' : ''}`} onClick={() => setC('')}>Todos</button>
          {Object.entries(CATEGORIES).map(([k, l]) => <button type="button" class={`chip ${c === k ? 'on' : ''}`} onClick={() => setC(k)}>{l}</button>)}
        </div>
      </div>
      <div class="lib-grid">
        {list.map((e) => (
          <button type="button" class="lib-card" onClick={() => onPick(e)}>
            {e.images?.[0] ? <img src={imgUrl(e.images[0])} alt="" loading="lazy" /> : <div class="item-ph" style="width:100%;height:100px">•</div>}
            <b>{e.name}</b><span class="small muted">{CATEGORIES[e.cat]}</span>
          </button>
        ))}
      </div>
      {!list.length && <Empty>No hay ejercicios en esta categoría. Podés cargarlos en Biblioteca.</Empty>}
    </Sheet>
  )
}

function ItemEditor({ item: init, isNew, sk, exById, vmax, ti, onClose, onOk, onPickEx }) {
  const [it, setIt] = useState(init)
  const set = (patch) => setIt((x) => ({ ...x, ...patch }))
  const ex = it.exId ? exById[it.exId] : null
  const title = it.type === 'aerobico' ? 'Aeróbico' : COMPONENTS[it.type]
  return (
    <Sheet title={`${isNew ? 'Agregar' : 'Editar'}: ${title}`} onClose={onClose} wide
      footer={<><Btn kind="line" onClick={onClose}>Cancelar</Btn><Btn onClick={() => onOk(it)}>Aceptar</Btn></>}>
      {it.type === 'aerobico' ? <AerobicForm it={it} set={set} vmax={vmax} ti={ti} sk={sk} /> : (
        <div class="stack">
          {it.type !== 'respiratorio' || ex ? (
            <div class="row">
              {ex?.images?.[it.img || 0] && <img src={imgUrl(ex.images[it.img || 0])} alt="" style="width:90px;height:68px;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#fff" />}
              <div style="flex:1"><b>{ex?.name || 'Sin ejercicio'}</b><div class="small muted">{ex ? CATEGORIES[ex.cat] : ''}</div></div>
              <Btn small kind="line" onClick={() => onPickEx(it)}>Cambiar ejercicio</Btn>
            </div>
          ) : (
            <div class="stack">
              <Field label="Nombre del ejercicio"><Input value={it.name} onInput={(v) => set({ name: v })} /></Field>
              <Field label="Cómo se hace"><Area value={it.how} onInput={(v) => set({ how: v })} rows={2} /></Field>
            </div>
          )}
          {ex?.images?.length > 1 && (
            <Field label="Imagen">
              <div class="row">{ex.images.map((im, i) => (
                <button type="button" onClick={() => set({ img: i })} style={`border:3px solid ${i === (it.img || 0) ? 'var(--pri)' : 'transparent'};border-radius:10px;padding:0;background:#fff;cursor:pointer`}>
                  <img src={imgUrl(im)} alt="" style="width:90px;height:68px;object-fit:contain;display:block" />
                </button>
              ))}</div>
            </Field>
          )}
          {(it.type === 'fuerza' || it.type === 'funcional') && <StrengthForm it={it} set={set} />}
          {it.type === 'equilibrio' && (
            <div class="grid2">
              <Field label="Nivel (CRC)"><Select value={String(it.level || 0)} onChange={(v) => set({ level: Number(v) })} options={BALANCE_LEVELS.map((l, i) => ({ v: String(i), l: `${i + 1}. ${l}` }))} /></Field>
              <Field label="Series"><Num value={it.sets} onInput={(v) => set({ sets: v })} /></Field>
              <Field label="Unidad"><Select value={it.unit || 'seg'} onChange={(v) => set({ unit: v })} options={{ seg: 'Segundos', reps: 'Repeticiones' }} /></Field>
              {it.unit === 'reps' ? <Field label="Repeticiones"><Num value={it.reps} onInput={(v) => set({ reps: v })} /></Field>
                : <Field label="Segundos"><Num value={it.sec} onInput={(v) => set({ sec: v })} /></Field>}
              <Check checked={it.near} onChange={(v) => set({ near: v })} label="Hacerlo cerca de un apoyo" />
            </div>
          )}
          {it.type === 'flexibilidad' && (
            <div class="grid2">
              <Field label="Repeticiones"><Num value={it.reps} onInput={(v) => set({ reps: v })} /></Field>
              <Field label="Segundos" hint="Referencia AHA/AACVPR: 3–5 × 30–90 s."><Num value={it.sec} onInput={(v) => set({ sec: v })} /></Field>
            </div>
          )}
          {it.type === 'respiratorio' && (
            <div class="grid2">
              <Field label="Series"><Num value={it.sets} onInput={(v) => set({ sets: v })} /></Field>
              <Field label="Repeticiones"><Num value={it.reps} onInput={(v) => set({ reps: v })} /></Field>
            </div>
          )}
          <Field label="Nota para el paciente (opcional)" hint="Ej.: con banda roja, cada pierna."><Input value={it.note} onInput={(v) => set({ note: v })} /></Field>
          <div class="msg small"><b>El paciente ve:</b> {itemDose(it, vmax) || '–'}</div>
        </div>
      )}
    </Sheet>
  )
}

function StrengthForm({ it, set }) {
  const t = it.test || {}
  const rm = it.modo === 'kg' ? oneRM(t.kg, t.reps) : null
  const setT = (patch) => set({ test: { ...t, ...patch } })
  const ladder = it.ladder || []
  const setStep = (i, patch) => { const l = clone(ladder); l[i] = { ...l[i], ...patch }; set({ ladder: l }) }
  return (
    <div class="stack">
      <div class="grid2">
        <Field label="Dosis por">
          <Select value={it.modo} onChange={(v) => { if (v !== it.modo && confirm('Se reemplaza la escalera por la base de este modo. ¿Seguir?')) set({ modo: v, ladder: baseStrengthLadder(v), step: 0, test: {} }) }}
            options={{ kg: 'Carga (kg, test submáximo)', reps: 'Repeticiones máximas', seg: 'Tiempo máximo', pasos: 'Pasos' }} />
        </Field>
      </div>
      {it.modo === 'kg' ? (
        <div class="grid3">
          <Field label="Test: kg"><Num value={t.kg} onInput={(v) => setT({ kg: v })} /></Field>
          <Field label="Test: repeticiones"><Num value={t.reps} onInput={(v) => setT({ reps: v })} /></Field>
          <Field label="1RM estimado (Brzycki)"><div class="input" style="background:#f4f6f7">{rm ? `${Math.round(rm * 10) / 10} kg` : '–'}</div></Field>
          {num(t.reps) > 10 && <p class="small" style="grid-column:1/-1;color:var(--amb)">Brzycki pierde precisión por encima de 10 repeticiones.</p>}
          {!rm && <Field label="Sin test: kg a usar" hint="Opcional."><Num value={it.kgManual} onInput={(v) => set({ kgManual: v })} /></Field>}
        </div>
      ) : (
        <div class="grid2">
          <Field label={it.modo === 'seg' ? 'Tiempo máximo (s)' : it.modo === 'pasos' ? 'Pasos máximos' : 'Repeticiones máximas'}><Num value={t.max} onInput={(v) => setT({ max: v })} /></Field>
          {!num(t.max) && <Field label={it.modo === 'seg' ? 'Sin test: segundos' : it.modo === 'pasos' ? 'Sin test: pasos' : 'Sin test: repeticiones'}><Num value={it.manual} onInput={(v) => set({ manual: v })} /></Field>}
        </div>
      )}
      <div>
        <div class="row-sb"><b>Escalera</b>
          <div class="row">
            <Btn small kind="ghost" onClick={() => set({ ladder: [...ladder, { ...ladder[ladder.length - 1] }] })}>+ Escalón</Btn>
            <Btn small kind="line" onClick={() => { if (confirm('¿Restaurar la escalera base?')) set({ ladder: baseStrengthLadder(it.modo), step: 0 }) }}>Restaurar base</Btn>
          </div>
        </div>
        <p class="small muted">{it.modo === 'kg' ? 'Repeticiones → series → intensidad (tope 85 %). Después, reevaluación del 1RM.' : 'El % se aplica a las repeticiones o al tiempo máximo. Al final, variante más difícil.'} Avanza con la regla "2 por 2".</p>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Actual</th><th>#</th><th>%</th><th>Series</th>{it.modo === 'kg' && <th>Reps</th>}<th>Paciente ve</th><th /></tr></thead>
            <tbody>{ladder.map((s, i) => (
              <tr class={i === it.step ? 'cur' : ''}>
                <td><input type="radio" name="cur" checked={i === it.step} onChange={() => set({ step: i })} /></td>
                <td>{i + 1}</td>
                <td><Num value={s.pct} onInput={(v) => setStep(i, { pct: v })} /></td>
                <td><Num value={s.sets} onInput={(v) => setStep(i, { sets: v })} /></td>
                {it.modo === 'kg' && <td><Num value={s.reps} onInput={(v) => setStep(i, { reps: v })} /></td>}
                <td>{strengthDose(it, s).text}</td>
                <td><button type="button" class="icon-btn" onClick={() => { if (ladder.length > 1) set({ ladder: ladder.filter((_, j) => j !== i), step: Math.min(it.step, ladder.length - 2) }) }}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const minOf = (t) => (t ? Math.round((t / 60) * 100) / 100 : '')

function AerobicForm({ it, set, vmax, ti, sk }) {
  const ladder = it.ladder || []
  const setStep = (i, fn) => { const l = clone(ladder); fn(l[i]); set({ ladder: l }) }
  const m = it.modality
  const Load = ({ i, which }) => {
    const v = ladder[i][which] || {}
    if (m === 'cinta') return <Num value={v.pct} onInput={(x) => setStep(i, (s) => { s[which] = { ...(s[which] || {}), pct: x } })} title="%" />
    if (m === 'bici') return (
      <div class="row" style="gap:4px;flex-wrap:nowrap">
        <Num value={v.lvl} placeholder="Nivel" onInput={(x) => setStep(i, (s) => { s[which] = { ...(s[which] || {}), lvl: x } })} />
        <Num value={v.rpm} placeholder="RPM" onInput={(x) => setStep(i, (s) => { s[which] = { ...(s[which] || {}), rpm: x } })} />
      </div>
    )
    return <span class="muted small">{which === 'w' ? 'Rápido' : 'Suave'}</span>
  }
  const Time = ({ i, which, k }) => {
    const v = ladder[i][which] || {}
    return k === 'HIIT'
      ? <Num value={v.t} title="segundos" onInput={(x) => setStep(i, (s) => { s[which] = { ...(s[which] || {}), t: x === '' ? '' : Math.round(x) } })} />
      : <Num value={minOf(v.t)} title="minutos" onInput={(x) => setStep(i, (s) => { s[which] = { ...(s[which] || {}), t: x === '' ? '' : Math.round(x * 60) } })} />
  }
  return (
    <div class="stack">
      <div class="grid2">
        <Field label="Modalidad"><Select value={m} onChange={(v) => set({ modality: v })} options={sk === 'presencial' ? { cinta: 'Cinta', bici: 'Bici' } : MODALITIES} /></Field>
        <Field label="Método"><Select value={it.method} onChange={(v) => { if (v !== it.method && confirm('Se reemplaza la escalera por la base del método. ¿Seguir?')) set({ method: v, ladder: baseAerobicLadder(v), step: 0 }) }} options={METHODS} /></Field>
      </div>
      {m === 'cinta' && !num(vmax) && <p class="small" style="color:var(--amb)">Falta la velocidad máxima del test incremental en la ficha. Sin ella, el paciente ve el % y no los km/h.</p>}
      {m === 'cinta' && num(vmax) && <p class="small muted">Velocidad máxima del test incremental: {String(vmax).replace('.', ',')} km/h. Entrada en calor y vuelta a la calma al 50 %, 3 min.</p>}
      {m === 'bici' && <p class="small muted">Nivel de resistencia de la bici y RPM. La intensidad se controla con el Borg.</p>}
      {m === 'bici' && num(ti?.nivel) && <p class="small muted">Test incremental: nivel máximo {ti.nivel}{num(ti.rpm) ? ` a ${ti.rpm} rpm` : ''}. El nivel de trabajo lo elegís vos.</p>}
      <div class="grid2">
        {m === 'bici' && <Field label="Nivel en entrada en calor y vuelta a la calma"><Num value={it.warmLvl} placeholder="Suave" onInput={(v) => set({ warmLvl: v })} /></Field>}
        <Field label="FC máxima que ve el paciente (opcional)"><Num value={it.fcTope} onInput={(v) => set({ fcTope: v })} /></Field>
        <Field label="Avisarme para avanzar tras estas sesiones seguidas con Borg bajo (opcional)" hint="Con este dato decidís vos: al paciente no se le ofrece avanzar."><Num value={it.advN} placeholder="Regla general" onInput={(v) => set({ advN: v })} /></Field>
      </div>
      {bikeLoadMissing(it) && <p class="small" style="color:var(--amb)">{BIKE_LOAD_NOTICE}</p>}
      {m === 'caminata' && <p class="small muted">La intensidad se guía solo por el Borg. En casa, cada 4 sesiones en rango se ofrece el escalón siguiente.</p>}
      <div class="row-sb"><b>Escalera</b>
        <div class="row">
          <Btn small kind="ghost" onClick={() => set({ ladder: [...ladder, clone(ladder[ladder.length - 1])] })}>+ Escalón</Btn>
          <Btn small kind="line" onClick={() => { if (confirm('¿Restaurar la escalera base?')) set({ ladder: baseAerobicLadder(it.method), step: 0 }) }}>Restaurar base</Btn>
        </div>
      </div>
      <div class="tbl-wrap">
        <table class="tbl">
          <thead><tr><th>Actual</th><th>#</th><th>Tipo</th><th>Carga {m === 'cinta' ? '%' : m === 'bici' ? 'nivel · rpm' : '(por Borg)'}</th><th>Tiempo</th><th>Recup. {m === 'cinta' ? '% (0 = pasiva)' : m === 'bici' ? 'nivel · rpm' : '(por Borg)'}</th><th>Tiempo</th><th>Rep.</th><th>Series</th><th>Paciente ve</th><th /></tr></thead>
          <tbody>{ladder.map((s, i) => (
            <tr class={i === it.step ? 'cur' : ''}>
              <td><input type="radio" name="cur" checked={i === it.step} onChange={() => set({ step: i })} /></td>
              <td>{i + 1}</td>
              <td><select class="input" value={s.k} onChange={(e) => setStep(i, (x) => { x.k = e.currentTarget.value; if (x.k === 'continuo') x.reps = 1; else { x.r ||= { pct: x.k === 'HIIT' ? 0 : 50, t: x.k === 'HIIT' ? 30 : 180 }; if (x.k === 'HIIT') { x.sets ||= 2; x.macro ||= 180 } } })}>
                <option value="MCV">MCV</option><option value="HIIT">HIIT</option><option value="continuo">Continuo</option></select></td>
              <td>{Load({ i, which: 'w' })}</td>
              <td>{Time({ i, which: 'w', k: s.k })}<span class="small muted"> {s.k === 'HIIT' ? 's' : 'min'}</span></td>
              <td>{s.k !== 'continuo' && Load({ i, which: 'r' })}</td>
              <td>{s.k !== 'continuo' && <>{Time({ i, which: 'r', k: s.k })}<span class="small muted"> {s.k === 'HIIT' ? 's' : 'min'}</span></>}</td>
              <td>{s.k !== 'continuo' && <Num value={s.reps} onInput={(v) => setStep(i, (x) => { x.reps = v })} />}</td>
              <td>{s.k === 'HIIT' && <Num value={s.sets} onInput={(v) => setStep(i, (x) => { x.sets = v })} />}</td>
              <td style="white-space:normal;min-width:180px">{aerobicStepText(s, m, vmax)}</td>
              <td><button type="button" class="icon-btn" onClick={() => { if (ladder.length > 1) set({ ladder: ladder.filter((_, j) => j !== i), step: Math.min(it.step, ladder.length - 2) }) }}>✕</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p class="small muted">HIIT: descanso entre series {fmtT(ladder.find((s) => s.k === 'HIIT')?.macro || 180)} (macropausa pasiva).</p>
    </div>
  )
}
