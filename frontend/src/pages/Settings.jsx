import { useEffect, useState } from 'react'
import { Save, KeyRound, Server, Database, BrainCircuit } from 'lucide-react'
import api, { errMsg } from '../services/api'
import { PageTitle, Field, Tilt, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

export default function Settings() {
  const { user, setUser } = useAuth(); const toast = useToast()
  const [name, setName] = useState(user?.name || '')
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [health, setHealth] = useState(null); const [metrics, setMetrics] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get('/health').then(r => setHealth(r.data)).catch(() => setHealth({ status: 'unreachable' }))
    api.get('/ml/metrics').then(r => setMetrics(r.data)).catch(() => {})
  }, [])

  const saveProfile = async e => {
    e.preventDefault(); setBusy(true)
    try {
      const { data } = await api.put('/auth/profile', { name })
      setUser(data); localStorage.setItem('user', JSON.stringify(data)); toast('Profile updated')
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  const savePassword = async e => {
    e.preventDefault(); setBusy(true)
    try {
      await api.put('/auth/profile', pw)
      setPw({ current_password: '', new_password: '' }); toast('Password changed')
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Settings" sub="Profile, password and system information" />
      <div className="grid lg:grid-cols-2 gap-5">
        <Tilt max={1.5}><div className="card h-full">
          <h3 className="font-extrabold text-navy-900 mb-4">My Profile</h3>
          <form onSubmit={saveProfile} className="space-y-4">
            <Field label="Name"><input required className="input" value={name} onChange={e => setName(e.target.value)} /></Field>
            <Field label="Email"><input className="input" value={user?.email || ''} disabled /></Field>
            <Field label="Role"><input className="input capitalize" value={user?.role || ''} disabled /></Field>
            <button disabled={busy} className="btn-3d"><Save size={16} /> Save Profile</button>
          </form>
          <hr className="my-6 border-slate-100" />
          <h3 className="font-extrabold text-navy-900 mb-4 flex items-center gap-2"><KeyRound size={18} /> Change Password</h3>
          <form onSubmit={savePassword} className="space-y-4">
            <Field label="Current Password">
              <input required type="password" className="input" value={pw.current_password}
                onChange={e => setPw(p => ({ ...p, current_password: e.target.value }))} /></Field>
            <Field label="New Password (min 8)">
              <input required type="password" className="input" value={pw.new_password}
                onChange={e => setPw(p => ({ ...p, new_password: e.target.value }))} /></Field>
            <button disabled={busy} className="btn-3d">Change Password</button>
          </form>
        </div></Tilt>

        <div className="space-y-5">
          <div className="card">
            <h3 className="font-extrabold text-navy-900 mb-3 flex items-center gap-2"><Server size={18} className="text-indigo-600" /> System Status</h3>
            <ul className="text-sm space-y-2">
              <li className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Backend API</span>
                <span className={`badge ${health?.status === 'ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{health?.status || 'checking…'}</span></li>
              <li className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Database</span>
                <b className="flex items-center gap-1"><Database size={15} />{health?.database === 'mysql' ? 'MySQL' : 'SQLite demo fallback (set USE_MYSQL=1)'}</b></li>
              <li className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Authentication</span><b>JWT · 8h expiry · hashed passwords</b></li>
              <li className="flex justify-between"><span className="text-slate-500">ML Model in Use</span>
                <b className="flex items-center gap-1"><BrainCircuit size={15} />{metrics?.best_classifier || '—'}</b></li>
            </ul>
          </div>
          <div className="card">
            <h3 className="font-extrabold text-navy-900 mb-2">Responsible Use</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Predictions in this system are early-warning indicators to help teachers support students.
              They are estimates based on recorded academic data, require human review, and must never be
              used as automatic decisions about a student's education. Student records are visible only
              to authorised roles, and students can access only their own information.
            </p>
          </div>
          <div className="card">
            <h3 className="font-extrabold text-navy-900 mb-2">Technology Stack</h3>
            <div className="flex flex-wrap gap-2">
              {['React + Vite', 'Tailwind CSS', 'Three.js 3D', 'Framer Motion', 'Recharts', 'Flask REST API',
                'Flask-JWT-Extended', 'SQLAlchemy', 'MySQL', 'Scikit-learn', 'Pandas', 'Joblib',
                'ReportLab', 'OpenPyXL'].map(t => (
                <span key={t} className="badge bg-indigo-100 text-indigo-700">{t}</span>))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
