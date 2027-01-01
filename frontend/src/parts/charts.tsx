import { useId, useState } from 'react'
import { num, pct, type Gain, type Member, type Pair, type Result, type Split } from '../api'
import { CODE, FAMILIES, FAMILY, named } from '../words'
import { useWidth } from './ui'

export function ticks(a: number, b: number, n = 4): number[] {
  const raw = (b - a || Math.abs(a) || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw)!
  const out = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(Number(v.toPrecision(12)))
  return out
}
export const signed = (v: number, d = 3) => `${v < 0 ? '−' : '+'}${num(Math.abs(v), d)}`

/** Places in a half circle, from left to right. Longer rows get more seats. */
export function places(n: number): { x: number; y: number; r: number }[] {
  const rows = n > 14 ? [0.5, 0.75, 1] : n > 7 ? [0.62, 1] : [1], sum = rows.reduce((a, b) => a + b, 0), count = rows.map((q) => Math.round((q / sum) * n))
  count[count.length - 1] += n - count.reduce((a, b) => a + b, 0)
  const all = rows.flatMap((q, k) => Array.from({ length: count[k] }, (_, i) => { const t = count[k] === 1 ? 0.5 : i / (count[k] - 1); return { t, q, x: 250 - 212 * q * Math.cos(Math.PI * t), y: 236 - 206 * q * Math.sin(Math.PI * t) } }))
  return all.sort((a, b) => a.t - b.t || a.q - b.q).map(({ x, y }) => ({ x, y, r: 21.5 }))
}
/** The chamber. Every member has a seat, coloured by family. Who left is an empty ring. */
export function Seats({ members, on, onPick, children, picked }: { members: Pick<Member, 'id' | 'name'>[]; on: Set<string>; onPick?: (id: string) => void; children?: React.ReactNode; picked?: string }) {
  const p = places(members.length)
  return (
    <div className="seats"><svg viewBox="0 0 500 268" role={onPick ? 'group' : 'img'} aria-label={onPick ? 'Seats of the council' : `Members in the council: ${members.filter((m) => on.has(m.id)).map((m) => m.name).join(', ')}`}>{members.map((m, i) => { const here = on.has(m.id), body = <><title>{`${m.name}${here ? '' : ', not in the council'}`}</title><circle cx={p[i].x} cy={p[i].y} r={p[i].r} /><text x={p[i].x} y={p[i].y + 5} textAnchor="middle">{CODE[m.id] ?? '?'}</text></>, look = `seat f-${FAMILY[m.id]} ${here ? 'in' : 'out'} ${picked === m.id ? 'picked' : ''}`
      return onPick ? <g key={m.id} className={look} role="checkbox" aria-checked={here} aria-label={m.name} tabIndex={0} onClick={() => onPick(m.id)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onPick(m.id) } }}>{body}</g> : <g key={m.id} className={look}>{body}</g> })}</svg>{children && <div className="centre">{children}</div>}</div>
  )
}
export const Chip = ({ id, name }: { id: string; name: string }) => <span className={`chip f-${FAMILY[id]}`}><i>{CODE[id]}</i>{name}</span>
export const Families = ({ r }: { r: Pick<Result, 'families'> }) => <div className="keys">{FAMILIES.map((f) => <span key={f} className={`key f-${f}`}><i />{r.families[f]}</span>)}</div>

const SHAPES = ['M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0', 'M-4.500-4.500h9v9h-9z', 'M0-5.600 5.400 4.200h-10.800z', 'M0-6.200 5.800 0 0 6.200-5.800 0z']
export interface Line { id: string; name: string; tone: number; pts: { x: number; y: number; low?: number; high?: number }[]; dots?: boolean }
/** Curves with names at their ends. With `back`, large numbers stand on the left. */
export function Curves({ lines, height = 380, xName, yText, back = false, now, nowText, xText = (v) => num(v), limits, steps }: { lines: Line[]; height?: number; xName: string; yText: (v: number) => string; back?: boolean; now?: number; nowText?: string; xText?: (v: number) => string; limits?: [number, number]; steps?: number[] }) {
  const [ref, w] = useWidth<HTMLDivElement>(720), clip = useId(), [hit, setHit] = useState<number | null>(null), wide = w > 560, L = 62, R = wide ? 142 : 14, T = nowText ? 30 : 16, B = 48, all = lines.flatMap((l) => l.pts.flatMap((p) => [p.low ?? p.y, p.high ?? p.y])), xs = [...new Set(lines.flatMap((l) => l.pts.map((p) => p.x)))].sort((a, b) => a - b), x0 = xs[0], x1 = xs[xs.length - 1]
  const [lo, hi] = limits ?? [Math.min(...all), Math.max(...all)], pad = limits ? 0 : (hi - lo) * 0.06, a = lo - pad, b = hi + pad, x = (v: number) => { const t = (v - x0) / (x1 - x0 || 1); return L + (back ? 1 - t : t) * (w - L - R) }, y = (v: number) => T + (1 - (v - a) / (b - a || 1)) * (height - T - B), last = (l: Line) => (back ? l.pts.reduce((p, q) => (q.x < p.x ? q : p)) : l.pts.reduce((p, q) => (q.x > p.x ? q : p)))
  const ends = lines.map((l) => ({ ...l, y: Math.min(height - B, Math.max(T, y(last(l).y))) })).sort((p, q) => p.y - q.y)
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 19)
  if (ends.length) ends[ends.length - 1].y = Math.min(ends[ends.length - 1].y, height - B)
  for (let i = ends.length - 2; i >= 0; i--) ends[i].y = Math.min(ends[i].y, ends[i + 1].y - 19)
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const q = e.clientX - e.currentTarget.getBoundingClientRect().left; setHit(xs.reduce((p, c) => (Math.abs(x(c) - q) < Math.abs(x(p) - q) ? c : p))) }, pt = (l: Line, v: number) => l.pts.find((p) => p.x === v), marks = steps ?? ticks(x0, x1, wide ? 8 : 4)
  return (
    <div ref={ref} className="plot"><svg width={w} height={height} role="img" aria-label={`${xName}. ${lines.map((l) => `${l.name}: ${l.pts.map((p) => `${yText(p.y)} at ${xText(p.x)}`).join(', ')}`).join('. ')}`} onPointerMove={move} onPointerLeave={() => setHit(null)}>
      <clipPath id={clip}><rect x={L - 8} y={T - 8} width={Math.max(0, w - L - R + 16)} height={height - T - B + 16} /></clipPath>
      {ticks(a, b).map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className="rule" /><text x={L - 11} y={y(v) + 4} textAnchor="end">{yText(v)}</text></g>)}{marks.map((v) => <text key={v} x={x(v)} y={height - B + 22} textAnchor="middle">{xText(v)}</text>)}<text x={(L + w - R) / 2} y={height - 5} textAnchor="middle" className="axis">{xName}</text>
      {now !== undefined && <g className="now"><line x1={x(now)} x2={x(now)} y1={T} y2={height - B} />{nowText && <text x={Math.min(w - R - 4, Math.max(L + 40, x(now)))} y={T - 11} textAnchor="middle">{nowText}</text>}</g>}
      <g clipPath={`url(#${clip})`}>{lines.map((l) => l.pts.some((p) => p.low !== undefined) && <path key={l.id} className={`band t-${l.tone}`} d={`${l.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)} ${y(p.high ?? p.y)}`).join('')}${[...l.pts].reverse().map((p) => `L${x(p.x)} ${y(p.low ?? p.y)}`).join('')}Z`} />)}{lines.map((l) => <path key={l.id} className={`line t-${l.tone}`} d={l.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)} ${y(p.y)}`).join('')} />)}{lines.map((l) => l.dots !== false && l.pts.map((p) => <path key={l.id + p.x} className={`shape t-${l.tone}`} d={SHAPES[l.tone]} transform={`translate(${x(p.x)} ${y(p.y)})`} />))}</g>
      {wide && ends.map((e) => <text key={e.id} x={w - R + 15} y={e.y + 5} className="name">{e.name}</text>)}{hit !== null && <line x1={x(hit)} x2={x(hit)} y1={T} y2={height - B} className="cursor" />}</svg>
      {!wide && <div className="keys">{lines.map((l) => <Tone key={l.id} tone={l.tone} text={l.name} />)}</div>}
      {hit !== null && <div className={`tip ${x(hit) > w * 0.55 ? 'left' : ''}`} style={{ left: x(hit), top: T + 76 }}><b>{xText(hit)} {xName.toLowerCase()}</b>{lines.map((l) => { const p = pt(l, hit); return p && <span key={l.id}><Tone tone={l.tone} text={l.name} /><em>{yText(p.y)}</em></span> })}</div>}</div>
  )
}
export const Tone = ({ tone, text }: { tone: number; text: string }) => <span className={`mark t-${tone}`}><svg viewBox="-8 -8 16 16" width={15} height={15} aria-hidden><path d={SHAPES[tone]} /></svg>{text}</span>

/** Every pair of members is one dot. */
export function Pairs({ r, pairs, height = 430 }: { r: Result; pairs: Pair[]; height?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>(720), [hit, setHit] = useState<Pair | null>(null), name = named(r), L = 70, R = 18, T = 14, B = 50, cs = pairs.map((p) => p.corr), gs = pairs.map((p) => p.gain), x0 = Math.min(...cs), x1 = Math.max(...cs), y0 = Math.min(0, ...gs), y1 = Math.max(0, ...gs), px = (x1 - x0) * 0.04 || 0.01, py = (y1 - y0) * 0.06 || 0.01, x = (v: number) => L + ((v - x0 + px) / (x1 - x0 + 2 * px)) * (w - L - R), y = (v: number) => T + (1 - (v - y0 + py) / (y1 - y0 + 2 * py)) * (height - T - B)
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top, d = (p: Pair) => (x(p.corr) - mx) ** 2 + (y(p.gain) - my) ** 2, near = pairs.reduce((p, q) => (d(q) < d(p) ? q : p)); setHit(d(near) < 700 ? near : null) }
  return (
    <div ref={ref} className="plot"><svg width={w} height={height} role="img" aria-label={`${pairs.length} pairs of members. Left: different errors. Up: the pair is better than its better member.`} onPointerMove={move} onPointerLeave={() => setHit(null)}>
      {ticks(y0, y1).map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'rule'} /><text x={L - 11} y={y(v) + 4} textAnchor="end">{v === 0 ? '0' : signed(v, Math.abs(y1 - y0) < 0.02 ? 4 : Math.abs(y1 - y0) < 0.2 ? 3 : 2)}</text></g>)}{ticks(x0, x1, w > 560 ? 6 : 4).map((v) => <text key={v} x={x(v)} y={height - B + 22} textAnchor="middle">{num(v, 2)}</text>)}<text x={(L + w - R) / 2} y={height - 5} textAnchor="middle" className="axis">Correlation of the two errors</text>
      {pairs.map((p) => { const same = FAMILY[p.a] === FAMILY[p.b]; return same ? <rect key={p.a + p.b} x={x(p.corr) - 4} y={y(p.gain) - 4} width={8} height={8} className={`dot same ${hit === p ? 'hit' : ''}`} /> : <circle key={p.a + p.b} cx={x(p.corr)} cy={y(p.gain)} r={4.6} className={`dot ${hit === p ? 'hit' : ''}`} /> })}</svg>
      <div className="keys"><span className="key dotkey"><i />Different families</span><span className="key dotkey same"><i />Same family</span></div>
      {hit && <div className={`tip ${x(hit.corr) > w * 0.55 ? 'left' : ''}`} style={{ left: x(hit.corr), top: y(hit.gain) }}><b>{name(hit.a)} + {name(hit.b)}</b><span>Correlation<em>{num(hit.corr, 3)}</em></span><span>Gain over the better one<em>{signed(hit.gain, 4)}</em></span></div>}</div>
  )
}

/** All members against all members. */
export function Matrix({ r, values, order, text, pick, onPick }: { r: Result; values: number[][]; order: number[]; text: (v: number) => string; pick: [number, number]; onPick: (p: [number, number]) => void }) {
  const n = order.length, off = order.flatMap((i) => order.filter((j) => j !== i).map((j) => values[i][j])), lo = Math.min(...off), hi = Math.max(...off), S = 30, L = 46, name = (i: number) => r.members[i].name, [hover, setHover] = useState<[number, number] | null>(null), [a, b] = hover ?? pick
  return (
    <div className="matrix"><svg viewBox={`0 0 ${L + n * S + 2} ${L + n * S + 2}`} role="grid" aria-label="Similarity of all members" onPointerLeave={() => setHover(null)}>
      {order.map((i, k) => <g key={i} className={`f-${r.members[i].family}`}><text x={L - 9} y={L + k * S + 20} textAnchor="end" className={i === a || i === b ? 'on' : ''}>{CODE[r.members[i].id]}</text><text x={L + k * S + S / 2} y={L - 12} textAnchor="middle" className={i === a || i === b ? 'on' : ''}>{CODE[r.members[i].id]}</text><rect x={L - 6} y={L + k * S} width={3.5} height={S - 1.5} className="fam" /><rect x={L + k * S} y={L - 6} width={S - 1.5} height={3.5} className="fam" /></g>)}
      {order.map((i, y) => order.map((j, x) => i === j ? <rect key={`${i}-${j}`} x={L + x * S} y={L + y * S} width={S - 1.5} height={S - 1.5} className="self" /> : <rect key={`${i}-${j}`} role="gridcell" aria-label={`${name(i)} and ${name(j)}: ${text(values[i][j])}`} x={L + x * S} y={L + y * S} width={S - 1.5} height={S - 1.5} className={`cell ${(i === pick[0] && j === pick[1]) || (i === pick[1] && j === pick[0]) ? 'on' : ''}`} style={{ '--h': (values[i][j] - lo) / (hi - lo || 1) } as React.CSSProperties} onPointerEnter={() => setHover([i, j])} onClick={() => onPick([i, j])} />))}</svg>
      <div className="scale"><span>{text(lo)}</span><i /><span>{text(hi)}</span></div></div>
  )
}

/** A gain with its 95% range around zero. */
export function Range({ g, most }: { g: Gain; most: number }) {
  const x = (v: number) => pct(Math.min(1, Math.max(0, 0.5 + v / most / 2)), 2), tone = g.low > 0 ? 'up' : g.high < 0 ? 'down' : ''
  return <div className={`range-bar ${tone}`} role="img" aria-label={`${signed(g.gain)}, from ${signed(g.low)} to ${signed(g.high)}`}><s /><i style={{ left: x(g.low), right: `calc(100% - ${x(g.high)})` }} /><b style={{ left: x(g.gain) }} /></div>
}

/** Average error of the members, minus their disagreement, is the error of the council. */
export function Balance({ s, most, text }: { s: Split; most: number; text: (v: number) => string }) {
  return <div className="balance" role="img" aria-label={`Members ${text(s.members)}, minus disagreement ${text(s.spread)}, is ${text(s.council)}`}><div><i className="rest" style={{ width: pct(s.council / most, 2) }} /><i className="won" style={{ width: pct(s.spread / most, 2) }} /></div></div>
}
