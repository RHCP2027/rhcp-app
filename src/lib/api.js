// Capa de datos. Sin configuración de Supabase funciona en modo demostración (datos en este navegador).
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js'
import { EJERCICIOS } from './ejercicios.js'
import { demoSeed } from './demo.js'
import { uid } from './defaults.js'

export const MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'demo'

export function imgUrl(x) {
  if (!x) return ''
  if (/^(https?:|data:|blob:)/.test(x)) return x
  return `${import.meta.env.BASE_URL}ejercicios/${x}`
}

// Un nombre suelto es un archivo de public/videos; un link completo queda igual.
export function videoUrl(x) {
  return /^(https?:|data:|blob:)/.test(x) ? x : `${import.meta.env.BASE_URL}videos/${x}`
}

export function libFromSeed() {
  return EJERCICIOS.map((e, i) => ({ id: e.id, name: e.name, cat: e.cat, modo: e.modo, how: e.how, care: e.care, images: e.images, video: e.video || '', sort: i, active: true }))
}

// ------------------------------------------------------------------ Demo
const KEY = 'rhcp_demo_v1'
function load() {
  let db = null
  try { db = JSON.parse(localStorage.getItem(KEY)) } catch {}
  if (!db) { db = demoSeed(libFromSeed()); save(db) }
  return db
}
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)) }
const now = () => new Date().toISOString()
const clone = (x) => JSON.parse(JSON.stringify(x))

const demo = {
  async getUser() { return load().session || null },
  onAuth() { return () => {} },
  async signIn(email) { const db = load(); db.session = { email: email || 'demo@rhcp', name: 'Profesional demo' }; save(db); return db.session },
  async signUp(email, pw) { return this.signIn(email, pw) },
  async resetPassword() {},
  async signOut() { const db = load(); db.session = null; save(db) },
  async me() { const s = load().session; return s ? { email: s.email, name: s.name, is_admin: true, isPro: true } : null },
  async bootstrap() { return true },
  async listPatients() {
    const db = load()
    return clone(db.patients.filter((p) => !p.archived).map((p) => ({ ...p, logs: db.logs.filter((l) => l.patient_id === p.id) })))
  },
  async listArchived() { return clone(load().patients.filter((p) => p.archived)) },
  async deletePatient(id) { const db = load(); db.patients = db.patients.filter((p) => p.id !== id); db.logs = db.logs.filter((l) => l.patient_id !== id); save(db) },
  async getPatient(id) { const db = load(); const p = db.patients.find((x) => x.id === id); return p ? clone(p) : null },
  async savePatient(p) {
    const db = load(); p = clone(p); p.updated_at = now()
    if (!p.id) { p.id = uid(12); p.created_at = now(); db.patients.push(p) } else { const i = db.patients.findIndex((x) => x.id === p.id); db.patients[i] = p }
    save(db); return clone(p)
  },
  async listLogs(pid) { return clone(load().logs.filter((l) => l.patient_id === pid)) },
  async addLog(log) { const db = load(); const l = { id: uid(12), created_at: now(), date: log.date, ...log }; db.logs.push(l); save(db); return clone(l) },
  async deleteLog(id) { const db = load(); db.logs = db.logs.filter((l) => l.id !== id); save(db) },
  async reviewLogs(pid, who) { const db = load(); for (const l of db.logs) if (l.patient_id === pid && !l.reviewed_at) { l.reviewed_at = now(); l.reviewed_by = who } save(db) },
  async listExercises() { return clone(load().exercises) },
  async saveExercise(e) { const db = load(); const i = db.exercises.findIndex((x) => x.id === e.id); if (i >= 0) db.exercises[i] = clone(e); else db.exercises.push(clone(e)); save(db); return e },
  async uploadImage(file) { return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file) }) },
  async getSettings() { return clone(load().settings || {}) },
  async saveSettings(s) { const db = load(); db.settings = clone(s); save(db) },
  async listTeam() { return clone(load().team || []) },
  async saveTeam(m) { const db = load(); db.team = (db.team || []).filter((x) => x.email !== m.email); db.team.push(m); save(db) },
  async removeTeam(email) { const db = load(); db.team = (db.team || []).filter((x) => x.email !== email); save(db) },
  async patientView(token) {
    const db = load(); const p = db.patients.find((x) => x.token === token && x.link_active && !x.archived)
    if (!p) return null
    return clone({ id: p.id, first_name: p.first_name, plan: p.plan, vmax: p.ficha?.vmax || null, logs: db.logs.filter((l) => l.patient_id === p.id), exercises: db.exercises, settings: db.settings || {} })
  },
  async patientLog(token, log) {
    const db = load(); const p = db.patients.find((x) => x.token === token && x.link_active)
    if (!p) throw new Error('Link inactivo')
    const l = { id: uid(12), created_at: now(), patient_id: p.id, source: 'paciente', ...log }
    db.logs.push(l); save(db); return clone(l)
  },
  async patientAdvance(token, itemId, from) {
    const db = load(); const p = db.patients.find((x) => x.token === token && x.link_active)
    const it = p?.plan?.sections?.casa?.items?.find((i) => i.id === itemId)
    if (it && it.step === from && from + 1 < it.ladder.length) it.step = from + 1
    save(db); return clone(p.plan)
  },
  async exportAll() { const db = load(); return { patients: db.patients, logs: db.logs, exercises: db.exercises, settings: db.settings, team: db.team } },
  async resetDemo() { localStorage.removeItem(KEY) },
}

// ------------------------------------------------------------------ Supabase
let sb = null
function client() { if (!sb) sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true } }); return sb }
function check({ data, error }) { if (error) throw new Error(error.message); return data }

const supa = {
  async getUser() { const { data } = await client().auth.getSession(); return data.session?.user || null },
  onAuth(cb) { const { data } = client().auth.onAuthStateChange((_e, s) => cb(s?.user || null)); return () => data.subscription.unsubscribe() },
  async signIn(email, pw) { return check(await client().auth.signInWithPassword({ email, password: pw })).user },
  async signUp(email, pw) {
    const r = check(await client().auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } }))
    return r.user
  },
  async resetPassword(email) { check(await client().auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/clave' })) },
  async updatePassword(pw) { check(await client().auth.updateUser({ password: pw })) },
  async signOut() { await client().auth.signOut() },
  async me() {
    const u = await this.getUser(); if (!u) return null
    const rows = check(await client().from('professionals').select('*').ilike('email', u.email))
    const m = rows?.[0]
    return { email: u.email, name: m?.name || u.email, is_admin: !!m?.is_admin, isPro: !!m && m.active !== false }
  },
  async bootstrap() { return check(await client().rpc('bootstrap_admin')) },
  async listPatients() {
    const ps = check(await client().from('patients').select('*').eq('archived', false).order('last_name'))
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)
    const logs = check(await client().from('logs').select('*').gte('date', since))
    return ps.map((p) => ({ ...p, logs: logs.filter((l) => l.patient_id === p.id) }))
  },
  async listArchived() { return check(await client().from('patients').select('*').eq('archived', true).order('last_name')) },
  async deletePatient(id) {
    const rows = check(await client().from('patients').delete().eq('id', id).select('id'))
    if (!rows?.length) throw new Error('Solo un administrador puede eliminar pacientes.')
  },
  async getPatient(id) { return check(await client().from('patients').select('*').eq('id', id).single()) },
  async savePatient(p) {
    const row = { ...p }; delete row.logs; row.updated_at = new Date().toISOString()
    if (!row.id) delete row.id
    return check(await client().from('patients').upsert(row).select().single())
  },
  async listLogs(pid) { return check(await client().from('logs').select('*').eq('patient_id', pid).order('created_at')) },
  async addLog(log) { const u = await this.getUser(); return check(await client().from('logs').insert({ ...log, created_by: u?.email }).select().single()) },
  async deleteLog(id) { check(await client().from('logs').delete().eq('id', id)) },
  async reviewLogs(pid, who) { check(await client().from('logs').update({ reviewed_at: new Date().toISOString(), reviewed_by: who }).eq('patient_id', pid).is('reviewed_at', null)) },
  async listExercises() { return check(await client().from('exercises').select('*').order('sort')) },
  async saveExercise(e) { return check(await client().from('exercises').upsert({ ...e, updated_at: new Date().toISOString() }).select().single()) },
  async uploadImage(file) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `ejercicios/${Date.now()}-${uid(6)}.${ext}`
    check(await client().storage.from('media').upload(path, file, { upsert: false, contentType: file.type }))
    return client().storage.from('media').getPublicUrl(path).data.publicUrl
  },
  async getSettings() { const r = check(await client().from('settings').select('data').eq('id', 1).maybeSingle()); return r?.data || {} },
  async saveSettings(s) { check(await client().from('settings').upsert({ id: 1, data: s })) },
  async listTeam() { return check(await client().from('professionals').select('*').order('email')) },
  async saveTeam(m) { check(await client().from('professionals').upsert({ ...m, email: m.email.toLowerCase().trim() })) },
  async removeTeam(email) { check(await client().from('professionals').delete().eq('email', email)) },
  async patientView(token) { return check(await client().rpc('patient_view', { p_token: token })) },
  async patientLog(token, log) { return check(await client().rpc('patient_add_log', { p_token: token, p_section: log.section, p_kind: log.kind, p_date: log.date, p_data: log.data })) },
  async patientAdvance(token, itemId, from) { return check(await client().rpc('patient_advance', { p_token: token, p_item: itemId, p_from: from })) },
  async exportAll() {
    const [patients, logs, exercises, settings, team] = await Promise.all([
      client().from('patients').select('*').then(check), client().from('logs').select('*').then(check),
      client().from('exercises').select('*').then(check), this.getSettings(), this.listTeam(),
    ])
    return { patients, logs, exercises, settings, team }
  },
}

export const api = MODE === 'supabase' ? supa : demo
