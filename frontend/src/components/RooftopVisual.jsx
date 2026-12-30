// Self-contained rooftop scene (no external image needed): pitched roof in perspective with a 2×5 panel array.
export default function RooftopVisual() {
  const rows = 2, cols = 5
  // roof plane corners (perspective quad)
  const TL = [150, 205], TR = [520, 175], BR = [600, 330], BL = [95, 375]
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const pt = (u, v) => lerp(lerp(TL, TR, u), lerp(BL, BR, u), v)
  const panels = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u0 = 0.08 + c * 0.168, u1 = u0 + 0.158, v0 = 0.1 + r * 0.42, v1 = v0 + 0.38
    panels.push({ key: `${r}${c}`, quad: [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)], u0, u1, v0, v1 })
  }
  const poly = (q) => q.map((p) => p.join(',')).join(' ')

  return (
    <svg viewBox="0 0 680 560" className="h-full w-full" role="img" aria-label="Rooftop with solar panels">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfe3d6" /><stop offset="1" stopColor="#f3efe2" /></linearGradient>
        <linearGradient id="panel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1f3b5a" /><stop offset="0.55" stopColor="#14283f" /><stop offset="1" stopColor="#0d1b2c" /></linearGradient>
        <linearGradient id="glare" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="0.4" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b6d5c" /><stop offset="1" stopColor="#6f5546" /></linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#efe9dc" /><stop offset="1" stopColor="#ddd4c1" /></linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#fff7d6" /><stop offset="1" stopColor="#fff7d6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="680" height="560" fill="url(#sky)" />
      <circle cx="560" cy="85" r="90" fill="url(#sun)" />
      <circle cx="560" cy="85" r="26" fill="#fff4c2" />
      {/* distant trees */}
      <path d="M0 400 Q60 350 120 395 Q170 345 230 392 Q300 360 340 400 L340 560 L0 560Z" fill="#a9c3a4" opacity="0.6" />
      {/* house body */}
      <polygon points="95,375 600,330 600,500 95,520" fill="url(#wall)" />
      <polygon points="600,330 640,300 640,470 600,500" fill="#cfc4ae" />
      {/* roof */}
      <polygon points={poly([TL, TR, BR, BL])} fill="url(#roof)" />
      <polygon points={poly([TR, [560, 150], [640, 300], BR])} fill="#5e4739" />
      <polyline points={poly([BL, BR])} stroke="#4a382d" strokeWidth="5" fill="none" />
      {/* panels */}
      {panels.map((p) => (
        <g key={p.key}>
          <polygon points={poly(p.quad)} fill="url(#panel)" stroke="#c9d2da" strokeWidth="2" />
          {[1, 2, 3].map((i) => { const t = p.u0 + ((p.u1 - p.u0) * i) / 4; return <line key={`u${i}`} x1={pt(t, p.v0)[0]} y1={pt(t, p.v0)[1]} x2={pt(t, p.v1)[0]} y2={pt(t, p.v1)[1]} stroke="#3c5674" strokeWidth="0.8" /> })}
          {[1, 2, 3, 4, 5].map((i) => { const t = p.v0 + ((p.v1 - p.v0) * i) / 6; return <line key={`v${i}`} x1={pt(p.u0, t)[0]} y1={pt(p.u0, t)[1]} x2={pt(p.u1, t)[0]} y2={pt(p.u1, t)[1]} stroke="#3c5674" strokeWidth="0.8" /> })}
          <polygon points={poly(p.quad)} fill="url(#glare)" />
        </g>
      ))}
      {/* windows & door */}
      <polygon points="150,420 230,414 230,470 150,476" fill="#9fb7b0" stroke="#fff" strokeWidth="3" />
      <polygon points="300,408 370,403 370,500 300,505" fill="#6f5546" />
      <polygon points="440,396 530,389 530,445 440,452" fill="#9fb7b0" stroke="#fff" strokeWidth="3" />
      <rect x="0" y="515" width="680" height="45" fill="#b9c9a8" />
    </svg>
  )
}
