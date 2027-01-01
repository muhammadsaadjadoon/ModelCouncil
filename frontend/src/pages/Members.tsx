import { useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { fix, num, pct, type Member, type Result } from '../api'
import { CODE, err, named } from '../words'
import { Families } from '../parts/charts'
import { Card, Seg } from '../parts/ui'

const KEYS: [keyof Member, string, boolean][] = [['score', '', true], ['loss', 'Error', false], ['average_corr', 'Like the others', false], ['twin_corr', 'Closest twin', true], ['needed', 'Needed', true], ['stay', 'Stays in redraws', true], ['ms', 'ms per 1,000 rows', true]]
export default function Members({ r }: { r: Result }) {
  const [by, setBy] = useState<keyof Member>('score'), [who, setWho] = useState<'all' | 'in' | 'out'>('all'), name = named(r), down = KEYS.find(([k]) => k === by)![2], list = r.members.filter((m) => who === 'all' || m.in === (who === 'in')).sort((a, b) => ((b[by] as number) - (a[by] as number)) * (down ? 1 : -1)), best = Math.max(...r.members.map((m) => m.score)), worst = Math.min(r.base, ...r.members.map((m) => m.score)), most = Math.max(...r.members.map((m) => Math.abs(m.needed)))
  return (
    <div className="rows"><div className="toolbar"><Families r={r} /><Seg value={who} options={[['all', `All ${r.members.length}`], ['in', 'In the council'], ['out', 'Left']]} onPick={setWho} name="Members" /></div>
      <Card className="flush"><div className="table-box"><table className="list dense"><thead><tr><th scope="col">Member</th>{KEYS.map(([k, t]) => <th key={k} scope="col" className={k === 'twin_corr' || k === 'needed' ? '' : 'r'} aria-sort={by === k ? 'descending' : undefined}><button type="button" className={by === k ? 'on' : ''} onClick={() => setBy(k)}>{t || r.score}{by === k && <ArrowDown size={14} />}</button></th>)}</tr></thead>
        <tbody>{list.map((m) => <tr key={m.id} className={m.in ? 'staying' : ''}><th scope="row"><span className={`member f-${m.family} ${m.in ? 'in' : 'out'}`}><i>{CODE[m.id]}</i><span>{m.name}<small>{m.what}</small></span></span></th><td className="r strong">{fix(m.score)}<div className={`under f-${m.family}`}><i style={{ width: pct((m.score - worst) / (best - worst || 1), 1) }} /></div></td><td className="r">{err(m.loss)}</td><td className="r">{num(m.average_corr, 2)}</td><td>{name(m.twin)}<small>{num(m.twin_corr, 3)}</small></td><td><div className={`need ${m.needed > 0 ? 'up' : 'down'}`}><i style={{ width: pct(Math.abs(m.needed) / (most || 1) / 2, 1) }} /></div><small>{m.needed > 0 ? 'helps everyone' : 'harms everyone'}</small></td><td className="r">{pct(m.stay)}</td><td className="r">{num(m.ms, 1)}</td></tr>)}</tbody></table></div></Card>
      <div className="split three"><Card title="Needed"><p>How the squared error of all {r.members.length} members changes when only this one goes. To the right: everyone would miss it.</p></Card><Card title="Stays in redraws"><p>The rows that decide were drawn again 100 times. This is how often the member kept its seat. A value near 50% means that others could take its place.</p></Card><Card title="Strong is not enough"><p>A strong member can leave because a twin says the same. A weak one can stay because its errors are different.</p></Card></div></div>
  )
}
