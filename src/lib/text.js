// Mayúscula al inicio de cada oración.
export function capSentences(t) {
  return String(t || '').replace(/(^\s*|[.!?]\s+|\n\s*)([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase())
}
export const lines = (t) => String(t || '').split('\n').map((s) => s.trim()).filter(Boolean)
