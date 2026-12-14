import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, UserPlus, Eye, Pencil, Trash2 } from 'lucide-react'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, Empty, Bar, Confirm, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

export const DEPARTMENTS = ['Information Science', 'Computer Science', 'AI & ML', 'Electronics',
  'Mechanical', 'Civil', 'Electrical']

export default function Students() {
  const { user } = useAuth(); const toast = useToast(); const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  const [search, setSearch] = useState(''); const [dept, setDept] = useState(''); const [sem, setSem] = useState('')
  const [del, setDel] = useState(null); const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    const params = {}
    if (search) params.search = search
    if (dept) params.department = dept
    if (sem) params.semester = sem
    api.get('/students', { params }).then(r => setRows(r.data.data))
      .catch(e => { toast(errMsg(e), 'error'); setRows([]) })
  }, [search, dept, sem])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const doDelete = async () => {
    setBusy(true)
    try { await api.delete(`/students/${del.id}`); toast('Student deleted'); setDel(null); load() }
    catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title={user.role === 'student' ? 'My Profile' : 'Students'}
        sub={rows ? `${rows.length} record(s) from database` : 'Loading…'}
        action={user.role !== 'student' && (
          <Link to="/students/new" className="btn-3d"><UserPlus size={17} /> Add Student</Link>)} />
      <div className="card !p-4 mb-5 flex flex-wrap gap-3">
        <span className="relative flex-1 min-w-[220px]">
          <Search size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
          <input className="input !pl-10" placeholder="Search name, USN or email…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </span>
        <select className="input !w-auto" value={dept} onChange={e => setDept(e.target.value)}>
          <option value="">All Departments</option>
          {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
        </select>
        <select className="input !w-auto" value={sem} onChange={e => setSem(e.target.value)}>
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
        </select>
      </div>

      <div className="card !p-0 overflow-x-auto">
        {!rows ? <Spinner /> : rows.length === 0 ? <Empty label="No students match your search" /> : (
          <table className="data min-w-[900px]">
            <thead><tr><th>Student</th><th>Department</th><th>Sem</th><th>Attendance</th><th>Avg Score</th><th>Failed</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {rows.map(s => (
                <tr key={s.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white font-black flex items-center justify-center shadow-md shrink-0">
                        {s.full_name.split(' ').map(w => w[0]).slice(0, 2).join('')}
                      </span>
                      <span><b className="block">{s.full_name}</b><span className="text-xs text-slate-500">{s.usn} · {s.email}</span></span>
                    </div>
                  </td>
                  <td>{s.department}</td><td>{s.semester}</td>
                  <td className="w-36"><span className="text-xs font-bold">{s.attendance_percentage}%</span><Bar value={s.attendance_percentage} /></td>
                  <td><b>{s.average_score}</b></td>
                  <td>{s.failed_subjects > 0
                    ? <span className="badge bg-rose-100 text-rose-700">{s.failed_subjects}</span>
                    : <span className="badge bg-emerald-100 text-emerald-700">0</span>}</td>
                  <td><span className="badge bg-indigo-100 text-indigo-700 capitalize">{s.status}</span></td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button title="View profile" onClick={() => navigate(`/students/${s.id}`)}
                        className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-100"><Eye size={17} /></button>
                      {user.role !== 'student' && (
                        <button title="Edit" onClick={() => navigate(`/students/${s.id}/edit`)}
                          className="p-2 rounded-lg text-amber-600 hover:bg-amber-100"><Pencil size={17} /></button>)}
                      {user.role === 'admin' && (
                        <button title="Delete" onClick={() => setDel(s)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-100"><Trash2 size={17} /></button>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Confirm open={!!del} title="Delete student?" busy={busy}
        message={`Delete ${del?.full_name} (${del?.usn}) and all linked attendance, marks and predictions? This cannot be undone.`}
        onCancel={() => setDel(null)} onConfirm={doDelete} />
    </div>
  )
}
