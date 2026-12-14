import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Users, UserCheck, AlertTriangle, Siren, CalendarCheck, Award, ArrowRight, Activity
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts'
import api, { errMsg } from '../services/api'
import Scene3D from '../components/Scene3D'
import { Tilt, Spinner, RiskBadge, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

// Real timetable: SSIT Dept. of ISE, Sem 5 Section A, Room 209 (Sir M.V. Block), 2026-27
const TIMETABLE = [
  ['MON', 'OE', 'ES & IoT', 'PE1', 'CN', 'CN Lab A1 / ES&IoT Lab A2'],
  ['TUE', 'OE', 'IE', 'ES & IoT', 'PE1', 'MLT Lab A3 (2:15–5:15)'],
  ['WED', 'OE', 'MLT', 'IE', 'CN', 'MLT Lab A1 (2:15–5:15)'],
  ['THU', 'MLT', 'CN', 'MLT', 'ES & IoT', 'Counselling (2:15)'],
  ['FRI', 'PE1', 'CN Lab A3 / ES&IoT Lab A1', '', 'MLT Lab A2', ''],
  ['SAT', 'PE1', 'MLT', 'ES & IoT', 'CN', ''],
]

const COLORS = { Low: '#10b981', Medium: '#f59e0b', High: '#e11d48' }

function Stat({ icon: Icon, label, value, suffix, gradient, delay }) {
  return (
    <motion.div initial={{ y: 22, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay }}>
      <Tilt>
        <div className="card !p-5 h-full">
          <div className="layer-3d flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
              <p className="text-3xl font-black text-navy-900 mt-1">{value}<span className="text-base text-slate-400">{suffix}</span></p>
            </div>
            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg`}>
              <Icon className="text-white" size={23} />
            </div>
          </div>
        </div>
      </Tilt>
    </motion.div>
  )
}

const ChartCard = ({ title, children, className = '' }) => (
  <div className={`card ${className}`}>
    <h3 className="font-extrabold text-navy-900 mb-3">{title}</h3>
    <div className="h-64">{children}</div>
  </div>
)

export default function Dashboard() {
  const { user } = useAuth(); const toast = useToast()
  const [d, setD] = useState(null); const [metrics, setMetrics] = useState(null)
  useEffect(() => {
    api.get('/analytics/dashboard').then(r => setD(r.data)).catch(e => toast(errMsg(e), 'error'))
    api.get('/ml/metrics').then(r => setMetrics(r.data)).catch(() => {})
  }, [])
  if (!d) return <Spinner label="Loading dashboard from database…" />
  const s = d.stats
  const best = metrics?.metrics?.find(m => m.model_name === metrics.best_classifier)
  const reg = metrics?.metrics?.find(m => m.model_type === 'regression')

  return (
    <div className="space-y-5">
      {/* 3D hero */}
      <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
        className="glass-dark rounded-[2rem] shadow-depth overflow-hidden relative">
        <div className="grid md:grid-cols-2 items-center">
          <div className="p-6 md:p-9 relative z-10">
            <p className="badge bg-cyan-400/20 text-cyan-200 mb-3">Sri Siddhartha Institute of Technology · ISE</p>
            <h1 className="text-3xl md:text-4xl font-black text-white leading-tight">
              Welcome, {user?.name?.split(' ')[0]} 👋
            </h1>
            <p className="text-blue-100/85 mt-2 max-w-md text-sm md:text-base">
              {s.high_risk} high-risk and {s.at_risk - s.high_risk} medium-risk students need support.
              Predictions guide teacher review — they never decide a student's future.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <Link to="/prediction" className="btn-3d">Run Prediction <ArrowRight size={17} /></Link>
              <Link to="/analytics" className="btn-ghost !bg-white/10 !border-white/25 !text-white">View Analytics</Link>
            </div>
            {best && (
              <p className="text-xs text-blue-200/75 mt-4">
                Best model: <b className="text-white">{metrics.best_classifier}</b> · accuracy {(best.accuracy * 100).toFixed(1)}%
                {reg && <> · performance R² {reg.r2}</>}
                {metrics.is_synthetic && ' · trained on labelled synthetic demo data'}
              </p>
            )}
          </div>
          <div className="hidden md:block"><Scene3D height={300} /></div>
        </div>
      </motion.section>

      <div className="grid grid-cols-2 xl:grid-cols-6 gap-4">
        <Stat icon={Users} label="Total Students" value={s.total_students} gradient="from-blue-500 to-indigo-600" delay={0} />
        <Stat icon={UserCheck} label="Active Students" value={s.active_students} gradient="from-emerald-500 to-teal-600" delay={0.05} />
        <Stat icon={AlertTriangle} label="Students at Risk" value={s.at_risk} gradient="from-amber-500 to-orange-600" delay={0.1} />
        <Stat icon={Siren} label="High-Risk" value={s.high_risk} gradient="from-rose-500 to-red-600" delay={0.15} />
        <Stat icon={CalendarCheck} label="Avg Attendance" value={s.avg_attendance} suffix="%" gradient="from-cyan-500 to-blue-600" delay={0.2} />
        <Stat icon={Award} label="Avg Score" value={s.avg_score} gradient="from-violet-500 to-purple-600" delay={0.25} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <ChartCard title="Dropout-Risk Distribution">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={d.risk_distribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88}
                paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
                {d.risk_distribution.map(r => <Cell key={r.name} fill={COLORS[r.name]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Department-Wise Performance" className="lg:col-span-2">
          <ResponsiveContainer>
            <BarChart data={d.department_performance}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="department" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} /><Tooltip /><Legend />
              <Bar dataKey="avg_score" name="Avg Score" fill="#6366f1" radius={[8, 8, 0, 0]} />
              <Bar dataKey="avg_attendance" name="Avg Attendance %" fill="#22d3ee" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Semester-Wise Performance" className="lg:col-span-2">
          <ResponsiveContainer>
            <LineChart data={d.semester_performance}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="semester" />
              <YAxis domain={[0, 100]} /><Tooltip /><Legend />
              <Line type="monotone" dataKey="avg_score" name="Avg Score" stroke="#7c3aed" strokeWidth={3} dot={{ r: 5 }} />
              <Line type="monotone" dataKey="avg_attendance" name="Avg Attendance %" stroke="#06b6d4" strokeWidth={3} dot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Attendance Analysis">
          <ResponsiveContainer>
            <BarChart data={d.attendance_bands}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="band" /><YAxis allowDecimals={false} /><Tooltip />
              <Bar dataKey="students" name="Students" fill="#3b82f6" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card lg:col-span-1">
          <h3 className="font-extrabold text-navy-900 mb-3">⚠ Students Requiring Attention</h3>
          {d.attention.length === 0 && <p className="text-sm text-slate-500">No medium/high-risk students. 🎉</p>}
          <ul className="space-y-2">
            {d.attention.map(a => (
              <li key={a.id}>
                <Link to={`/students/${a.id}`} className="flex items-center gap-3 rounded-2xl bg-white/80 border border-slate-100 p-3 transition hover:-translate-y-0.5 hover:shadow-md">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white font-black flex items-center justify-center shrink-0">
                    {a.full_name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-sm truncate">{a.full_name}</span>
                    <span className="block text-xs text-slate-500">{a.usn} · Att {a.attendance_percentage}% · Score {a.average_score}</span>
                  </span>
                  <RiskBadge risk={a.risk_category} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3">Recent Predictions</h3>
          <ul className="space-y-2 text-sm">
            {d.recent_predictions.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                <span className="min-w-0"><b className="block truncate">{p.student_name}</b>
                  <span className="text-xs text-slate-500">{p.prediction_type} · score {p.predicted_score ?? '—'}</span></span>
                <RiskBadge risk={p.risk_category} />
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3 flex items-center gap-2"><Activity size={18} className="text-indigo-600" /> Recent Activity</h3>
          {d.recent_activity.length === 0
            ? <ul className="space-y-2 text-sm">{d.recent_students.map(s2 => (
                <li key={s2.id} className="rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                  <b>{s2.full_name}</b> <span className="text-slate-500">· {s2.department} · Sem {s2.semester}</span></li>))}
              </ul>
            : <ul className="space-y-2 text-sm">{d.recent_activity.map(a => (
                <li key={a.id} className="rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                  <b>{a.action}</b> <span className="text-slate-500">— {a.details || a.user}</span>
                  <span className="block text-xs text-slate-400">{new Date(a.created_at).toLocaleString()}</span></li>))}
              </ul>}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h3 className="font-extrabold text-navy-900 mb-1">Class Timetable — ISE Sem 5, Section A</h3>
        <p className="text-xs text-slate-500 mb-3">Room 209 (Sir M.V. Block) · Odd Semester 2026-27 · Friday MLT in Room 111</p>
        <table className="w-full text-sm min-w-[640px]">
          <thead><tr className="text-left text-slate-500">
            <th className="py-2 pr-3">Day</th><th className="py-2 pr-3">9:00–10:00</th>
            <th className="py-2 pr-3">10:00–11:00</th><th className="py-2 pr-3">11:15–12:15</th>
            <th className="py-2 pr-3">12:15–1:15</th><th className="py-2">Afternoon (2:15–5:15)</th>
          </tr></thead>
          <tbody>{TIMETABLE.map(r => (
            <tr key={r[0]} className="border-t border-slate-100">
              <td className="py-2 pr-3 font-extrabold text-navy-900">{r[0]}</td>
              {r.slice(1).map((c, i) => <td key={i} className="py-2 pr-3">{c || '—'}</td>)}
            </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
