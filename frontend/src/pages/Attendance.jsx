import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, Empty, Bar as Progress, Modal, Field, Confirm, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

export default function Attendance() {
  const { user } = useAuth(); const toast = useToast()
  const [rows, setRows] = useState(null); const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null); const [del, setDel] = useState(null); const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get('/attendance').then(r => setRows(r.data.data)).catch(e => { toast(errMsg(e), 'error'); setRows([]) })
  }, [])
  useEffect(() => {
    load()
    if (user.role !== 'student') api.get('/students').then(r => setStudents(r.data.data)).catch(() => {})
  }, [load])

  const filtered = (rows || []).filter(r =>
    !search || `${r.student_name} ${r.usn} ${r.subject}`.toLowerCase().includes(search.toLowerCase()))
  const bySubject = Object.values(filtered.reduce((acc, r) => {
    acc[r.subject] = acc[r.subject] || { subject: r.subject, total: 0, n: 0 }
    acc[r.subject].total += r.percentage; acc[r.subject].n++
    return acc
  }, {})).map(x => ({ subject: x.subject, avg_attendance: Math.round(x.total / x.n * 100) / 100 }))

  const save = async e => {
    e.preventDefault(); setBusy(true)
    try {
      if (form.id) { await api.put(`/attendance/${form.id}`, form); toast('Attendance updated') }
      else { await api.post('/attendance', form); toast('Attendance added') }
      setForm(null); load()
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <div>
      <PageTitle title="Attendance Management"
        sub="Attendance % = (Present Classes / Total Classes) × 100"
        action={user.role !== 'student' && (
          <button className="btn-3d" onClick={() => setForm({ student_id: students[0]?.id || '', subject: '', semester: 5, total_classes: 40, present_classes: 0 })}>
            <Plus size={17} /> Add Attendance
          </button>)} />
      <div className="card mb-5">
        <h3 className="font-extrabold text-navy-900 mb-3">Subject-Wise Average Attendance</h3>
        <div className="h-56"><ResponsiveContainer>
          <BarChart data={bySubject}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="subject" tick={{ fontSize: 10 }} interval={0} angle={-16} textAnchor="end" height={52} />
            <YAxis domain={[0, 100]} /><Tooltip />
            <Bar dataKey="avg_attendance" name="Avg Attendance %" fill="#06b6d4" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer></div>
      </div>
      <div className="card !p-4 mb-5">
        <span className="relative block max-w-md">
          <Search size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
          <input className="input !pl-10" placeholder="Search student, USN or subject…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </span>
      </div>
      <div className="card !p-0 overflow-x-auto">
        {!rows ? <Spinner /> : filtered.length === 0 ? <Empty /> : (
          <table className="data min-w-[820px]">
            <thead><tr><th>Student</th><th>Subject</th><th>Sem</th><th>Present / Total</th><th>Attendance %</th>
              {user.role !== 'student' && <th className="text-right">Actions</th>}</tr></thead>
            <tbody>{filtered.slice(0, 200).map(r => (
              <tr key={r.id}>
                <td><b className="block">{r.student_name}</b><span className="text-xs text-slate-500">{r.usn}</span></td>
                <td>{r.subject}</td><td>{r.semester}</td><td>{r.present_classes} / {r.total_classes}</td>
                <td className="w-44"><b>{r.percentage}%</b><Progress value={r.percentage} /></td>
                {user.role !== 'student' && (
                  <td><div className="flex justify-end gap-1">
                    <button className="p-2 rounded-lg text-amber-600 hover:bg-amber-100" onClick={() => setForm(r)}><Pencil size={16} /></button>
                    <button className="p-2 rounded-lg text-rose-600 hover:bg-rose-100" onClick={() => setDel(r)}><Trash2 size={16} /></button>
                  </div></td>)}
              </tr>))}</tbody>
          </table>
        )}
      </div>

      <Modal open={!!form} title={form?.id ? 'Update Attendance' : 'Add Attendance'} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="grid grid-cols-2 gap-4">
            <div className="col-span-2"><Field label="Student">
              <select required className="input" value={form.student_id} onChange={set('student_id')}>
                <option value="">Select student</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.usn})</option>)}
              </select></Field></div>
            <div className="col-span-2"><Field label="Subject">
              <input required className="input" value={form.subject} onChange={set('subject')} /></Field></div>
            <Field label="Semester"><input type="number" min="1" max="8" className="input" value={form.semester} onChange={set('semester')} /></Field>
            <Field label="Total Classes"><input type="number" min="1" className="input" value={form.total_classes} onChange={set('total_classes')} /></Field>
            <Field label="Present Classes"><input type="number" min="0" className="input" value={form.present_classes} onChange={set('present_classes')} /></Field>
            <div className="flex items-end pb-1">
              <p className="text-sm font-bold text-indigo-700">
                = {form.total_classes ? Math.round(form.present_classes / form.total_classes * 1000) / 10 : 0}%
              </p>
            </div>
            <div className="col-span-2 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={busy} className="btn-3d">{busy ? 'Saving…' : 'Save Attendance'}</button>
            </div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} title="Delete attendance record?" busy={busy}
        message={`Delete ${del?.subject} attendance for ${del?.student_name}?`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          setBusy(true)
          try { await api.delete(`/attendance/${del.id}`); toast('Deleted'); setDel(null); load() }
          catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
        }} />
    </div>
  )
}
