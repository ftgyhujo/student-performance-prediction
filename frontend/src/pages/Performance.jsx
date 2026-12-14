import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, Empty, Modal, Field, Confirm, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

const NUM = [['internal1', 'Internal 1 (/50)'], ['internal2', 'Internal 2 (/50)'],
  ['assignment', 'Assignment (/20)'], ['practical', 'Practical (/50)'],
  ['previous_semester', 'Prev Semester %'], ['assignment_completion', 'Assignment Completion %']]

export default function Performance() {
  const { user } = useAuth(); const toast = useToast()
  const [rows, setRows] = useState(null); const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null); const [del, setDel] = useState(null); const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get('/marks').then(r => setRows(r.data.data)).catch(e => { toast(errMsg(e), 'error'); setRows([]) })
  }, [])
  useEffect(() => {
    load()
    if (user.role !== 'student') api.get('/students').then(r => setStudents(r.data.data)).catch(() => {})
  }, [load])

  const filtered = (rows || []).filter(r =>
    !search || `${r.student_name} ${r.usn} ${r.subject}`.toLowerCase().includes(search.toLowerCase()))
  const bySubject = Object.values(filtered.reduce((acc, r) => {
    acc[r.subject] = acc[r.subject] || { subject: r.subject, total: 0, failed: 0, n: 0 }
    acc[r.subject].total += r.final_score; acc[r.subject].n++; if (r.failed) acc[r.subject].failed++
    return acc
  }, {})).map(x => ({ subject: x.subject, avg_score: Math.round(x.total / x.n * 100) / 100, failed: x.failed }))

  const save = async e => {
    e.preventDefault(); setBusy(true)
    try {
      if (form.id) { await api.put(`/marks/${form.id}`, form); toast('Marks updated') }
      else { await api.post('/marks', form); toast('Marks added') }
      setForm(null); load()
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <div>
      <PageTitle title="Academic Performance"
        sub="Final score = Internals 50% + Assignment 20% + Practical 30% · Below 40 = failed subject"
        action={user.role !== 'student' && (
          <button className="btn-3d" onClick={() => setForm({ student_id: students[0]?.id || '', subject: '', semester: 5,
            internal1: 0, internal2: 0, assignment: 0, practical: 0, previous_semester: 0, assignment_completion: 0 })}>
            <Plus size={17} /> Add Marks
          </button>)} />
      <div className="card mb-5">
        <h3 className="font-extrabold text-navy-900 mb-3">Subject-Wise Average Marks & Failures</h3>
        <div className="h-56"><ResponsiveContainer>
          <BarChart data={bySubject}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="subject" tick={{ fontSize: 10 }} interval={0} angle={-16} textAnchor="end" height={52} />
            <YAxis /><Tooltip /><Legend />
            <Bar dataKey="avg_score" name="Avg Score" fill="#7c3aed" radius={[8, 8, 0, 0]} />
            <Bar dataKey="failed" name="Failed Students" fill="#f43f5e" radius={[8, 8, 0, 0]} />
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
          <table className="data min-w-[980px]">
            <thead><tr><th>Student</th><th>Subject</th><th>IA1</th><th>IA2</th><th>Assign</th><th>Practical</th>
              <th>Prev Sem</th><th>Final Score</th>{user.role !== 'student' && <th className="text-right">Actions</th>}</tr></thead>
            <tbody>{filtered.slice(0, 200).map(r => (
              <tr key={r.id}>
                <td><b className="block">{r.student_name}</b><span className="text-xs text-slate-500">{r.usn}</span></td>
                <td>{r.subject}</td><td>{r.internal1}</td><td>{r.internal2}</td><td>{r.assignment}</td>
                <td>{r.practical}</td><td>{r.previous_semester}%</td>
                <td><span className={`badge ${r.failed ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {r.final_score}{r.failed ? ' · Failed' : ''}</span></td>
                {user.role !== 'student' && (
                  <td><div className="flex justify-end gap-1">
                    <button className="p-2 rounded-lg text-amber-600 hover:bg-amber-100" onClick={() => setForm(r)}><Pencil size={16} /></button>
                    <button className="p-2 rounded-lg text-rose-600 hover:bg-rose-100" onClick={() => setDel(r)}><Trash2 size={16} /></button>
                  </div></td>)}
              </tr>))}</tbody>
          </table>
        )}
      </div>

      <Modal open={!!form} title={form?.id ? 'Edit Marks' : 'Add Marks'} onClose={() => setForm(null)} wide>
        {form && (
          <form onSubmit={save} className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="col-span-2 md:col-span-3"><Field label="Student">
              <select required className="input" value={form.student_id} onChange={set('student_id')}>
                <option value="">Select student</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.usn})</option>)}
              </select></Field></div>
            <div className="col-span-2"><Field label="Subject">
              <input required className="input" value={form.subject} onChange={set('subject')} /></Field></div>
            <Field label="Semester"><input type="number" min="1" max="8" className="input" value={form.semester} onChange={set('semester')} /></Field>
            {NUM.map(([k, label]) => (
              <Field key={k} label={label}>
                <input type="number" step="0.1" min="0" className="input" value={form[k]} onChange={set(k)} />
              </Field>
            ))}
            <div className="col-span-2 md:col-span-3 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={busy} className="btn-3d">{busy ? 'Saving…' : 'Save Marks'}</button>
            </div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} title="Delete marks record?" busy={busy}
        message={`Delete ${del?.subject} marks for ${del?.student_name}?`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          setBusy(true)
          try { await api.delete(`/marks/${del.id}`); toast('Deleted'); setDel(null); load() }
          catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
        }} />
    </div>
  )
}
