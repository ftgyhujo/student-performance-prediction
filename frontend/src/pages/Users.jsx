import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, Empty, Modal, Field, Confirm, useToast } from '../components/ui'

export default function Users() {
  const toast = useToast()
  const [rows, setRows] = useState(null); const [students, setStudents] = useState([])
  const [search, setSearch] = useState(''); const [role, setRole] = useState('')
  const [form, setForm] = useState(null); const [del, setDel] = useState(null); const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    const params = {}
    if (search) params.search = search
    if (role) params.role = role
    api.get('/users', { params }).then(r => setRows(r.data.data))
      .catch(e => { toast(errMsg(e), 'error'); setRows([]) })
  }, [search, role])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { api.get('/students').then(r => setStudents(r.data.data)).catch(() => {}) }, [])

  const save = async e => {
    e.preventDefault(); setBusy(true)
    try {
      const payload = { ...form, student_id: form.student_id || null }
      if (!payload.password) delete payload.password
      if (form.id) { await api.put(`/users/${form.id}`, payload); toast('User updated') }
      else { await api.post('/users', payload); toast('User created') }
      setForm(null); load()
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <div>
      <PageTitle title="User Management" sub="Admin only — manage admin, teacher and student accounts"
        action={<button className="btn-3d" onClick={() => setForm({ name: '', email: '', password: '', role: 'teacher', student_id: '', is_active: true })}>
          <Plus size={17} /> Add User</button>} />
      <div className="card !p-4 mb-5 flex flex-wrap gap-3">
        <span className="relative flex-1 min-w-[220px]">
          <Search size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
          <input className="input !pl-10" placeholder="Search name or email…" value={search} onChange={e => setSearch(e.target.value)} />
        </span>
        <select className="input !w-auto" value={role} onChange={e => setRole(e.target.value)}>
          <option value="">All Roles</option><option value="admin">Admin</option>
          <option value="teacher">Teacher</option><option value="student">Student</option>
        </select>
      </div>
      <div className="card !p-0 overflow-x-auto">
        {!rows ? <Spinner /> : rows.length === 0 ? <Empty /> : (
          <table className="data min-w-[760px]">
            <thead><tr><th>User</th><th>Role</th><th>Linked Student ID</th><th>Status</th><th>Created</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{rows.map(u => (
              <tr key={u.id}>
                <td><div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-black flex items-center justify-center shrink-0">{u.name[0]}</span>
                  <span><b className="block">{u.name}</b><span className="text-xs text-slate-500">{u.email}</span></span>
                </div></td>
                <td><span className={`badge capitalize ${u.role === 'admin' ? 'bg-violet-100 text-violet-700' : u.role === 'teacher' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>{u.role}</span></td>
                <td>{u.student_id ?? '—'}</td>
                <td><span className={`badge ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>{new Date(u.created_at).toLocaleDateString()}</td>
                <td><div className="flex justify-end gap-1">
                  <button className="p-2 rounded-lg text-amber-600 hover:bg-amber-100"
                    onClick={() => setForm({ ...u, password: '', student_id: u.student_id || '' })}><Pencil size={16} /></button>
                  <button className="p-2 rounded-lg text-rose-600 hover:bg-rose-100" onClick={() => setDel(u)}><Trash2 size={16} /></button>
                </div></td>
              </tr>))}</tbody>
          </table>
        )}
      </div>

      <Modal open={!!form} title={form?.id ? 'Edit User' : 'Add User'} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="grid grid-cols-2 gap-4">
            <Field label="Name"><input required className="input" value={form.name} onChange={set('name')} /></Field>
            <Field label="Email"><input required type="email" className="input" value={form.email} onChange={set('email')} disabled={!!form.id} /></Field>
            <Field label={form.id ? 'New Password (blank = keep)' : 'Password'}>
              <input type="password" required={!form.id} className="input" value={form.password} onChange={set('password')} /></Field>
            <Field label="Role">
              <select className="input" value={form.role} onChange={set('role')}>
                <option value="admin">Admin</option><option value="teacher">Teacher</option><option value="student">Student</option>
              </select></Field>
            {form.role === 'student' && (
              <div className="col-span-2"><Field label="Linked Student Record">
                <select className="input" value={form.student_id} onChange={set('student_id')}>
                  <option value="">Not linked</option>
                  {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.usn})</option>)}
                </select></Field></div>
            )}
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={!!form.is_active} onChange={set('is_active')} className="w-4 h-4 accent-indigo-600" /> Active account
            </label>
            <div className="col-span-2 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={busy} className="btn-3d">{busy ? 'Saving…' : 'Save User'}</button>
            </div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} title="Delete user?" busy={busy}
        message={`Delete account ${del?.name} (${del?.email})?`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          setBusy(true)
          try { await api.delete(`/users/${del.id}`); toast('User deleted'); setDel(null); load() }
          catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
        }} />
    </div>
  )
}
