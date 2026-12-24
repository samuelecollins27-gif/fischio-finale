import { useEffect, useRef, useState } from 'react'
import type { Player } from '../game/types'
import { money } from '../game/market'
import { valueHistory, type ValuePoint } from '../game/growth'

type Past = Record<string, number[]>
// a big file that only this chart needs: loaded the first time a player's page opens
let loading: Promise<Past> | null = null
const loadPast = () => loading ??= import('../data/values.json').then(m => m.default as unknown as Past).catch(() => { loading = null; return {} })

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const yearOf = (m: number) => Math.floor(m / 12)
const when = (m: number) => `${MONTHS[m % 12]} ${yearOf(m)}`
/** Values from before the career are scaled, so they are not round. */
const show = (k: number) => money(k >= 10000 ? Math.round(k / 500) * 500 : k >= 1000 ? Math.round(k / 100) * 100 : Math.round(k / 5) * 5)

const H = 168, TOP = 14, BOTTOM = 22, LEFT = 46, RIGHT = 10

/** Round steps for the scale, three or so. */
function ticks(max: number): number[] {
  const raw = max / 3, unit = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(x => x * unit).find(x => x >= raw)!
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

/** How his value moved over the years, before and during the career. */
export function ValueChart({ p }: { p: Player }) {
  const [past, setPast] = useState<Past | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const [width, setWidth] = useState(340)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { let on = true; void loadPast().then(d => { if (on) setPast(d) }); return () => { on = false } }, [])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const o = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)))
    o.observe(el)
    return () => o.disconnect()
  }, [])

  const pts = valueHistory(p, past?.[p.ea ?? 0])
  const n = pts.length
  const last = pts[n - 1], before = pts[n - 2]
  const peak = pts.reduce<ValuePoint | undefined>((a, b) => !a || b.value > a.value ? b : a, undefined)
  const diff = last && before ? last.value - before.value : 0
  const pct = before ? Math.round(diff / before.value * 100) : 0

  let plot = null
  if (n >= 2) {
    const from = pts[0].month, span = Math.max(1, last.month - from)
    const scale = ticks(peak!.value), top = scale[scale.length - 1]
    const x = (m: number) => LEFT + (m - from) / span * (width - LEFT - RIGHT)
    const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM)
    const line = pts.map((q, i) => `${i ? 'L' : 'M'}${x(q.month).toFixed(1)} ${y(q.value).toFixed(1)}`).join('')
    const base = y(0)
    // as many years as fit without touching
    const years: number[] = []
    for (let yr = Math.ceil(from / 12); yr * 12 <= last.month; yr++) years.push(yr)
    const every = Math.max(1, Math.ceil(years.length / ((width - LEFT - RIGHT) / 44)))
    const start = pts.find(q => !q.real)
    const born = pts[0].real && start ? x(start.month) : null
    const q = at === null ? null : pts[Math.min(at, n - 1)]
    const move = (e: React.PointerEvent<SVGSVGElement>) => {
      const px = e.clientX - e.currentTarget.getBoundingClientRect().left
      let best = 0
      pts.forEach((t, i) => { if (Math.abs(x(t.month) - px) < Math.abs(x(pts[best].month) - px)) best = i })
      setAt(best)
    }
    const key = (e: React.KeyboardEvent) => {
      const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (!step) return
      e.preventDefault()
      setAt(i => Math.max(0, Math.min(n - 1, (i ?? n - 1) + (i === null ? 0 : step))))
    }
    plot = (
      <div className="vc-plot">
        <svg width={width} height={H} role="img" tabIndex={0} aria-label={`Valore da ${when(from)} a ${when(last.month)}: da ${show(pts[0].value)} a ${show(last.value)}, massimo ${show(peak!.value)}`}
          onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          {scale.map(v => <g key={v}><line className="vc-grid" x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} /><text className="vc-tick" x={LEFT - 7} y={y(v) + 4} textAnchor="end">{v ? money(v).replace('€', '') : '0'}</text></g>)}
          {years.filter((_, i) => (years.length - 1 - i) % every === 0).map(yr => <text key={yr} className="vc-tick" x={Math.min(width - RIGHT - 13, Math.max(LEFT + 13, x(yr * 12)))} y={H - 5} textAnchor="middle">{yr}</text>)}
          <path className="vc-area" d={`${line}L${x(last.month).toFixed(1)} ${base}L${x(from).toFixed(1)} ${base}Z`} />
          {born !== null && <line className="vc-born" x1={born} x2={born} y1={TOP - 8} y2={base} />}
          <path className="vc-line" d={line} />
          {q && <line className="vc-cross" x1={x(q.month)} x2={x(q.month)} y1={TOP - 8} y2={base} />}
          <circle className="vc-dot" cx={x((q ?? last).month)} cy={y((q ?? last).value)} r={5} />
        </svg>
        {q && <div className="vc-tip" style={{ left: Math.max(62, Math.min(width - 62, x(q.month))) }}><b>{show(q.value)}</b><span>{when(q.month)}</span></div>}
      </div>
    )
  }

  return (
    <section className="pp-sec vc" ref={box}>
      <h3>Valore negli anni</h3>
      {past !== null && (n < 2
        ? <p className="hint">La storia del suo valore comincia da qui: si aggiorna a gennaio, ad aprile e a fine stagione.</p>
        : <>
          <p className="vc-head">
            <span className={diff > 0 ? 'up' : diff < 0 ? 'down' : ''}>{diff > 0 ? '▲ +' : diff < 0 ? '▼ −' : '= '}{diff ? `${show(Math.abs(diff))} (${Math.abs(pct)}%)` : 'Stabile'}</span>
            <small>da {when(before.month)}</small>
            <span className="vc-peak">Massimo <b>{show(peak!.value)}</b></span>
          </p>
          {plot}
          {pts[0].real && <p className="hint">Fino all'estate 2026 è l'andamento reale, in proporzione al valore nel gioco. La linea tratteggiata segna l'inizio della carriera.</p>}
          <details className="vc-table">
            <summary>Tutti i valori</summary>
            <ul>{[...pts].reverse().map(q => <li key={q.month}><span>{when(q.month)}</span><b>{show(q.value)}</b></li>)}</ul>
          </details>
        </>)}
    </section>
  )
}
