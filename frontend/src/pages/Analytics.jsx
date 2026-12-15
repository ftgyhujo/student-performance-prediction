import { useEffect, useState } from 'react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  PieChart, Pie, Cell, LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis, AreaChart, Area
} from 'recharts'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, RiskBadge, useToast } from '../components/ui'

const COLORS = { Low: '#10b981', Medium: '#f59e0b', High: '#e11d48' }
const Card = ({ title, children, className = '' }) => (
  <div className={`card ${className}`}>
    <h3 className="font-extrabold text-navy-900 mb-3">{title}</h3>
    <div className="h-72">{children}</div>
  </div>
)



// Macro-averaged specificity (true negative rate) computed from the confusion matrix
function specificity(cm) {
  if (!cm || !cm.length) return '—'
  const total = cm.flat().reduce((a, b) => a + b, 0)
  const specs = cm.map((row, i) => {
    const tp = row[i]
    const fn = row.reduce((a, b) => a + b, 0) - tp
    const fp = cm.reduce((a, r) => a + r[i], 0) - tp
    const tn = total - tp - fn - fp
    return tn / (tn + fp)
  })
  return (specs.reduce((a, b) => a + b, 0) / specs.length).toFixed(4)
}

const SCALABILITY = {
  'Random Forest Classifier': ['High', 'bg-emerald-100 text-emerald-700', 'Parallel trees; scales well to large student datasets'],
  'Logistic Regression': ['Very High', 'bg-teal-100 text-teal-700', 'Linear model; fastest training & prediction at scale'],
  'Decision Tree Classifier': ['Medium', 'bg-amber-100 text-amber-700', 'Fast prediction, but accuracy drops as data grows'],
  'Random Forest Regressor': ['High', 'bg-emerald-100 text-emerald-700', 'Parallel trees; scales well to large student datasets'],
}
function Scalability({ model }) {
  const [label, cls, note] = SCALABILITY[model] || ['—', 'bg-slate-100 text-slate-600', '']
  return <span title={note}><span className={`badge ${cls}`}>{label}</span><span className="block text-xs font-normal text-slate-500 mt-1 max-w-[220px]">{note}</span></span>
}

export default function Analytics() {
  const toast = useToast()
  const [d, setD] = useState(null); const [risk, setRisk] = useState(null); const [metrics, setMetrics] = useState(null)
  useEffect(() => {
    api.get('/analytics/dashboard').then(r => setD(r.data)).catch(e => toast(errMsg(e), 'error'))
    api.get('/analytics/dropout-risk').then(r => setRisk(r.data)).catch(() => {})
    api.get('/ml/metrics').then(r => setMetrics(r.data)).catch(() => {})
  }, [])
  if (!d) return <Spinner label="Loading analytics…" />

  return (
    <div>
      <PageTitle title="Performance Analytics" sub="All charts are computed live from database records" />
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Department-Wise Performance">
          <ResponsiveContainer><BarChart data={d.department_performance}>
            <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="department" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} /><Tooltip /><Legend />
            <Bar dataKey="avg_score" name="Avg Score" fill="#6366f1" radius={[8, 8, 0, 0]} />
            <Bar dataKey="avg_attendance" name="Avg Attendance %" fill="#22d3ee" radius={[8, 8, 0, 0]} />
          </BarChart></ResponsiveContainer>
        </Card>
        <Card title="Dropout-Risk Distribution">
          <ResponsiveContainer><PieChart>
            <Pie data={d.risk_distribution} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100}
              paddingAngle={3} label={({ name, value }) => `${name}: ${value}`}>
              {d.risk_distribution.map(r => <Cell key={r.name} fill={COLORS[r.name]} />)}
            </Pie><Tooltip />
          </PieChart></ResponsiveContainer>
        </Card>
        <Card title="Semester-Wise Trend">
          <ResponsiveContainer><AreaChart data={d.semester_performance}>
            <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.5} /><stop offset="100%" stopColor="#7c3aed" stopOpacity={0.05} />
            </linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="semester" /><YAxis domain={[0, 100]} />
            <Tooltip /><Legend />
            <Area type="monotone" dataKey="avg_score" name="Avg Score" stroke="#7c3aed" strokeWidth={3} fill="url(#g1)" />
            <Area type="monotone" dataKey="avg_attendance" name="Avg Attendance %" stroke="#06b6d4" strokeWidth={3} fill="none" />
          </AreaChart></ResponsiveContainer>
        </Card>
        <Card title="Subject-Wise Average Marks">
          <ResponsiveContainer><RadarChart data={d.subject_performance}>
            <PolarGrid /><PolarAngleAxis dataKey="subject" tick={{ fontSize: 10 }} />
            <Radar dataKey="avg_score" name="Avg Score" stroke="#2563eb" fill="#2563eb" fillOpacity={0.35} />
            <Tooltip />
          </RadarChart></ResponsiveContainer>
        </Card>
        <Card title="Attendance Comparison (Bands)" className="lg:col-span-2">
          <ResponsiveContainer><BarChart data={d.attendance_bands}>
            <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="band" /><YAxis allowDecimals={false} /><Tooltip />
            <Bar dataKey="students" name="Students" radius={[10, 10, 0, 0]}>
              {d.attendance_bands.map((b, i) => (
                <Cell key={b.band} fill={['#e11d48', '#f59e0b', '#3b82f6', '#10b981'][i]} />))}
            </Bar>
          </BarChart></ResponsiveContainer>
        </Card>
      </div>

      {metrics && (
        <div className="card mt-5 !p-0 overflow-x-auto">
          <h3 className="font-extrabold text-navy-900 p-5 pb-2">Machine Learning Model Evaluation
            <span className="text-xs font-semibold text-slate-500"> — 80/20 stratified split
              {metrics.is_synthetic && ' · labelled synthetic demo dataset (not real outcomes)'}</span></h3>
          <table className="data min-w-[760px]">
            <thead><tr><th>Model</th><th>Type</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>Specificity</th><th>F1</th><th>MAE</th><th>RMSE</th><th>R²</th><th>Scalability</th></tr></thead>
            <tbody>{metrics.metrics.map(m => (
              <tr key={m.model_name} className={m.model_name === metrics.best_classifier ? 'bg-indigo-50/70 font-semibold' : ''}>
                <td>{m.model_name}{m.model_name === metrics.best_classifier && <span className="badge bg-indigo-100 text-indigo-700 ml-2">In use</span>}</td>
                <td className="capitalize">{m.model_type}</td>
                <td>{m.accuracy ?? '—'}</td><td>{m.precision ?? '—'}</td><td>{m.recall ?? '—'}</td><td>{specificity(m.confusion_matrix)}</td>
                <td>{m.f1_score ?? '—'}</td><td>{m.mae ?? '—'}</td><td>{m.rmse ?? '—'}</td><td>{m.r2 ?? '—'}</td><td><Scalability model={m.model_name} /></td>
              </tr>))}</tbody>
          </table>
          {metrics.metrics.filter(m => m.confusion_matrix).map(m => (
            <div key={m.model_name} className="px-5 py-3 border-t border-slate-100 text-sm">
              <b>{m.model_name}</b> confusion matrix (Low/Medium/High):{' '}
              <code className="bg-slate-100 rounded px-2 py-0.5">{JSON.stringify(m.confusion_matrix)}</code>
            </div>
          ))}
        </div>
      )}

      {risk && (
        <div className="card mt-5 !p-0 overflow-x-auto">
          <h3 className="font-extrabold text-navy-900 p-5 pb-2">Student Risk Ranking (latest prediction per student)</h3>
          <table className="data min-w-[820px]">
            <thead><tr><th>Student</th><th>Department</th><th>Attendance</th><th>Avg Score</th><th>Predicted</th><th>Risk</th><th>Probability</th></tr></thead>
            <tbody>{risk.data.slice(0, 30).map(r => (
              <tr key={r.id}>
                <td><b className="block">{r.full_name}</b><span className="text-xs text-slate-500">{r.usn}</span></td>
                <td>{r.department}</td><td>{r.attendance_percentage}%</td><td>{r.average_score}</td>
                <td>{r.predicted_score}</td><td><RiskBadge risk={r.risk_category} /></td><td><b>{r.risk_probability}%</b></td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}
