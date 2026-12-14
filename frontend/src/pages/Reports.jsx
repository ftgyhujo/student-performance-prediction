import { useEffect, useState } from 'react'
import { FileText, FileSpreadsheet, FileDown, Printer, User, AlertTriangle, Award, CalendarCheck, Building2, Layers } from 'lucide-react'
import api, { errMsg, download } from '../services/api'
import { PageTitle, Field, Tilt, RiskBadge, useToast } from '../components/ui'
import { DEPARTMENTS } from './Students'
import { useAuth } from '../hooks/useAuth'

const REPORTS = [
  ['dropout', 'Dropout-Risk Report', AlertTriangle, 'from-rose-500 to-red-600'],
  ['performance', 'Academic Performance Report', Award, 'from-violet-500 to-purple-600'],
  ['attendance', 'Attendance Report', CalendarCheck, 'from-cyan-500 to-blue-600'],
  ['department', 'Department-Wise Report', Building2, 'from-blue-500 to-indigo-600'],
  ['semester', 'Semester-Wise Report', Layers, 'from-emerald-500 to-teal-600'],
]

export default function Reports() {
  const { user } = useAuth(); const toast = useToast()
  const [students, setStudents] = useState([]); const [studentId, setStudentId] = useState('')
  const [dept, setDept] = useState(''); const [sem, setSem] = useState(''); const [risk, setRisk] = useState('')
  const [preview, setPreview] = useState(null); const [busy, setBusy] = useState('')

  useEffect(() => {
    api.get('/students').then(r => { setStudents(r.data.data); setStudentId(String(r.data.data[0]?.id || '')) }).catch(() => {})
  }, [])
  const qs = () => {
    const p = new URLSearchParams()
    if (dept) p.set('department', dept)
    if (sem) p.set('semester', sem)
    if (risk) p.set('risk', risk)
    return p.toString() ? `?${p}` : ''
  }
  const get = async (name, format) => {
    setBusy(name + format)
    try {
      const sep = qs() ? '&' : '?'
      await download(`/reports/${name}${qs()}${sep}format=${format}`, `${name}_report.${format === 'excel' ? 'xlsx' : format}`)
      toast(`${name} report downloaded`)
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy('') }
  }
  const loadPreview = async () => {
    try {
      const { data } = await api.get(`/reports/dropout${qs()}`)
      setPreview(data.data.slice(0, 15)); toast(`${data.total} records in report`)
    } catch (e) { toast(errMsg(e), 'error') }
  }

  return (
    <div>
      <PageTitle title="Reports" sub="Download PDF (ReportLab), Excel (OpenPyXL) or CSV — generated from live database data"
        action={<button className="btn-ghost" onClick={() => window.print()}><Printer size={16} /> Print Page</button>} />

      <div className="card !p-4 mb-5 flex flex-wrap gap-3 items-end">
        <Field label="Department">
          <select className="input !w-auto" value={dept} onChange={e => setDept(e.target.value)}>
            <option value="">All</option>{DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
          </select></Field>
        <Field label="Semester">
          <select className="input !w-auto" value={sem} onChange={e => setSem(e.target.value)}>
            <option value="">All</option>{[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>{s}</option>)}
          </select></Field>
        <Field label="Risk">
          <select className="input !w-auto" value={risk} onChange={e => setRisk(e.target.value)}>
            <option value="">All</option><option>Low</option><option>Medium</option><option>High</option>
          </select></Field>
        <button className="btn-3d" onClick={loadPreview}>Preview Records</button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        <Tilt><div className="card h-full">
          <div className="layer-3d">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg mb-3">
              <User className="text-white" size={23} /></div>
            <h3 className="font-extrabold text-navy-900">Individual Student Report</h3>
            <p className="text-sm text-slate-500 mb-3">Profile, marks, attendance, prediction & recommendations.</p>
            <select className="input mb-3" value={studentId} onChange={e => setStudentId(e.target.value)}>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.usn})</option>)}
            </select>
            <div className="flex gap-2">
              {['pdf', 'excel', 'csv'].map(f => (
                <button key={f} disabled={!studentId || busy} className="btn-ghost !px-3 !py-2 text-sm uppercase"
                  onClick={async () => {
                    setBusy('student' + f)
                    try { await download(`/reports/student/${studentId}?format=${f}`, `student_report.${f === 'excel' ? 'xlsx' : f}`); toast('Downloaded') }
                    catch (e) { toast(errMsg(e), 'error') } finally { setBusy('') }
                  }}>{f}</button>
              ))}
            </div>
          </div>
        </div></Tilt>

        {REPORTS.filter(([name]) => user.role !== 'student' || !['department', 'semester'].includes(name))
          .map(([name, title, Icon, grad]) => (
            <Tilt key={name}><div className="card h-full">
              <div className="layer-3d">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${grad} flex items-center justify-center shadow-lg mb-3`}>
                  <Icon className="text-white" size={23} /></div>
                <h3 className="font-extrabold text-navy-900">{title}</h3>
                <p className="text-sm text-slate-500 mb-4">Uses the department / semester / risk filters above.</p>
                <div className="flex gap-2">
                  <button disabled={busy} className="btn-3d !px-3 !py-2 text-sm" onClick={() => get(name, 'pdf')}>
                    <FileText size={15} /> PDF</button>
                  <button disabled={busy} className="btn-ghost !px-3 !py-2 text-sm" onClick={() => get(name, 'excel')}>
                    <FileSpreadsheet size={15} /> Excel</button>
                  <button disabled={busy} className="btn-ghost !px-3 !py-2 text-sm" onClick={() => get(name, 'csv')}>
                    <FileDown size={15} /> CSV</button>
                </div>
              </div>
            </div></Tilt>
          ))}
      </div>

      {preview && (
        <div className="card mt-5 !p-0 overflow-x-auto">
          <h3 className="font-extrabold text-navy-900 p-5 pb-2">Report Preview (first 15)</h3>
          <table className="data min-w-[820px]">
            <thead><tr><th>Student</th><th>Department</th><th>Sem</th><th>Attendance</th><th>Avg Score</th><th>Risk</th><th>Predicted</th></tr></thead>
            <tbody>{preview.map(r => (
              <tr key={r.id}><td><b className="block">{r.full_name}</b><span className="text-xs text-slate-500">{r.usn}</span></td>
                <td>{r.department}</td><td>{r.semester}</td><td>{r.attendance_percentage}%</td><td>{r.average_score}</td>
                <td><RiskBadge risk={r.risk_category} /></td><td>{r.predicted_score ?? '—'}</td></tr>))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
