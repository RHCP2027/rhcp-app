# Mi plan RHCP

App web (PWA) de ejercicios para pacientes del programa de rehabilitación cardiorrespiratoria RHCP UNRN.

- **Paciente:** entra con su link personal (`#/p/<token>`), sin usuario. Ve qué le toca, registra Borg, repeticiones en reserva y síntomas.
- **Profesionales:** entran con email y contraseña. Ficha, plan por escalones (casa y presencial), sesión presencial, avisos y biblioteca.

## Técnica
- Preact + Vite. Se publica en GitHub Pages con `.github/workflows/deploy.yml` en cada cambio de `main`.
- Datos en Supabase (proyecto `rhcp-app`, São Paulo). Esquema en `supabase/schema.sql`. Acceso protegido por RLS: solo emails habilitados en la tabla `professionals`. El paciente accede solo por las funciones `patient_view`, `patient_add_log` y `patient_advance` con su token.
- `npm run dev` para desarrollo. `VITE_DEMO=1 npm run dev` corre con datos ficticios en el navegador.
- Reglas clínicas (dosis, progresión y avisos): `src/lib/engine.js` y `src/lib/defaults.js`, según la especificación aprobada.
