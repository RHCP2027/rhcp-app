// Datos públicos de conexión a Supabase (la clave publicable es pública por diseño; los datos los protege RLS).
// Con VITE_DEMO=1 la app corre en modo demostración, con datos ficticios en el navegador.
const DEMO = import.meta.env.VITE_DEMO === '1'
export const SUPABASE_URL = DEMO ? '' : 'https://mdtuapcrgqmreckqnpep.supabase.co'
export const SUPABASE_ANON_KEY = DEMO ? '' : 'sb_publishable_EtlYZSuXKUN3BnKgmoIV-Q_Iq8YzD8q'
export const APP_NAME = 'Mi plan RHCP'
