import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Save, ArrowLeft } from 'lucide-react'
import api, { errMsg } from '../services/api'
import { PageTitle, Field, Spinner, Tilt, useToast } from '../components/ui'
import { DEPARTMENTS } from './Students'

const EMPTY = { usn: '', full_name: '', email: '', phone: '', department: 'Information Science',
  semester: 5, academic_year: '2026-27', date_of_birth: '', gender: '', admission_date: '', status: 'active' }

export default function StudentForm() {
  const { id } = useParams(); const navigate = useNavigate(); const toast = useToast()
  const [form, setForm] = useState(id ? null : EMPTY); const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (id) api.get(`/students/${id}`).then(r => setForm({ ...EMPTY, ...r.data,
      date_of_birth: r.data.date_of_birth || '', admission_date: r.data.admission_date || '' }))
      .catch(e => toast(errMsg(e), 'error'))
  }, [id])
  if (!form) return <Spinner />
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try {
      if (id) { await api.put(`/students/${id}`, form); toast('Student updated') }
      else { const { data } = await api.post('/students', form); toast('Student added'); navigate(`/students/${data.id}`); return }
      navigate('/students')
    } catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  return (
    <div className="max-w-3xl mx-auto">
      <PageTitle title={id ? 'Edit Student' : 'Add Student'} sub="Saved directly to the database via API"
        action={<button className="btn-ghost" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>} />
      <Tilt max={1.5}>
        <form onSubmit={submit} className="card grid md:grid-cols-2 gap-4">
          <Field label="USN *"><input required className="input" value={form.usn} onChange={set('usn')} placeholder="1SS22IS001" /></Field>
          <Field label="Full Name *"><input required className="input" value={form.full_name} onChange={set('full_name')} /></Field>
          <Field label="Email *"><input required type="email" className="input" value={form.email} onChange={set('email')} /></Field>
          <Field label="Phone"><input className="input" value={form.phone || ''} onChange={set('phone')} /></Field>
          <Field label="Department *">
            <select className="input" value={form.department} onChange={set('department')}>
              {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Semester *">
            <select className="input" value={form.semester} onChange={set('semester')}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
            </select>
          </Field>
          <Field label="Academic Year"><input className="input" value={form.academic_year} onChange={set('academic_year')} /></Field>
          <Field label="Gender (optional)">
            <select className="input" value={form.gender || ''} onChange={set('gender')}>
              <option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Other</option>
            </select>
          </Field>
          <Field label="Date of Birth"><input type="date" className="input" value={form.date_of_birth || ''} onChange={set('date_of_birth')} /></Field>
          <Field label="Admission Date"><input type="date" className="input" value={form.admission_date || ''} onChange={set('admission_date')} /></Field>
          <Field label="Status">
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option>
            </select>
          </Field>
          <div className="md:col-span-2 flex justify-end gap-2 pt-1">
            <button type="button" className="btn-ghost" onClick={() => navigate('/students')}>Cancel</button>
            <button disabled={busy} className="btn-3d"><Save size={16} /> {busy ? 'Saving…' : id ? 'Update Student' : 'Add Student'}</button>
          </div>
        </form>
      </Tilt>
    </div>
  )
}
