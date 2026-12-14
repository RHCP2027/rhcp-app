import { useEffect, useState } from 'preact/hooks'
import { BORG } from '../lib/defaults.js'
import { speak, canSpeak } from '../lib/speech.js'

export const nav = (h) => { location.hash = h }

export function useRoute() {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => {
    const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0) }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  return h.replace(/^#/, '').split('/').filter(Boolean)
}

export function Btn({ kind = 'primary', small, block, class: cls = '', ...p }) {
  return <button type="button" class={`btn btn-${kind} ${small ? 'btn-sm' : ''} ${block ? 'btn-block' : ''} ${cls}`} {...p} />
}

export function Field({ label, hint, children, class: cls = '' }) {
  return (
    <label class={`field ${cls}`}>
      {label && <span class="field-label">{label}</span>}
      {children}
      {hint && <span class="field-hint">{hint}</span>}
    </label>
  )
}

export function Input({ value, onInput, type = 'text', ...p }) {
  return <input class="input" type={type} value={value ?? ''} onInput={(e) => onInput(e.currentTarget.value)} {...p} />
}

export function Num({ value, onInput, step = 'any', ...p }) {
  return <input class="input input-num" type="number" inputMode="decimal" step={step} value={value ?? ''}
    onInput={(e) => { const v = e.currentTarget.value; onInput(v === '' ? '' : Number(v)) }} {...p} />
}

export function Area({ value, onInput, rows = 3, ...p }) {
  return <textarea class="input" rows={rows} value={value ?? ''} onInput={(e) => onInput(e.currentTarget.value)} {...p} />
}

export function Select({ value, onChange, options, ...p }) {
  const opts = Array.isArray(options) ? options : Object.entries(options).map(([v, l]) => ({ v, l }))
  return (
    <select class="input" value={value ?? ''} onChange={(e) => onChange(e.currentTarget.value)} {...p}>
      {opts.map((o) => <option value={o.v}>{o.l}</option>)}
    </select>
  )
}

export function Check({ checked, onChange, label }) {
  return (
    <label class="check">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span>{label}</span>
    </label>
  )
}

export function Card({ children, class: cls = '', ...p }) { return <div class={`card ${cls}`} {...p}>{children}</div> }

export function Tabs({ tabs, value, onChange }) {
  return (
    <div class="tabs" role="tablist">
      {Object.entries(tabs).map(([k, l]) => (
        <button type="button" role="tab" class={`tab ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  )
}

export function Sheet({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    document.body.classList.add('noscroll')
    return () => document.body.classList.remove('noscroll')
  }, [])
  return (
    <div class="sheet-bg" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div class={`sheet ${wide ? 'sheet-wide' : ''}`} role="dialog" aria-label={title}>
        <div class="sheet-head">
          <h2>{title}</h2>
          {onClose && <button type="button" class="icon-btn" aria-label="Cerrar" onClick={onClose}>✕</button>}
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function SpeakBtn({ text, label = 'Escuchar' }) {
  if (!canSpeak()) return null
  return (
    <button type="button" class="speak" onClick={(e) => { e.stopPropagation(); speak(typeof text === 'function' ? text() : text) }} aria-label={label}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 10v4h4l5 4V6L7 10H3zm13.5 2a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" /></svg>
      <span>{label}</span>
    </button>
  )
}

let toastFn = null
export function toast(msg) { toastFn?.(msg) }
export function Toaster() {
  const [m, setM] = useState('')
  useEffect(() => { toastFn = (x) => { setM(x); setTimeout(() => setM(''), 2600) } }, [])
  return m ? <div class="toast" role="status">{m}</div> : null
}

const borgColor = (v) => {
  if (v <= 1) return '#2e7d32'
  if (v <= 3) return '#7cb342'
  if (v <= 5) return '#f9a825'
  if (v <= 7) return '#ef6c00'
  return '#c62828'
}

export function BorgPicker({ value, onChange, range }) {
  return (
    <div class="borg">
      {BORG.map((b) => {
        const inR = range && b.v >= range[0] && b.v <= range[1]
        return (
          <button type="button" class={`borg-btn ${value === b.v ? 'on' : ''} ${inR ? 'target' : ''}`}
            style={{ '--c': borgColor(b.v) }} onClick={() => onChange(value === b.v ? null : b.v)}>
            <b>{String(b.v).replace('.', ',')}</b><span>{b.w}</span>
          </button>
        )
      })}
    </div>
  )
}

export function BorgSelect({ value, onChange }) {
  return (
    <select class="input input-num" value={value ?? ''} onChange={(e) => { const v = e.currentTarget.value; onChange(v === '' ? null : Number(v)) }}>
      <option value="">–</option>
      {BORG.map((b) => <option value={b.v}>{String(b.v).replace('.', ',')}</option>)}
    </select>
  )
}

export function Choice({ options, value, onChange }) {
  return (
    <div class="choice">
      {options.map((o) => (
        <button type="button" class={`choice-btn ${value === o.v ? 'on' : ''}`} onClick={() => onChange(value === o.v ? null : o.v)}>{o.l}</button>
      ))}
    </div>
  )
}

export function Scale10({ value, onChange }) {
  return (
    <div class="scale10">
      {Array.from({ length: 11 }, (_, i) => (
        <button type="button" class={`s10 ${value === i ? 'on' : ''}`} onClick={() => onChange(value === i ? null : i)}>{i}</button>
      ))}
    </div>
  )
}

export function Empty({ children }) { return <p class="empty">{children}</p> }

export function Loading() { return <div class="loading"><span class="spinner" />Cargando…</div> }
