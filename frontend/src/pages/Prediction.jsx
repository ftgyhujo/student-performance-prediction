import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BrainCircuit, AlertTriangle, CheckCircle2, Lightbulb, Gauge } from 'lucide-react'
import api, { errMsg } from '../services/api'
import Scene3D from '../components/Scene3D'
import { PageTitle, Field, Spinner, Tilt, RiskBadge, Bar, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

const RISK_UI = {
  Low: { grad: 'from-emerald-500 to-teal-600', ring: '#10b981', emoji: '🟢' },
  Medium: { grad: 'from-amber-500 to-orange-600', ring: '#f59e0b', emoji: '🟠' },
  High: { grad: 'from-rose-600 to-red-600', ring: '#e11d48', emoji: '🔴' },
}
const FIELDS = [
  ['attendance_percentage', 'Attendance %', 0, 100],
  ['internal_marks', 'Internal Marks (/100)', 0, 100],
  ['assignment_marks', 'Assignment Marks %', 0, 100],
  ['previous_semester_score', 'Previous Semester Score %', 0, 100],
  ['failed_subjects', 'Failed Subjects', 0, 15],
  ['assignment_completion', 'Assignment Completion %', 0, 100],
]

export default function Prediction() {
  const { user } = useAuth(); const toast = useToast()
  const [params] = useSearchParams()
  const [students, setStudents] = useState([])
  const [studentId, setStudentId] = useState(params.get('student') || '')
  const [form, setForm] = useState({ attendance_percentage: 75, internal_marks: 60, assignment_marks: 65,
    previous_semester_score: 62, failed_subjects: 0, assignment_completion: 70 })
  const [useDb, setUseDb] = useState(true)
  const [result, setResult] = useState(null); const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState([])

  useEffect(() => {
    if (user.role !== 'student') {
      api.get('/students').then(r => {
        setStudents(r.data.data)
        if (!studentId && r.data.data[0]) setStudentId(String(r.data.data[0].id))
      }).catch(() => {})
    }
    api.get('/prediction/history').then(r => setHistory(r.data.data.slice(0, 10))).catch(() => {})
  }, [])

  const predict = async () => {
    setBusy(true); setResult(null)
    try {
      const payload = {}
      if (user.role === 'student') { if (!useDb) Object.assign(payload, form) }
      else if (studentId) { payload.student_id = Number(studentId); if (!useDb) Object.assign(payload, form) }
      else Object.assign(payload, form)
      const { data } = await api.post('/prediction/dropout', payload)
      setResult(data); toast(`${data.risk_category} risk predicted`)
      api.get('/prediction/history').then(r => setHistory(r.data.data.slice(0, 10))).catch(() => {})
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
  }
  const ui = result ? RISK_UI[result.risk_category] : null

  return (
    <div>
      <PageTitle title="Dropout Risk Prediction"
        sub="Random Forest / Logistic Regression / Decision Tree — best model by F1-score is used automatically" />
      <div className="grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Tilt max={2}>
            <div className="card">
              {user.role !== 'student' && (
                <Field label="Select Student">
                  <select className="input mb-4" value={studentId} onChange={e => setStudentId(e.target.value)}>
                    <option value="">— Manual input (no student) —</option>
                    {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.usn})</option>)}
                  </select>
                </Field>
              )}
              <label className="flex items-center gap-2.5 text-sm font-semibold mb-4 cursor-pointer">
                <input type="checkbox" checked={useDb} onChange={e => setUseDb(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600" />
                Use recorded attendance & marks from database
              </label>
              {!useDb && (
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {FIELDS.map(([k, label, min, max]) => (
                    <Field key={k} label={label}>
                      <input type="number" min={min} max={max} className="input" value={form[k]}
                        onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />
                    </Field>
                  ))}
                </div>
              )}
              <button disabled={busy} onClick={predict} className="btn-3d w-full !py-3.5 !text-base tracking-wide">
                <BrainCircuit size={20} /> {busy ? 'PREDICTING…' : 'PREDICT DROPOUT RISK'}
              </button>
              <p className="flex gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-4">
                <AlertTriangle size={16} className="shrink-0" />
                Predictions are estimates and require teacher review. They must not be treated as
                confirmed dropout decisions.
              </p>
            </div>
          </Tilt>

          <div className="card">
            <h3 className="font-extrabold text-navy-900 mb-3">Recent Prediction History</h3>
            {history.length === 0 && <p className="text-sm text-slate-500">No predictions yet.</p>}
            <ul className="space-y-2 text-sm">{history.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                <span className="min-w-0"><b className="block truncate">{p.student_name || 'Manual'}</b>
                  <span className="text-xs text-slate-500">{new Date(p.created_at).toLocaleString()}</span></span>
                <RiskBadge risk={p.risk_category} />
              </li>))}</ul>
          </div>
        </div>

        <div className="lg:col-span-3">
          {busy && <div className="card"><Spinner label="Running ML model…" /></div>}
          {!busy && !result && (
            <section className="glass-dark rounded-[2rem] shadow-depth overflow-hidden">
              <div className="p-6 pb-0 text-center">
                <h3 className="text-white font-black text-xl">AI Early-Warning Engine</h3>
                <p className="text-blue-200/85 text-sm">Select a student and run the prediction to see risk, probability, factors and support plan.</p>
              </div>
              <Scene3D height={330} />
            </section>
          )}
          {result && (
            <motion.div initial={{ y: 26, rotateX: 6, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }}
              className="space-y-5 scene-3d">
              <section className={`rounded-[2rem] shadow-depth p-6 md:p-8 text-white bg-gradient-to-br ${ui.grad} relative overflow-hidden`}>
                <div className="absolute -right-8 -top-14 w-56 h-56 rounded-full bg-white/20 blur-3xl" />
                <div className="relative flex flex-wrap items-center gap-6">
                  <div className="relative w-36 h-36 shrink-0">
                    <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                      <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="11" />
                      <motion.circle cx="60" cy="60" r="52" fill="none" stroke="#fff" strokeWidth="11"
                        strokeLinecap="round" strokeDasharray={2 * Math.PI * 52}
                        initial={{ strokeDashoffset: 2 * Math.PI * 52 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - result.risk_probability / 100) }}
                        transition={{ duration: 1 }} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-black">{result.risk_probability}%</span>
                      <span className="text-[11px] font-bold uppercase tracking-wide opacity-85">probability</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-[220px]">
                    <p className="text-sm font-bold uppercase tracking-widest opacity-85">
                      {result.student ? `${result.student.full_name} · ${result.student.usn}` : 'Manual Input'}
                    </p>
                    <h2 className="text-4xl md:text-5xl font-black mt-1">{ui.emoji} {result.risk_category} Risk</h2>
                    <p className="mt-2 text-white/90">
                      Predicted academic score <b>{result.predicted_score}</b> · {result.performance_category}
                      <br />Model: {result.model_name}
                    </p>
                  </div>
                </div>
                <div className="relative grid grid-cols-3 gap-3 mt-6">
                  {Object.entries(result.probabilities || {}).map(([k, v]) => (
                    <div key={k} className="bg-white/15 border border-white/25 rounded-2xl p-3 backdrop-blur">
                      <p className="text-xs font-bold uppercase">{k} Risk</p>
                      <p className="text-xl font-black">{v}%</p>
                      <Bar value={v} color="#fff" />
                    </div>
                  ))}
                </div>
              </section>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="card">
                  <h3 className="font-extrabold text-navy-900 mb-3 flex items-center gap-2">
                    <Gauge size={18} className="text-indigo-600" /> Contributing Factors</h3>
                  <ul className="space-y-2 text-sm">
                    {result.contributing_factors.map(f => (
                      <li key={f} className="flex gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                        <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />{f}</li>
                    ))}
                  </ul>
                  <div className="mt-4 space-y-2 text-sm">
                    {Object.entries(result.input_features).map(([k, v]) => (
                      <div key={k} className="flex justify-between border-b border-slate-100 pb-1.5">
                        <span className="text-slate-500 capitalize">{k.replaceAll('_', ' ')}</span><b>{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <h3 className="font-extrabold text-navy-900 mb-3 flex items-center gap-2">
                    <Lightbulb size={18} className="text-amber-500" /> Recommended Support</h3>
                  <ul className="space-y-2 text-sm">
                    {result.recommendations.map(r => (
                      <li key={r.text} className="flex gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                        <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span className="flex-1">{r.text}</span>
                        <span className={`badge shrink-0 ${r.priority === 'high' ? 'bg-rose-100 text-rose-700' : r.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{r.priority}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-500 mt-4">{result.disclaimer}</p>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}
