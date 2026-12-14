// Datos ficticios para el modo demostración.
import { emptyPlan, emptyFicha, baseAerobicLadder, baseStrengthLadder, DEFAULT_CARE, DEFAULT_ALARM } from './defaults.js'
import { todayISO } from './engine.js'

const day = (n) => todayISO(new Date(Date.now() - n * 86400000))
const ts = (n, h = 10) => new Date(Date.now() - n * 86400000 + h * 3600000 - 12 * 3600000).toISOString()

export function demoSeed(exercises) {
  const ana = emptyPlan()
  ana.sections.casa.items = [
    { id: 'a1', type: 'aerobico', modality: 'caminata', method: 'MCV', ladder: baseAerobicLadder('MCV'), step: 1 },
    { id: 'f1', type: 'fuerza', exId: 'sentadilla_copa', img: 0, modo: 'kg', test: { kg: 10, reps: 12 }, ladder: baseStrengthLadder('kg'), step: 1 },
    { id: 'f2', type: 'fuerza', exId: 'remo_un_brazo', img: 1, modo: 'kg', test: { kg: 6, reps: 10 }, ladder: baseStrengthLadder('kg'), step: 0 },
    { id: 'u1', type: 'funcional', exId: 'pararse_sentarse', img: 0, modo: 'reps', test: { max: 14 }, ladder: baseStrengthLadder('reps'), step: 0 },
    { id: 'e1', type: 'equilibrio', exId: 'equilibrio_estatico', img: 0, level: 1, sets: 3, unit: 'seg', sec: 30, near: true },
    { id: 'x1', type: 'flexibilidad', exId: 'estiramiento_gemelos', img: 0, reps: 3, sec: 30 },
  ]
  ana.contacts = [{ name: 'Equipo RHCP', phone: '2920 555 000' }]
  ana.message = 'Empezamos el plan de verano. Cualquier duda, escribinos.'

  const juan = emptyPlan()
  juan.sections.casa.on = false
  juan.sections.presencial.on = true
  juan.sections.presencial.items = [
    { id: 'a2', type: 'aerobico', modality: 'cinta', method: 'MCV', ladder: baseAerobicLadder('MCV'), step: 2 },
    { id: 'f3', type: 'fuerza', exId: 'press_pecho_mancuernas', img: 0, modo: 'kg', test: { kg: 8, reps: 10 }, ladder: baseStrengthLadder('kg'), step: 3 },
  ]

  const fa = { ...emptyFicha(), phone: '5492920555001', age: 64, motivo: 'EPOC moderado. Ingreso al programa por disnea de esfuerzo.', vmax: 5.5, fcmaxTrabajo: 120, consent: { ok: true, fecha: day(20) } }
  fa.pc6m = { m: 380, pct: 72, spo2: 89, bd: 5, bm: 4, fc: 118 }
  const fj = { ...emptyFicha(), phone: '5492920555002', age: 58, motivo: 'Post IAM con angioplastia. Fracción de eyección conservada.', vmax: 6.5, fcmaxTrabajo: 125, consent: { ok: true, fecha: day(30) } }
  fj.ergo = { mets: 8, fcpico: 150, sintomas: false, detalle: '' }

  const patients = [
    { id: 'pej1', first_name: 'Ana', last_name: 'Pérez (ejemplo)', owner_email: 'demo@rhcp', token: 'DEMOana123', link_active: true, archived: false, ficha: fa, plan: ana, created_at: ts(20), link_since: ts(20) },
    { id: 'pej2', first_name: 'Juan', last_name: 'Gómez (ejemplo)', owner_email: 'otro@rhcp', token: 'DEMOjuan456', link_active: false, archived: false, ficha: fj, plan: juan, created_at: ts(30) },
  ]
  const logs = [
    { id: 'l1', patient_id: 'pej1', date: day(6), created_at: ts(6), section: 'casa', source: 'paciente', kind: 'sesion', data: { items: { a1: { step: 1, bd: 3, bm: 3 }, f1: { step: 1, rir: 2 }, f2: { step: 0, rir: 1 } }, symptoms: [], obs: '' } },
    { id: 'l2', patient_id: 'pej1', date: day(4), created_at: ts(4), section: 'casa', source: 'paciente', kind: 'sesion', data: { items: { a1: { step: 1, bd: 4, bm: 3, fcmax: 112, spo2: 91 }, e1: { done: true, cx: 4 } }, symptoms: [], obs: '' } },
    { id: 'l3', patient_id: 'pej1', date: day(2), created_at: ts(2), section: 'casa', source: 'paciente', kind: 'sesion', data: { items: { a1: { step: 1, bd: 2, bm: 2, spo2: 90 }, f1: { step: 1, rir: 3 }, u1: { step: 0, rir: 2 } }, symptoms: ['aire'], obs: 'Hacía mucho viento.' } },
    { id: 'l4', patient_id: 'pej2', date: day(3), created_at: ts(3), section: 'presencial', source: 'profesional', kind: 'sesion', data: { basal: { spo2: 97, fc: 72, ta: '120/80' }, items: { a2: { step: 2, blocks: [{ bd: 3, bm: 3, fc: 110, spo2: 96 }, { bd: 3, bm: 3, fc: 114, spo2: 96 }], bd: 3, bm: 3 }, f3: { step: 3, rir: 2 } }, final: { spo2: 97, fc: 84, ta: '125/80' }, symptoms: [], obs: '' } },
    { id: 'l5', patient_id: 'pej2', date: day(1), created_at: ts(1), section: 'presencial', source: 'profesional', kind: 'sesion', data: { basal: { spo2: 97, fc: 70 }, items: { a2: { step: 2, blocks: [{ bd: 3, bm: 2, fc: 108, spo2: 97 }], bd: 3, bm: 2 }, f3: { step: 3, rir: 3 } }, final: {}, symptoms: [], obs: '' } },
  ]
  return {
    patients, logs, exercises,
    settings: { contacts: [{ name: 'Equipo RHCP', phone: '2920 555 000' }] },
    team: [{ email: 'demo@rhcp', name: 'Profesional demo', is_admin: true, active: true }],
    session: null,
  }
}
