import { useEffect, useState } from 'preact/hooks'
import { api, MODE } from '../lib/api.js'
import { Btn, Field, Input, Loading, Card, Toaster, nav, toast } from '../ui/ui.jsx'
import { Patients } from './Patients.jsx'
import { PatientPage } from './PatientPage.jsx'
import { Library } from './Library.jsx'
import { Settings } from './Settings.jsx'
import { APP_NAME } from '../config.js'

export function ProApp({ route }) {
  const [me, setMe] = useState(undefined)
  const [lib, setLib] = useState(null)
  const [settings, setSettings] = useState({})

  const refreshMe = async () => {
    try {
      let m = await api.me()
      if (m && !m.isPro) { try { if (await api.bootstrap()) m = await api.me() } catch {} }
      if (m?.isPro) localStorage.setItem('rhcp_is_pro', '1')
      setMe(m)
    } catch (e) { setMe(null); toast(e.message) }
  }
  const loadLib = async () => { setLib(await api.listExercises()); setSettings(await api.getSettings()) }

  useEffect(() => { refreshMe(); return api.onAuth(() => refreshMe()) }, [])
  useEffect(() => { if (me?.isPro) loadLib() }, [me?.isPro])

  if (route[0] === 'clave') return <NewPassword />
  if (me === undefined) return <Loading />
  if (!me) return <Login onDone={refreshMe} />
  if (!me.isPro) {
    return (
      <div class="wrap-narrow" style="padding-top:60px">
        <Card>
          <h1>Usuario sin habilitar</h1>
          <p>Entraste como <b>{me.email}</b>. Pedile al administrador del programa que agregue tu email en Ajustes → Equipo.</p>
          <Btn kind="line" onClick={async () => { await api.signOut(); refreshMe() }}>Salir</Btn>
        </Card>
      </div>
    )
  }
  if (!lib) return <Loading />

  const page = route[0] || 'pacientes'
  const ctx = { me, lib, settings, reloadLib: loadLib }
  return (
    <div>
      {MODE === 'demo' && <div class="demo-bar no-print">Modo demostración: los datos son ficticios y quedan solo en este navegador.</div>}
      <div class="topbar no-print">
        <div class="topbar-in">
          <span class="brand" onClick={() => nav('#/pacientes')}>{APP_NAME}</span>
          <nav class="topnav row">
            <a href="#/pacientes" class={page === 'pacientes' || page === 'paciente' ? 'on' : ''}>Pacientes</a>
            <a href="#/biblioteca" class={page === 'biblioteca' ? 'on' : ''}>Biblioteca</a>
            <a href="#/ajustes" class={page === 'ajustes' ? 'on' : ''}>Ajustes</a>
          </nav>
          <button type="button" class="link-btn small" onClick={async () => { await api.signOut(); refreshMe(); nav('#/') }}>Salir</button>
        </div>
      </div>
      {page === 'paciente' ? <PatientPage id={route[1]} tab={route[2] || 'resumen'} {...ctx} />
        : page === 'biblioteca' ? <Library {...ctx} />
          : page === 'ajustes' ? <Settings {...ctx} onSettings={setSettings} />
            : <Patients {...ctx} />}
      <Toaster />
    </div>
  )
}

function Login({ onDone }) {
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setMsg('')
    try {
      if (mode === 'reset') { await api.resetPassword(email); setMsg('Te enviamos un mail para crear una contraseña nueva.') }
      else if (mode === 'up') { await api.signUp(email, pw); setMsg('Usuario creado. Si te llega un mail de confirmación, abrilo y después entrá.'); setMode('in') }
      else { await api.signIn(email, pw); await onDone() }
    } catch (e) { setMsg(e.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : e.message) }
    setBusy(false)
  }
  if (MODE === 'demo') {
    return (
      <div class="wrap-narrow" style="padding-top:60px">
        <Card class="stack">
          <h1>{APP_NAME}</h1>
          <p>Modo demostración. Los datos son ficticios y quedan solo en este navegador.</p>
          <Btn block onClick={async () => { await api.signIn('demo@rhcp'); onDone() }}>Entrar como profesional</Btn>
          <Btn block kind="ghost" onClick={() => nav('#/p/DEMOana123')}>Ver como paciente (Ana)</Btn>
        </Card>
      </div>
    )
  }
  return (
    <div class="wrap-narrow" style="padding-top:48px">
      <Card class="stack">
        <h1>{APP_NAME}</h1>
        <p class="muted">{mode === 'up' ? 'Crear usuario profesional' : mode === 'reset' ? 'Recuperar contraseña' : 'Ingreso de profesionales'}</p>
        <Field label="Email"><Input type="email" value={email} onInput={setEmail} autoComplete="email" /></Field>
        {mode !== 'reset' && <Field label="Contraseña" hint={mode === 'up' ? 'Mínimo 8 caracteres.' : ''}><Input type="password" value={pw} onInput={setPw} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onKeyDown={(e) => e.key === 'Enter' && go()} /></Field>}
        {msg && <p class="small" role="status">{msg}</p>}
        <Btn block disabled={busy || !email} onClick={go}>{mode === 'up' ? 'Crear usuario' : mode === 'reset' ? 'Enviar mail' : 'Entrar'}</Btn>
        <div class="row-sb small">
          {mode !== 'in' ? <button type="button" class="link-btn" onClick={() => setMode('in')}>Ya tengo usuario</button>
            : <button type="button" class="link-btn" onClick={() => setMode('up')}>Crear usuario</button>}
          {mode === 'in' && <button type="button" class="link-btn" onClick={() => setMode('reset')}>Olvidé la contraseña</button>}
        </div>
      </Card>
    </div>
  )
}

function NewPassword() {
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  return (
    <div class="wrap-narrow" style="padding-top:48px">
      <Card class="stack">
        <h1>Nueva contraseña</h1>
        <Field label="Contraseña nueva"><Input type="password" value={pw} onInput={setPw} /></Field>
        {msg && <p class="small">{msg}</p>}
        <Btn block disabled={pw.length < 8} onClick={async () => { try { await api.updatePassword(pw); setMsg('Listo.'); setTimeout(() => nav('#/pacientes'), 800) } catch (e) { setMsg(e.message) } }}>Guardar</Btn>
      </Card>
    </div>
  )
}
