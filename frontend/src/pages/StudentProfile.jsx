import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, BrainCircuit, FileDown, Mail, Phone, CalendarCheck, Award, XCircle } from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts'
import api, { errMsg, download } from '../services/api'
import { Spinner, Bar as Progress, RiskBadge, Tilt, useToast } from '../components/ui'

export default function StudentProfile() {
  const { id } = useParams(); const navigate = useNavigate(); const toast = useToast()
  const [s, setS] = useState(null)
  useEffect(() => {
    api.get(`/students/${id}`).then(r => setS(r.data)).catch(e => toast(errMsg(e), 'error'))
  }, [id])
  if (!s) return <Spinner label="Loading student profile…" />
  const latest = s.predictions?.[0]
  const radar = s.marks.map(m => ({ subject: m.subject.split(' ').slice(0, 2).join(' '), score: m.final_score }))

  return (
    <div className="space-y-5">
      <button className="btn-ghost" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>

      <section className="glass-dark rounded-[2rem] shadow-depth p-6 md:p-8 text-white relative overflow-hidden">
        <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="float-3d w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-400 via-blue-600 to-violet-600
                          flex items-center justify-center text-3xl font-black shadow-depth shrink-0">
            {s.full_name.split(' ').map(w => w[0]).slice(0, 2).join('')}
          </div>
          <div className="flex-1 min-w-[220px]">
            <h1 className="text-3xl font-black">{s.full_name}</h1>
            <p className="text-blue-200">{s.usn} · {s.department} · Semester {s.semester} · {s.academic_year}</p>
            <p className="text-sm text-blue-200/85 flex flex-wrap gap-x-4 mt-1">
              <span className="inline-flex items-center gap-1"><Mail size={14} />{s.email}</span>
              {s.phone && <span className="inline-flex items-center gap-1"><Phone size={14} />{s.phone}</span>}
            </p>
          </div>
          {latest && (
            <div className="text-center bg-white/10 border border-white/20 rounded-3xl px-5 py-4 backdrop-blur">
              <p className="text-xs font-bold uppercase tracking-wide text-blue-200">Latest Risk</p>
              <p className="mt-1"><RiskBadge risk={latest.risk_category} /></p>
              <p className="text-sm mt-1">{latest.risk_probability}% · Predicted score <b>{latest.predicted_score}</b></p>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Link to={`/prediction?student=${s.id}`} className="btn-3d"><BrainCircuit size={16} /> Predict Risk</Link>
            <button className="btn-ghost !bg-white/10 !border-white/25 !text-white"
              onClick={() => download(`/reports/student/${s.id}?format=pdf`, `student_${s.usn}_report.pdf`)
                .catch(e => toast(errMsg(e), 'error'))}>
              <FileDown size={16} /> PDF Report
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[[CalendarCheck, 'Attendance', `${s.attendance_percentage}%`, s.attendance_percentage],
          [Award, 'Average Score', s.average_score, s.average_score],
          [XCircle, 'Failed Subjects', s.failed_subjects, Math.max(0, 100 - s.failed_subjects * 25)]].map(([Icon, label, val, pct]) => (
          <Tilt key={label}><div className="card h-full">
            <div className="layer-3d">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400"><Icon size={16} />{label}</p>
              <p className="text-3xl font-black text-navy-900 my-2">{val}</p>
              <Progress value={pct} />
            </div>
          </div></Tilt>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3">Subject-Wise Performance</h3>
          <div className="h-64"><ResponsiveContainer>
            <BarChart data={s.marks}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="subject" tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={55} />
              <YAxis domain={[0, 100]} /><Tooltip />
              <Bar dataKey="final_score" name="Final Score" fill="#6366f1" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </div>
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3">Academic Progress (Semester Results)</h3>
          <div className="h-64"><ResponsiveContainer>
            {s.semester_results.length ? (
              <LineChart data={s.semester_results}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="semester" />
                <YAxis domain={[0, 100]} /><Tooltip />
                <Line type="monotone" dataKey="percentage" name="Percentage" stroke="#7c3aed" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            ) : (
              <RadarChart data={radar}>
                <PolarGrid /><PolarAngleAxis dataKey="subject" tick={{ fontSize: 10 }} />
                <Radar dataKey="score" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.35} /><Tooltip />
              </RadarChart>
            )}
          </ResponsiveContainer></div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card !p-0 overflow-hidden">
          <h3 className="font-extrabold text-navy-900 p-5 pb-2">Attendance by Subject</h3>
          <table className="data"><thead><tr><th>Subject</th><th>Present / Total</th><th>%</th></tr></thead>
            <tbody>{s.attendance.map(a => (
              <tr key={a.id}><td>{a.subject}</td><td>{a.present_classes} / {a.total_classes}</td>
                <td className="w-32"><b>{a.percentage}%</b><Progress value={a.percentage} /></td></tr>))}
            </tbody></table>
        </div>
        <div className="card !p-0 overflow-hidden">
          <h3 className="font-extrabold text-navy-900 p-5 pb-2">Marks by Subject</h3>
          <table className="data"><thead><tr><th>Subject</th><th>IA1</th><th>IA2</th><th>Assign</th><th>Prac</th><th>Final</th></tr></thead>
            <tbody>{s.marks.map(m => (
              <tr key={m.id}><td>{m.subject}</td><td>{m.internal1}</td><td>{m.internal2}</td>
                <td>{m.assignment}</td><td>{m.practical}</td>
                <td><b className={m.failed ? 'text-rose-600' : 'text-emerald-600'}>{m.final_score}</b></td></tr>))}
            </tbody></table>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3">Prediction History</h3>
          {s.predictions.length === 0 && <p className="text-sm text-slate-500">No predictions yet.</p>}
          <ul className="space-y-2 text-sm">{s.predictions.map(p => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
              <span><b className="capitalize">{p.prediction_type}</b>
                <span className="text-slate-500"> · {new Date(p.created_at).toLocaleDateString()} · score {p.predicted_score ?? '—'}</span></span>
              <RiskBadge risk={p.risk_category} />
            </li>))}</ul>
        </div>
        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-3">Recommendations</h3>
          {s.recommendations.length === 0 && <p className="text-sm text-slate-500">Run a prediction to generate recommendations.</p>}
          <ul className="space-y-2 text-sm">{s.recommendations.slice(0, 8).map(r => (
            <li key={r.id} className="rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5 flex gap-2">
              <span className={`badge shrink-0 ${r.priority === 'high' ? 'bg-rose-100 text-rose-700' : r.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{r.priority}</span>
              <span className={r.is_done ? 'line-through text-slate-400' : ''}>{r.text}</span>
            </li>))}</ul>
        </div>
      </div>
    </div>
  )
}
