// Constantes clínicas y escaleras base (editables por el profesional).

export const BORG = [
  { v: 0, w: 'Nada' }, { v: 0.5, w: 'Muy muy ligera' }, { v: 1, w: 'Muy ligera' },
  { v: 2, w: 'Ligera' }, { v: 3, w: 'Moderada' }, { v: 4, w: 'Algo severa' },
  { v: 5, w: 'Severa' }, { v: 6, w: 'Muy severa' }, { v: 7, w: 'Muy severa' },
  { v: 8, w: 'Muy muy severa' }, { v: 9, w: 'Muy muy severa' }, { v: 10, w: 'Máxima' },
]

export const SECTIONS = { casa: 'Casa', presencial: 'Presencial' }
export const BORG_DEFAULT = { casa: [3, 4], presencial: [4, 5] }

export const COMPONENTS = {
  aerobico: 'Aeróbico',
  fuerza: 'Fuerza',
  funcional: 'Funcionales',
  equilibrio: 'Equilibrio',
  flexibilidad: 'Flexibilidad',
  respiratorio: 'Respiratorios',
}
// Momento de la sesión. Opcional: sin bloque, el ejercicio se agrupa por tipo.
export const BLOCKS = { 1: 'Activación', 2: 'Principal', 3: 'Final' }
export const BLOCK_PAUSE = { 1: '1 min', 2: '2 min', 3: '1 min' }
export const PATIENT_COMPONENTS = {
  aerobico: 'Caminar o pedalear',
  fuerza: 'Fuerza',
  funcional: 'Ejercicios funcionales',
  equilibrio: 'Equilibrio',
  flexibilidad: 'Estiramientos',
  respiratorio: 'Respiratorios',
}

export const CATEGORIES = {
  fuerza: 'Fuerza', funcional: 'Funcional', core: 'Core',
  equilibrio: 'Equilibrio', flexibilidad: 'Flexibilidad', respiratorio: 'Respiratorio',
}

export const MODALITIES = { cinta: 'Cinta', bici: 'Bici', caminata: 'Caminata' }
export const METHODS = { MCV: 'MCV (continuo variable)', HIIT: 'HIIT', continuo: 'Continuo' }

export const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const DAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']

export const BALANCE_LEVELS = [
  'Base estable', 'Base reducida', 'En movimiento', 'Cambios de dirección', 'Perturbaciones', 'Doble tarea',
]

export const SYMPTOMS = [
  { id: 'pecho', label: 'Dolor de pecho', alarm: true },
  { id: 'mareo', label: 'Mareo', alarm: true },
  { id: 'aire', label: 'Falta de aire' },
  { id: 'palpitaciones', label: 'Palpitaciones' },
  { id: 'dolor', label: 'Dolor' },
  { id: 'frenar', label: 'Tuve que frenar' },
]

// Escaleras aeróbicas. Tiempos en segundos.
export function baseAerobicLadder(method) {
  if (method === 'HIIT') {
    const out = []
    for (const t of [35, 60]) {
      for (const [reps, sets] of [[5, 3], [7, 2], [10, 2]]) {
        out.push({ k: 'HIIT', w: { pct: 100, t }, r: { pct: 0, t }, reps, sets, macro: 180 })
      }
    }
    return out
  }
  if (method === 'continuo') {
    return [20, 25, 30].map((m) => ({ k: 'continuo', w: { pct: 80, t: m * 60 }, reps: 1 }))
  }
  const mcv = [[4, 3], [5, 3], [4, 5], [3, 7], [2, 10]].map(([reps, m]) => ({
    k: 'MCV', w: { pct: 80, t: m * 60 }, r: { pct: 50, t: 180 }, reps,
  }))
  mcv.push({ k: 'continuo', w: { pct: 80, t: 30 * 60 }, reps: 1 })
  return mcv
}

// Escalera de fuerza: repeticiones → series → intensidad (tope 85 %).
export function baseStrengthLadder(modo) {
  const out = []
  if (modo === 'kg') {
    for (const pct of [70, 80, 85]) for (const sets of [2, 3]) for (const reps of [8, 10, 12]) out.push({ pct, sets, reps })
  } else {
    for (const pct of [70, 80, 85]) for (const sets of [2, 3]) out.push({ pct, sets })
  }
  return out
}

// Textos por defecto tomados del plan de verano del programa (editables en Ajustes y en cada plan).
export const DEFAULT_CARE = `Entrená solo si te sentís bien: esperá 2 días después de un resfrío o una gripe.
Esperá 2 horas después de comer. Sin alcohol, y sin cafeína en las 2 horas previas.
Con calor, entrená temprano. Tomá agua, salvo que tu médico te haya limitado los líquidos.
Dolor muscular: es normal al día siguiente de la fuerza. Es más fuerte entre el primer y el tercer día y se va solo.`
export const DEFAULT_SIGNS = `Dolor, presión u opresión en el pecho, el brazo, la mandíbula o la espalda.
Mareo, debilidad intensa o sensación de que te baja la presión.
Latidos muy rápidos o irregulares, distintos de los habituales.
Falta de aire que no te deja hablar.
Sudor frío, palidez o náuseas.
No podés terminar la sesión, o sentís fatiga el resto del día.`
export const DEFAULT_ALARM = `Si aparece una señal, pará el ejercicio, sentate y descansá.
Si los síntomas se te pasan, no sigas con el ejercicio ese día y avisanos por WhatsApp.
Si el dolor de pecho, el mareo u otro síntoma no cede en 5 minutos de reposo, llamá al 911 y no te quedes sin compañía.`

export function emptyPlan() {
  return {
    sections: {
      casa: { on: true, borg: [...BORG_DEFAULT.casa], freq: { aerobico: 3, fuerza: 2, funcional: 2, equilibrio: 3, flexibilidad: 3, respiratorio: 3 }, items: [] },
      presencial: { on: false, borg: [...BORG_DEFAULT.presencial], freq: { aerobico: 2, fuerza: 2, funcional: 2, equilibrio: 2, flexibilidad: 2, respiratorio: 2 }, items: [] },
    },
    care: '',
    signs: '',
    alarm: '',
    contacts: [],
    message: '',
  }
}

export const TI_TIPOS = { cinta: 'Cinta', bici: 'Bici o elíptico', shuttle: 'Shuttle test' }

export const SEXOS = { '': 'Sin cargar', mujer: 'Mujer', varon: 'Varón' }

export function emptyFicha() {
  return {
    phone: '', age: '', sexo: '', motivo: '', medicacion: '', betabloqueantes: false,
    pc6m: { m: '', pct: '', spo2: '', bd: '', bm: '', fc: '' },
    ergo: { mets: '', fcpico: '', sintomas: false, detalle: '' },
    fcmaxTrabajo: '',
    vmax: '',
    ti: { tipo: 'cinta', nivel: '', rpm: '', metros: '', vel: '', bd: '', bm: '', fc: '' },
    entrenamiento: { metodo: '', pct: '', valores: '' },
    o2: { usa: false, reposo: '', esfuerzo: '' },
    consent: { ok: false, fecha: '' },
  }
}

export function uid(n = 8) {
  const a = 'abcdefghijkmnopqrstuvwxyz23456789'
  const b = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(b, (x) => a[x % a.length]).join('')
}

export function newToken() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const b = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(b, (x) => a[x % a.length]).join('')
}
