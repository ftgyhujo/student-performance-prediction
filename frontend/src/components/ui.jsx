import { useRef, useState, createContext, useContext, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, X, CheckCircle2, AlertTriangle, Inbox } from 'lucide-react'

/* Toasts */
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((msg, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, msg, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3800)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] space-y-2">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div key={t.id} initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 80, opacity: 0 }}
              className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-depth
                ${t.type === 'error' ? 'bg-gradient-to-r from-rose-600 to-red-500' : 'bg-gradient-to-r from-emerald-600 to-teal-500'}`}>
              {t.type === 'error' ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}{t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

/* 3D tilt wrapper — card follows the cursor in 3D space */
export function Tilt({ children, className = '', max = 7 }) {
  const ref = useRef(null)
  const onMove = e => {
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `rotateY(${x * max * 2}deg) rotateX(${-y * max * 2}deg) translateZ(0)`
  }
  const reset = () => { ref.current.style.transform = 'rotateY(0) rotateX(0)' }
  return (
    <div className="scene-3d">
      <div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={`tilt-3d ${className}`}>{children}</div>
    </div>
  )
}

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
    <Loader2 className="animate-spin text-indigo-600" size={36} /><p className="text-sm font-medium">{label}</p>
  </div>
)

export const Empty = ({ label = 'No records found' }) => (
  <div className="flex flex-col items-center justify-center py-14 gap-2 text-slate-400">
    <Inbox size={40} /><p className="text-sm font-medium">{label}</p>
  </div>
)

export function Modal({ open, title, onClose, children, wide }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] bg-navy-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div onClick={e => e.stopPropagation()}
            initial={{ y: 40, rotateX: 8, opacity: 0 }} animate={{ y: 0, rotateX: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
            className={`glass rounded-3xl shadow-depth w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-6 scene-3d`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-navy-900">{title}</h3>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200/70"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Confirm({ open, title, message, onCancel, onConfirm, busy }) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="text-sm text-slate-600 mb-5">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button disabled={busy} onClick={onConfirm}
          className="btn-3d !from-rose-600 !via-red-600 !to-rose-500 shadow-rose-600/30">
          {busy ? 'Working…' : 'Yes, confirm'}
        </button>
      </div>
    </Modal>
  )
}

export const riskStyle = r =>
  r === 'High' ? 'bg-rose-100 text-rose-700' : r === 'Medium' ? 'bg-amber-100 text-amber-700'
  : r === 'Low' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
export const RiskBadge = ({ risk }) => <span className={`badge ${riskStyle(risk)}`}>{risk || '—'}{risk && risk !== 'Not predicted' ? ' Risk' : ''}</span>

export const Bar = ({ value, color }) => (
  <div className="progress-track w-full">
    <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, value || 0))}%`,
      background: color || (value >= 85 ? 'linear-gradient(90deg,#10b981,#34d399)'
        : value >= 70 ? 'linear-gradient(90deg,#2563eb,#22d3ee)'
        : value >= 55 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#e11d48,#fb7185)') }} />
  </div>
)

export const PageTitle = ({ title, sub, action }) => (
  <motion.div initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
    className="flex flex-wrap items-end justify-between gap-3 mb-5">
    <div>
      <h1 className="text-2xl md:text-3xl font-black tracking-tight text-navy-900">{title}</h1>
      {sub && <p className="text-sm text-slate-500 mt-1">{sub}</p>}
    </div>
    {action}
  </motion.div>
)

export const Field = ({ label, children }) => (
  <label className="block"><span className="label">{label}</span>{children}</label>
)
