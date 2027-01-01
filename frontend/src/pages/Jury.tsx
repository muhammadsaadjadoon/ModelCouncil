import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { pct } from '../api'
import { jury } from '../jury'
import { Curves } from '../parts/charts'
import { Card } from '../parts/ui'

const SIZES = Array.from({ length: 25 }, (_, i) => 2 * i + 1)
export default function Jury() {
  const [p, setP] = useState(0.65), [same, setSame] = useState(0.3), [n, setN] = useState(15), lines = useMemo(() => [{ id: 'free', name: 'No shared luck', tone: 1, dots: false, pts: SIZES.map((k) => ({ x: k, y: jury(k, p, 0) })) }, { id: 'now', name: 'Your jury', tone: 0, dots: false, pts: SIZES.map((k) => ({ x: k, y: jury(k, p, same) })) }], [p, same]), now = jury(n, p, same), free = jury(n, p, 0), end = jury(49, p, same), slider = (text: string, show: string, v: number, lo: number, hi: number, set: (v: number) => void, help: string, step = 1) => <label className="slider"><span>{text}<b>{show}</b></span><input type="range" min={lo} max={hi} step={step} value={v} aria-label={text} style={{ '--v': pct((v - lo) / (hi - lo), 1) } as React.CSSProperties} onChange={(e) => set(Number(e.target.value))} /><small>{help}</small></label>
  const need = SIZES.find((k) => jury(k, p, same) >= end - 0.005 * Math.sign(end - p || 1))
  return (
    <div className="split main-side"><Card title="When does a majority know more?" text="A jury decides by majority. Every member is right with the same chance, but some of their luck is shared."><Curves lines={lines} height={430} xName="Members" yText={(v) => pct(v)} limits={[Math.min(0.5, p < 0.5 ? 0 : 0.5), 1]} now={n} nowText={pct(now, 1)} steps={[1, 9, 19, 29, 39, 49]} />
      <p>{p <= 0.5 ? 'Members that are wrong more often than right make a large jury worse, not better.' : same < 0.05 ? 'With independent members, every new one helps. Real models learn from the same rows, so they are never independent.' : `The line gets flat early. From ${need ?? 1} members on, more of the same kind bring less than half a percentage point. Different members would.`}</p></Card>
      <div className="rows"><Card className="verdict"><p>The majority of {n} is right in</p><strong className="score-big">{pct(now, 1)}</strong><p className="muted">One member alone: {pct(p)}. Without shared luck: {pct(free, 1)}.</p></Card><Card title="Your jury">{slider('Members', String(n), n, 1, 49, setN, 'Only odd numbers, so there is always a majority', 2)}{slider('One member is right in', pct(p), Math.round(p * 100), 40, 90, (v) => setP(v / 100), 'The quality of everyone alone')}{slider('Shared luck', pct(same), Math.round(same * 100), 0, 95, (v) => setSame(v / 100), 'How much the members err together')}</Card><Card title="From here to models"><p className="muted">This is Condorcet’s jury theorem from 1785, with linked members. The page <Link to="/guide">Guide</Link> explains how a study measures the same with real models.</p></Card></div></div>
  )
}
