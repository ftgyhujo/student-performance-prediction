import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, BrainCircuit } from 'lucide-react'
import api, { errMsg } from '../services/api'
import { PageTitle, Spinner, Empty, RiskBadge, useToast } from '../components/ui'

export default function Recommendations() {
  const toast = useToast()
  const [rows, setRows] = useState(null); const [risk, setRisk] = useState('')
  const load = useCallback(() => {
    api.get('/prediction/recommendations', { params: risk ? { risk } : {} })
      .then(r => setRows(r.data.data)).catch(e => { toast(errMsg(e), 'error'); setRows([]) })
  }, [risk])
  useEffect(load, [load])

  const toggle = async r => {
    try {
      const { data } = await api.put(`/prediction/recommendations/${r.id}`, { is_done: !r.is_done })
      setRows(list => list.map(x => x.id === r.id ? data : x))
      toast(data.is_done ? 'Marked done' : 'Reopened')
    } catch (e) { toast(errMsg(e), 'error') }
  }
  const grouped = (rows || []).reduce((acc, r) => {
    (acc[r.student_id] = acc[r.student_id] || []).push(r); return acc
  }, {})

  return (
    <div>
      <PageTitle title="Personalized Recommendations"
        sub="Generated from each student's actual recorded attendance, marks and prediction"
        action={<Link to="/prediction" className="btn-3d"><BrainCircuit size={17} /> New Prediction</Link>} />
      <div className="flex gap-2 mb-5">
        {['', 'High', 'Medium', 'Low'].map(r => (
          <button key={r || 'all'} onClick={() => setRisk(r)}
            className={risk === r ? 'btn-3d !py-2' : 'btn-ghost !py-2'}>
            {r ? `${r} Risk` : 'All'}
          </button>
        ))}
      </div>
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="card"><Empty label="No recommendations yet — run a prediction first" /></div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Object.values(grouped).slice(0, 30).map(list => {
            const first = list[0]
            return (
              <div key={first.student_id} className="card">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <Link to={`/students/${first.student_id}`} className="font-extrabold text-navy-900 hover:text-indigo-600 block truncate">
                      {first.student_name}</Link>
                    <p className="text-xs text-slate-500">{first.usn}</p>
                  </div>
                  <RiskBadge risk={first.risk_category} />
                </div>
                <ul className="space-y-2 text-sm">
                  {list.slice(0, 6).map(r => (
                    <li key={r.id} className="flex items-start gap-2 rounded-xl bg-white/80 border border-slate-100 px-3 py-2.5">
                      <button onClick={() => toggle(r)} title={r.is_done ? 'Reopen' : 'Mark done'} className="shrink-0 mt-0.5">
                        {r.is_done
                          ? <CheckCircle2 size={18} className="text-emerald-500" />
                          : <Circle size={18} className="text-slate-300 hover:text-indigo-500" />}
                      </button>
                      <span className={`flex-1 ${r.is_done ? 'line-through text-slate-400' : ''}`}>{r.text}</span>
                      <span className={`badge shrink-0 ${r.priority === 'high' ? 'bg-rose-100 text-rose-700' : r.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {r.priority}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
