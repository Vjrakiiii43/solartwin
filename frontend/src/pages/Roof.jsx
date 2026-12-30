import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, ImageUp, Ruler, Satellite, Smartphone } from 'lucide-react'
import { api, useApi } from '../api'
import { Badge, Card, ErrorText, Field, Notice, NumberInput, PageHeader, Row, Select } from '../components/ui'

const DEFAULT = { length_m: 8, width_m: 6, edge_clearance: 0, obstacle_area: 8, access_area: 6, shading: 'none', m2_per_kw: 10, obstruction_height: 0, obstruction_distance: 0 }
const KEYS = Object.keys(DEFAULT)
const SHADING = [{ value: 'none', label: 'No significant shading' }, { value: 'partial', label: 'Partial shading' }, { value: 'heavy', label: 'Heavy shading' }]
const tone = { High: 'green', Moderate: 'amber', Low: 'red' }

function DimensionForm({ f, setF }) {
  const set = (k) => (v) => setF({ ...f, [k]: v })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Roof length (m)"><NumberInput value={f.length_m} onChange={set('length_m')} min={0} /></Field>
      <Field label="Roof width (m)"><NumberInput value={f.width_m} onChange={set('width_m')} min={0} /></Field>
      <Field label="Edge safety clearance (m)" hint="Strip kept free along every roof edge, e.g. 0.5 m"><NumberInput value={f.edge_clearance} onChange={set('edge_clearance')} min={0} max={5} /></Field>
      <Field label="Obstacle area (m²)" hint="Water tanks, stairwell, vents"><NumberInput value={f.obstacle_area} onChange={set('obstacle_area')} min={0} /></Field>
      <Field label="Walkway / access area (m²)" hint="Maintenance paths between panel rows"><NumberInput value={f.access_area} onChange={set('access_area')} min={0} /></Field>
      <Field label="Shading condition"><Select value={f.shading} onChange={set('shading')} options={SHADING} /></Field>
      <Field label="Planning assumption (m² per kW)" hint="Simplified ~10 m²/kW, not a universal standard"><NumberInput value={f.m2_per_kw} onChange={set('m2_per_kw')} min={5} max={20} /></Field>
      <div className="sm:col-span-2 mt-1 text-xs font-semibold uppercase tracking-wide text-muted">Shadow check (optional)</div>
      <Field label="Tallest nearby obstruction (m above roof)" hint="Neighbouring wall, building or tree, south side matters most"><NumberInput value={f.obstruction_height} onChange={set('obstruction_height')} min={0} /></Field>
      <Field label="Its distance from the panel area (m)"><NumberInput value={f.obstruction_distance} onChange={set('obstruction_distance')} min={0} /></Field>
    </div>
  )
}

function Result({ r }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <div><div className="text-xs text-muted">Usable area</div><div className="font-display text-3xl font-bold text-forest">{r.usable_area} m²</div></div>
        <Badge tone={tone[r.suitability]}>{r.suitability} suitability</Badge>
      </div>
      <div className="my-4 flex h-3 overflow-hidden rounded-full bg-cream">
        <div className="bg-brand" style={{ width: `${r.usable_ratio}%` }} title="Usable" />
        <div className="bg-amber-400" style={{ width: `${(r.obstacle_area / r.total_area) * 100}%` }} title="Obstacles" />
        <div className="bg-stone-300" style={{ width: `${(r.access_area / r.total_area) * 100}%` }} title="Walkways" />
        <div className="bg-stone-400" style={{ width: `${(r.clearance_area / r.total_area) * 100}%` }} title="Edge clearance" />
      </div>
      <Row label="Total roof area" value={`${r.total_area} m²`} />
      <Row label={`Edge clearance (${r.edge_clearance_m} m)`} value={`${r.clearance_area} m²`} />
      <Row label="Obstacle area" value={`${r.obstacle_area} m²`} />
      <Row label="Walkway / access area" value={`${r.access_area} m²`} />
      <Row label="Usable share" value={`${r.usable_ratio}%`} />
      <Row label="Estimated solar capacity" value={`${r.estimated_capacity_kw} kW`} strong />
      {r.shadow && (
        <div className="mt-4 rounded-xl bg-cream p-3 text-xs">
          <div className="flex items-center justify-between"><span className="font-semibold text-ink">Shadow risk</span><Badge tone={tone[r.shadow.level === 'Low' ? 'High' : r.shadow.level === 'High' ? 'Low' : 'Moderate']}>{r.shadow.level}</Badge></div>
          <p className="mt-1 text-muted">
            {r.shadow.noon_shadow_m != null
              ? `In December the obstruction casts about ${r.shadow.noon_shadow_m} m of shadow at noon (sun ${r.shadow.noon_altitude_deg}° high) and ${r.shadow.morning_shadow_m} m around 9 am / 3 pm.`
              : 'Based on the shading condition only. Enter a nearby obstruction for a geometric check.'}
            {' '}Simple sun-angle estimate, not a full 3D shading study.
          </p>
        </div>
      )}
    </>
  )
}

export default function Roof() {
  const saved = useApi('/roof')
  const [tab, setTab] = useState('manual')
  const [f, setF] = useState(DEFAULT)
  const [result, setResult] = useState(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [img, setImg] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const r = saved.data?.roof
    if (r) setF(Object.fromEntries(KEYS.map((k) => [k, r[k] ?? DEFAULT[k]])))
  }, [saved.data])

  // live preview without saving
  useEffect(() => {
    if ([f.length_m, f.width_m].some((v) => !v)) return
    const t = setTimeout(() => api('/roof/calculate', { method: 'POST', body: { ...f, save: false } })
      .then((d) => { setResult(d.result); setErr('') }).catch((e) => setErr(e.message)), 200)
    return () => clearTimeout(t)
  }, [f])

  const save = async (source) => {
    setBusy(true); setMsg(''); setErr('')
    try {
      await api('/roof/calculate', { method: 'POST', body: { ...f, source } })
      setMsg('Roof saved. Recommendations and the report now use this usable area.')
      saved.reload()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const upload = async (file) => {
    if (!file) return
    if (!/\.(jpe?g|png)$/i.test(file.name)) return setErr('Supported formats: JPG, JPEG, PNG')
    const fd = new FormData()
    fd.append('image', file)
    setBusy(true); setErr(''); setImg(null)
    try { setImg(await api('/roof/analyze', { method: 'POST', body: fd })) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const tabBtn = (id, label, Icon) => (
    <button onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${tab === id ? 'bg-forest text-white' : 'text-muted hover:bg-white'}`}>
      <Icon size={16} /> {label}
    </button>
  )

  const loc = saved.data?.location
  const mapUrl = loc && `https://www.google.com/maps/@?api=1&map_action=map&center=${loc.lat},${loc.lon}&zoom=18&basemap=satellite`
  const imageSource = tab === 'satellite' ? 'satellite' : 'image'

  return (
    <>
      <PageHeader title="Roof Intelligence" subtitle="Estimate how much of your roof can host panels. Measure it with a tape (recommended), or start from a phone photo or satellite view and enter the measured dimensions. No drone needed." />
      <div className="mb-5 inline-flex flex-wrap gap-1 rounded-xl border border-line bg-cream p-1">
        {tabBtn('manual', 'Manual measurement', Ruler)}
        {tabBtn('image', 'Phone photo (optional)', Smartphone)}
        {tabBtn('satellite', 'Satellite view (optional)', Satellite)}
      </div>

      {tab === 'manual' ? (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Card title="Roof dimensions" subtitle="Usable = (length − 2×clearance) × (width − 2×clearance) − obstacles − walkways.">
            <DimensionForm f={f} setF={setF} />
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="btn-primary" disabled={busy || !result} onClick={() => save('manual')}>Save roof</button>
              {msg && <span className="text-sm text-brand">{msg}</span>}
            </div>
            <div className="mt-3"><ErrorText>{err}</ErrorText></div>
          </Card>
          <div className="space-y-4">
            <Card title="Result">{result ? <Result r={result} /> : <p className="text-sm text-muted">Enter dimensions to calculate.</p>}</Card>
            <Notice tone="warn">Capacity uses a simplified planning assumption of about {f.m2_per_kw || 10} m² per kW, reduced for shading. Panel layout, tilt and structure must be confirmed by a site survey.</Notice>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <Notice tone="warn">
            <b>What an image can and cannot tell you.</b> A phone photo or satellite screenshot has no reliable real-world scale, and camera angle distorts shapes, so SolarTwin does <b>not</b> measure your roof from it.
            OpenCV only highlights a possible roof boundary (green) and candidate obstacle regions (blue) from edges and contours. It can miss or invent tanks, shadows and obstacles.
            Area, capacity and suitability always come from the dimensions you enter below.
          </Notice>
          {tab === 'satellite' && (
            <Card title="Satellite view" subtitle="Optional. Free satellite imagery is often months or years old and too coarse to see small obstacles.">
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
                <li>Open the satellite map{loc ? ` centred on ${loc.district}` : ''} and find your building.</li>
                <li>Use the map's scale bar or measure tool to read the roof length and width.</li>
                <li>Take a screenshot and upload it below as a visual guide, then enter the measurements.</li>
              </ol>
              {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-4 inline-flex"><ExternalLink size={15} /> Open satellite map</a>}
            </Card>
          )}
          <Card title={tab === 'satellite' ? 'Upload satellite screenshot' : 'Upload or take a rooftop photo'}
            subtitle="JPG or PNG, up to 8 MB. On a phone you can take the photo directly. A clear top-down view from a higher floor or terrace is enough.">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-cream/50 px-6 py-10 text-center hover:border-brand">
              <ImageUp className="text-brand" />
              <span className="mt-2 text-sm font-semibold">{busy ? 'Analysing…' : tab === 'satellite' ? 'Choose screenshot' : 'Choose or take a photo'}</span>
              <span className="text-xs text-muted">Preprocessing → Canny edges → contours → overlay</span>
              <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => { upload(e.target.files[0]); e.target.value = '' }} disabled={busy} />
            </label>
            <div className="mt-3"><ErrorText>{err}</ErrorText></div>
          </Card>

          {img && (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                <Card title="Original"><img src={img.image_url} alt="Uploaded roof" className="w-full rounded-lg" /></Card>
                <Card title="Analysis overlay" subtitle="Green: possible roof boundary · Blue: candidate regions"><img src={img.overlay_url} alt="Roof analysis overlay" className="w-full rounded-lg" /></Card>
              </div>
              <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
                <Card title="Manual correction" subtitle="Enter real measurements. The photo only guides where obstacles are.">
                  <DimensionForm f={f} setF={setF} />
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button className="btn-primary" disabled={busy || !result} onClick={() => save(imageSource)}>Save measured roof</button>
                    {msg && <span className="text-sm text-brand">{msg}</span>}
                  </div>
                </Card>
                <Card>
                  <div className="mb-3 flex items-center gap-2 text-forest"><CheckCircle2 size={20} className="text-brand" /><h3 className="font-bold">Roof Analysis Completed</h3></div>
                  <Row label="Detected image regions" value={img.analysis.regions_detected} />
                  <Row label="Boundary covers (of image, not of roof)" value={`${Math.round(img.analysis.roof_fraction * 100)}%`} />
                  <Row label="User-provided dimensions" value={`${f.length_m} m × ${f.width_m} m`} />
                  <Row label="Estimated usable area" value={result ? `${result.usable_area} m²` : '—'} strong />
                  <Row label="Preliminary suitability" value={result?.suitability ?? '—'} />
                  <div className="mt-3"><Notice tone="warn">Site survey required: verify dimensions, obstacles, shading and structural capacity on site.</Notice></div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
