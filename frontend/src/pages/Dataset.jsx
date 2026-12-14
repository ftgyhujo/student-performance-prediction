import { useEffect, useRef, useState } from 'react'
import { UploadCloud, Download, BrainCircuit, RefreshCw, FileSpreadsheet } from 'lucide-react'
import api, { errMsg, download } from '../services/api'
import { PageTitle, Spinner, useToast } from '../components/ui'

export default function Dataset() {
  const toast = useToast(); const fileRef = useRef(null)
  const [file, setFile] = useState(null); const [preview, setPreview] = useState(null)
  const [metrics, setMetrics] = useState(null); const [busy, setBusy] = useState('')

  const loadMetrics = () => api.get('/ml/metrics').then(r => setMetrics(r.data)).catch(() => {})
  useEffect(loadMetrics, [])

  const doPreview = async f => {
    if (!f) return
    setFile(f); setBusy('preview')
    const fd = new FormData(); fd.append('file', f)
    try {
      const { data } = await api.post('/ml/dataset/preview', fd)
      setPreview(data)
      toast(data.missing_columns.length ? `Missing columns: ${data.missing_columns.join(', ')}` : 'Dataset looks valid',
        data.missing_columns.length ? 'error' : 'success')
    } catch (e) { toast(errMsg(e), 'error'); setPreview(null) } finally { setBusy('') }
  }
  const train = async useFile => {
    setBusy('train')
    try {
      let data
      if (useFile) {
        if (!file) { toast('Choose a CSV first', 'error'); return }
        const fd = new FormData(); fd.append('file', file)
        data = (await api.post('/ml/train', fd)).data
      } else {
        data = (await api.post('/ml/train', {})).data
      }
      toast(`Trained on ${data.rows} rows — best: ${data.best_classifier}`)
      loadMetrics()
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy('') }
  }

  return (
    <div>
      <PageTitle title="Dataset Management"
        sub="Upload a labelled CSV, validate it, then retrain both ML models"
        action={<button className="btn-ghost" onClick={() =>
          download('/ml/dataset/template', 'sample_students_template.csv').catch(e => toast(errMsg(e), 'error'))}>
          <Download size={16} /> Sample CSV Template</button>} />

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card">
          <div onClick={() => fileRef.current.click()}
            className="border-2 border-dashed border-indigo-300 rounded-3xl p-8 text-center cursor-pointer
                       bg-indigo-50/50 transition hover:bg-indigo-50 hover:-translate-y-0.5">
            <UploadCloud size={44} className="mx-auto text-indigo-500" />
            <p className="font-extrabold text-navy-900 mt-2">{file ? file.name : 'Click to upload CSV dataset'}</p>
            <p className="text-sm text-slate-500">Required: attendance_percentage, internal_marks, assignment_marks,
              previous_semester_score, failed_subjects, academic_trend, assignment_completion, dropout_risk
              (+ optional final_score)</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden"
              onChange={e => doPreview(e.target.files[0])} />
          </div>
          {busy === 'preview' && <Spinner label="Validating dataset…" />}
          {preview && (
            <div className="mt-4 text-sm space-y-2">
              <p><b>{preview.rows}</b> records · <b>{preview.columns.length}</b> columns</p>
              {preview.missing_columns.length > 0
                ? <p className="text-rose-600 font-semibold">Missing columns: {preview.missing_columns.join(', ')}</p>
                : <p className="text-emerald-600 font-semibold">All required columns present ✓</p>}
              <p className="text-slate-600">Missing values: {Object.entries(preview.missing_values)
                .filter(([, v]) => v > 0).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none'}</p>
              <div className="overflow-x-auto rounded-2xl border border-slate-100">
                <table className="data min-w-[640px]">
                  <thead><tr>{preview.columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>{preview.preview.slice(0, 5).map((r, i) => (
                    <tr key={i}>{preview.columns.map(c => <td key={c}>{String(r[c])}</td>)}</tr>))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-5">
            <button disabled={busy === 'train' || !file} className="btn-3d" onClick={() => train(true)}>
              <BrainCircuit size={17} /> {busy === 'train' ? 'Training…' : 'Train Models on Uploaded CSV'}
            </button>
            <button disabled={busy === 'train'} className="btn-ghost" onClick={() => train(false)}>
              <RefreshCw size={16} /> Retrain on Synthetic Demo Data
            </button>
          </div>
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-4">
            Synthetic data is for development/testing only and is always labelled as such.
            Never present synthetic metrics as real student outcomes.
          </p>
        </div>

        <div className="card">
          <h3 className="font-extrabold text-navy-900 mb-1 flex items-center gap-2">
            <FileSpreadsheet size={19} className="text-indigo-600" /> Current Model Performance</h3>
          {!metrics ? <Spinner /> : (
            <>
              <p className="text-sm text-slate-500 mb-4">
                Best classifier: <b className="text-navy-900">{metrics.best_classifier}</b>
                {metrics.is_synthetic && ' · synthetic demo dataset'}
              </p>
              <div className="space-y-3">
                {metrics.metrics.map(m => (
                  <div key={m.model_name} className="rounded-2xl bg-white/80 border border-slate-100 p-4">
                    <p className="font-extrabold text-navy-900">{m.model_name}
                      <span className="badge bg-slate-100 text-slate-600 ml-2 capitalize">{m.model_type}</span></p>
                    <p className="text-sm text-slate-600 mt-1">
                      {m.model_type === 'classification'
                        ? <>Accuracy <b>{(m.accuracy * 100).toFixed(1)}%</b> · Precision {m.precision} · Recall {m.recall} · F1 {m.f1_score}</>
                        : <>MAE <b>{m.mae}</b> · RMSE {m.rmse} · R² {m.r2}</>}
                      {' '}· {m.dataset_rows} rows
                    </p>
                    {m.confusion_matrix && (
                      <p className="text-xs text-slate-500 mt-1">Confusion matrix (Low/Medium/High):{' '}
                        <code className="bg-slate-100 rounded px-1.5 py-0.5">{JSON.stringify(m.confusion_matrix)}</code></p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
