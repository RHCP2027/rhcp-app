import { useState } from 'preact/hooks'
import { api, imgUrl } from '../lib/api.js'
import { HowBody } from '../patient/parts.jsx'
import { CATEGORIES, uid } from '../lib/defaults.js'
import { Btn, Field, Input, Area, Select, Check, Sheet, Empty, toast } from '../ui/ui.jsx'

export function Library({ lib, reloadLib }) {
  const [c, setC] = useState('')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const list = lib.filter((e) => (!c || e.cat === c) && (!q || e.name.toLowerCase().includes(q.toLowerCase())))
  return (
    <div class="wrap">
      <div class="row-sb mb">
        <h1 style="margin:0">Biblioteca</h1>
        <Btn onClick={() => setEdit({ id: uid(10), name: '', cat: c || 'fuerza', modo: 'reps', how: '', care: '', images: [], video: '', sort: lib.length, active: true, _new: true })}>+ Nuevo ejercicio</Btn>
      </div>
      <div class="row mb">
        <Input value={q} onInput={setQ} placeholder="Buscar" style="max-width:240px" />
        <div class="chips">
          <button type="button" class={`chip ${!c ? 'on' : ''}`} onClick={() => setC('')}>Todos ({lib.length})</button>
          {Object.entries(CATEGORIES).map(([k, l]) => <button type="button" class={`chip ${c === k ? 'on' : ''}`} onClick={() => setC(k)}>{l} ({lib.filter((e) => e.cat === k).length})</button>)}
        </div>
      </div>
      <div class="lib-grid">
        {list.map((e) => (
          <button type="button" class="lib-card" onClick={() => setEdit({ ...e })} style={e.active === false ? 'opacity:.5' : ''}>
            {e.images?.[0] ? <img src={imgUrl(e.images[0])} alt="" loading="lazy" /> : <div class="item-ph" style="width:100%;height:100px">•</div>}
            <b>{e.name}</b>
            <span class="small muted">{CATEGORIES[e.cat]}{e.video ? ' · video' : ''}{e.active === false ? ' · oculto' : ''}</span>
          </button>
        ))}
      </div>
      {!list.length && <Empty>No hay ejercicios en esta categoría.</Empty>}
      {edit && <ExEditor ex={edit} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); await reloadLib() }} />}
    </div>
  )
}

function ExEditor({ ex: init, onClose, onSaved }) {
  const [e, setE] = useState(init)
  const [busy, setBusy] = useState(false)
  const set = (p) => setE((x) => ({ ...x, ...p }))
  const upload = async (file) => {
    if (!file) return
    setBusy(true)
    try { const url = await api.uploadImage(file); set({ images: [...(e.images || []), url] }) } catch (err) { toast(`No se pudo subir: ${err.message}`) }
    setBusy(false)
  }
  const saveIt = async () => {
    setBusy(true)
    try { const { _new, ...row } = e; await api.saveExercise(row); toast('Ejercicio guardado'); onSaved() } catch (err) { toast(err.message); setBusy(false) }
  }
  return (
    <Sheet title={init._new ? 'Nuevo ejercicio' : 'Editar ejercicio'} onClose={onClose} wide
      footer={<><Btn kind="line" onClick={onClose}>Cancelar</Btn><Btn disabled={busy || !e.name.trim()} onClick={saveIt}>Guardar</Btn></>}>
      <div class="stack">
        <div class="grid3">
          <Field label="Nombre"><Input value={e.name} onInput={(v) => set({ name: v })} /></Field>
          <Field label="Categoría"><Select value={e.cat} onChange={(v) => set({ cat: v })} options={CATEGORIES} /></Field>
          <Field label="Dosis sugerida"><Select value={e.modo || 'reps'} onChange={(v) => set({ modo: v })} options={{ kg: 'Carga (kg)', reps: 'Repeticiones', seg: 'Tiempo' }} /></Field>
        </div>
        <Field label="Cómo se hace" hint="Un paso por renglón."><Area value={e.how} onInput={(v) => set({ how: v })} rows={7} /></Field>
        <Field label="Cuidado" hint="1 oración, si hace falta."><Input value={e.care} onInput={(v) => set({ care: v })} /></Field>
        <Field label="Imágenes">
          <div class="row">
            {(e.images || []).map((im, i) => (
              <div style="position:relative">
                <img src={imgUrl(im)} alt="" style="width:120px;height:90px;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#fff" />
                <button type="button" class="icon-btn" style="position:absolute;top:-6px;right:-6px;background:#fff;border-radius:99px" onClick={() => set({ images: e.images.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <label class="btn btn-ghost btn-sm" style="cursor:pointer">+ Subir imagen<input type="file" accept="image/*" hidden onChange={(ev) => upload(ev.currentTarget.files?.[0])} /></label>
          </div>
        </Field>
        <Field label="Video (opcional)" hint="Link de YouTube o de un archivo de video. Se muestra dentro de “Cómo se hace”."><Input value={e.video} onInput={(v) => set({ video: v })} placeholder="https://" /></Field>
        {(e.how || e.video) && (
          <div class="field">
            <span class="field-label">Así lo ve el paciente</span>
            <div class="card" style="max-width:390px"><div class="ex-name">{e.name}</div><HowBody how={e.how} care={e.care} video={e.video} /></div>
          </div>
        )}
        <Check checked={e.active !== false} onChange={(v) => set({ active: v })} label="Visible para elegir en los planes" />
      </div>
    </Sheet>
  )
}
