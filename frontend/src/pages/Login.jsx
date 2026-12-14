import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap, Mail, Lock, Eye, EyeOff, BrainCircuit, BarChart3, ShieldCheck } from 'lucide-react'
import Scene3D from '../components/Scene3D'
import { Tilt, useToast } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { errMsg } from '../services/api'

const DEMO = [
  ['Admin', 'admin@ssit.edu.in', 'Admin@123'],
  ['Teacher', 'teacher@ssit.edu.in', 'Teacher@123'],
  ['Student', 'student@ssit.edu.in', 'Student@123'],
]

export default function Login() {
  const { login } = useAuth(); const navigate = useNavigate(); const toast = useToast()
  const [email, setEmail] = useState('admin@ssit.edu.in')
  const [password, setPassword] = useState('Admin@123')
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try { await login(email.trim(), password); toast('Welcome back!'); navigate('/dashboard') }
    catch (err) { toast(errMsg(err), 'error') } finally { setBusy(false) }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-navy-900 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(900px_500px_at_15%_10%,rgba(37,99,235,.55),transparent),radial-gradient(800px_500px_at_90%_90%,rgba(168,85,247,.45),transparent)]" />
      <div className="relative grid lg:grid-cols-2 min-h-screen">
        <section className="hidden lg:flex flex-col justify-center px-14 py-10">
          <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <div className="flex items-center gap-3 mb-2">
              <div className="float-3d w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-600 to-violet-600 flex items-center justify-center shadow-depth">
                <GraduationCap size={27} />
              </div>
              <div><p className="font-black text-base leading-tight">EduPredict <span className="text-cyan-300">3D</span></p><p className="text-xs font-bold text-blue-200/90">Sri Siddhartha Institute of Technology, Tumakuru</p></div>
            </div>
            <h1 className="text-5xl font-black leading-[1.05] tracking-tight">
              See every student.<br />
              <span className="bg-gradient-to-r from-cyan-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">
                Predict. Support. Succeed.
              </span>
            </h1>
            <p className="text-blue-100/85 mt-4 max-w-lg">
              Machine-learning early warnings for academic performance and dropout risk —
              built to support students, never to judge them automatically.
            </p>
          </motion.div>
          <Scene3D height={360} />
          <div className="grid grid-cols-3 gap-3 max-w-lg">
            {[[BrainCircuit, 'ML Risk Prediction'], [BarChart3, 'Live Analytics'], [ShieldCheck, 'Role-Based Access']].map(([Icon, label]) => (
              <div key={label} className="glass-dark rounded-2xl p-3 text-center">
                <Icon className="mx-auto text-cyan-300" size={20} />
                <p className="text-xs font-bold mt-1.5">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex items-center justify-center p-5">
          <motion.div initial={{ y: 36, rotateX: 10, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }}
            transition={{ duration: 0.55 }} className="w-full max-w-md scene-3d">
            <Tilt max={3}>
              <div className="glass rounded-[2rem] shadow-depth p-7 md:p-9 text-slate-800">
                <div className="lg:hidden text-center mb-4">
                  <GraduationCap className="mx-auto text-indigo-600" size={38} />
                  <p className="font-black text-sm text-navy-900">EduPredict 3D</p><p className="text-xs font-bold text-slate-500">Sri Siddhartha Institute of Technology, Tumakuru</p>
                </div>
                <h2 className="text-2xl font-black text-navy-900">Welcome back</h2>
                <p className="text-sm text-slate-500 mb-6">Sign in with your @ssit.edu.in account — admin, teacher or student.</p>
                <form onSubmit={submit} className="space-y-4">
                  <label className="block">
                    <span className="label">Email</span>
                    <span className="relative block">
                      <Mail size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
                      <input required type="email" value={email} onChange={e => setEmail(e.target.value)}
                        className="input !pl-10" placeholder="you@ssit.edu.in" />
                    </span>
                  </label>
                  <label className="block">
                    <span className="label">Password</span>
                    <span className="relative block">
                      <Lock size={17} className="absolute left-3.5 top-3.5 text-slate-400" />
                      <input required type={show ? 'text' : 'password'} value={password}
                        onChange={e => setPassword(e.target.value)} className="input !pl-10 !pr-11" placeholder="••••••••" />
                      <button type="button" onClick={() => setShow(s => !s)}
                        className="absolute right-3 top-3 text-slate-400">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                    </span>
                  </label>
                  <button disabled={busy} className="btn-3d w-full !py-3 text-base">
                    {busy ? 'Signing in…' : 'Sign In'}
                  </button>
                </form>
                <div className="mt-6">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Demo accounts — tap to fill</p>
                  <div className="grid grid-cols-3 gap-2">
                    {DEMO.map(([role, e, p]) => (
                      <button key={role} onClick={() => { setEmail(e); setPassword(p) }}
                        className="rounded-xl border border-slate-200 bg-white py-2 text-sm font-bold text-navy-900
                                   shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300">
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-500 mt-6 text-center">
                  New teacher / student? <Link to="/register" className="font-bold text-indigo-600">Create account</Link>
                </p>
              </div>
            </Tilt>
          </motion.div>
        </section>
      </div>
    </div>
  )
}
