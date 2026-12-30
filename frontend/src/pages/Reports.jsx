import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileText } from 'lucide-react'
import { api, downloadBlob, useApi } from '../api'
import { useHousehold } from '../components/Layout'
import { Card, ErrorText, inr, Loading, NoProfile, Notice, PageHeader, Row } from '../components/ui'

const SECTIONS = ['Household information', 'Roof analysis & usable area', 'Recommended capacity', 'Generation estimate',
  'Weather comparison', 'Electricity savings', 'Battery comparison', 'What-If scenarios', 'Recommendations',
  'Assumptions', 'Limitations', 'Site survey disclaimer']

export default function Reports() {
  const { household } = useHousehold()
  const rec = useApi('/recommendation')
  const list = useApi('/reports')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (!household) return <NoProfile />

  const generate = async () => {
    setBusy(true); setErr('')
    try {
      await downloadBlob(await api('/reports/generate', { method: 'POST', raw: true }), 'solartwin_report.pdf')
      list.reload()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const redownload = async (r) => {
    try { await downloadBlob(await api(`/reports/${r.id}`, { raw: true }), r.filename) } catch (e) { setErr(e.message) }
  }
  const r = rec.data

  return (
    <>
      <PageHeader title="Solar Assessment Report" subtitle="A PDF of your actual calculated results, assumptions and limitations, ready to share with installers."
        actions={<button className="btn-primary" onClick={generate} disabled={busy}><Download size={16} />{busy ? 'Generating…' : 'Download Report'}</button>} />
      <ErrorText>{err}</ErrorText>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Intelligent recommendation" subtitle={r?.disclaimer}>
          {rec.loading ? <Loading /> : rec.error ? <ErrorText>{rec.error}</ErrorText> : (
            <>
              <div className="font-display text-4xl font-bold text-forest">{r.capacity_kw} kW</div>
              <p className="mt-2 text-sm">{r.headline}</p>
              <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-muted">Reasons</h4>
              <ul className="mt-2 space-y-2 text-sm">{r.reasons.map((x) => <li key={x} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand" />{x}</li>)}</ul>
              <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-muted">Before you invest</h4>
              <ul className="mt-2 space-y-2 text-sm">{r.warnings.map((x) => <li key={x} className="flex gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />{x}</li>)}</ul>
              <div className="mt-5 border-t border-line pt-3">
                <Row label="Size to offset consumption" value={`${r.need_kw} kW`} />
                <Row label="Roof allows" value={r.roof_kw ? `${r.roof_kw} kW` : 'Not measured'} />
                <Row label="Budget allows" value={`${r.budget_kw} kW`} />
                <Row label="Limiting factor" value={r.limited_by} strong />
                <Row label="Est. savings at this size" value={`${inr(r.savings.monthly_savings)}/month`} />
              </div>
            </>
          )}
        </Card>
        <div className="space-y-6">
          <Card title="What's in the report">
            <ol className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">{SECTIONS.map((s, i) => <li key={s} className="text-muted"><span className="mr-1.5 font-semibold text-forest">{i + 1}.</span>{s}</li>)}</ol>
          </Card>
          <Card title="Previous reports">
            {!list.data?.reports.length ? <p className="text-sm text-muted">No reports generated yet.</p> : (
              <ul className="divide-y divide-line">
                {list.data.reports.map((x) => (
                  <li key={x.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="flex items-center gap-2"><FileText size={15} className="text-brand" />{new Date(x.created_at + 'Z').toLocaleString()}</span>
                    <button className="text-xs font-semibold text-brand hover:underline" onClick={() => redownload(x)}>Download</button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Notice tone="warn">The report is a preliminary, rule-based estimate — not a certified design or quotation. A professional site survey is required before installation.</Notice>
        </div>
      </div>
    </>
  )
}
