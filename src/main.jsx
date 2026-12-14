import { render } from 'preact'
import { useRoute } from './ui/ui.jsx'
import { PatientApp } from './patient/PatientApp.jsx'
import { ProApp } from './pro/ProApp.jsx'
import './styles.css'

function App() {
  const r = useRoute()
  if (/type=recovery/.test(location.hash)) return <ProApp route={['clave']} />
  if (r[0] === 'p' && r[1]) return <PatientApp token={r[1]} sub={r[2]} />
  if (!r.length || /access_token/.test(r[0] || '')) {
    const t = localStorage.getItem('rhcp_patient_token')
    if (t && localStorage.getItem('rhcp_is_pro') !== '1') { location.replace(`#/p/${t}`); return null }
  }
  return <ProApp route={r} />
}

render(<App />, document.getElementById('app'))

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
}
