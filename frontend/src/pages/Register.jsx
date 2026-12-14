import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import { Tilt, Field, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { errMsg } from '../services/api'

export default function Register() {
  const { register } = useAuth(); const navigate = useNavigate(); const toast = useToast()
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', usn: '' })
  const [busy, setBusy] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try { await register(form); toast('Account created'); navigate('/dashboard') }
    catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }
  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-navy-900 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(800px_450px_at_20%_15%,rgba(37,99,235,.55),transparent),radial-gradient(700px_450px_at_85%_90%,rgba(168,85,247,.45),transparent)]" />
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative w-full max-w-md scene-3d">
        <Tilt max={3}>
          <div className="glass rounded-[2rem] shadow-depth p-8">
            <GraduationCap className="text-indigo-600 mb-2" size={36} />
            <h1 className="text-2xl font-black text-navy-900">Create account</h1>
            <p className="text-sm text-slate-500 mb-6">Teacher and student self-registration. Students: enter your USN to link your record.</p>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Full name"><input required className="input" value={form.name} onChange={set('name')} /></Field>
              <Field label="Email"><input required type="email" className="input" value={form.email} onChange={set('email')} /></Field>
              <Field label="Password (min 6)"><input required type="password" className="input" value={form.password} onChange={set('password')} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Role">
                  <select className="input" value={form.role} onChange={set('role')}>
                    <option value="student">Student</option><option value="teacher">Teacher</option>
                  </select>
                </Field>
                {form.role === 'student' && (
                  <Field label="USN"><input className="input" value={form.usn} onChange={set('usn')} placeholder="1SS22IS001" /></Field>
                )}
              </div>
              <button disabled={busy} className="btn-3d w-full !py-3">{busy ? 'Creating…' : 'Create Account'}</button>
            </form>
            <p className="text-sm text-slate-500 mt-5 text-center">
              Already registered? <Link to="/login" className="font-bold text-indigo-600">Sign in</Link>
            </p>
          </div>
        </Tilt>
      </motion.div>
    </div>
  )
}
