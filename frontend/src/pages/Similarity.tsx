import { useState } from 'react'
import { ALIKE, low, num, pct, type Measure, type Result } from '../api'
import { chain, CODE, err, index, meanOf } from '../words'
import { Chip, Matrix, signed } from '../parts/charts'
import { Card, Seg } from '../parts/ui'

export default function Similarity({ r }: { r: Result }) {
  const have = (Object.keys(ALIKE) as Measure[]).filter((k) => r.alike[k]), [by, setBy] = useState<Measure>('errors'), [sort, setSort] = useState<'family' | 'alike'>('family'), top = r.pairs.reduce((a, b) => (b.corr > a.corr ? b : a)), at = (id: string) => r.members.findIndex((m) => m.id === id), [pick, setPick] = useState<[number, number]>([at(top.a), at(top.b)])
  const v = r.alike[by]!, text = (q: number) => (by === 'errors' || by === 'predictions' || r.task === 'number' ? num(q, 2) : pct(q, 1)), [a, b] = pick.map((i) => r.members[i]), p = r.pairs.find((q) => (q.a === a.id && q.b === b.id) || (q.a === b.id && q.b === a.id))!, better = a.loss < b.loss ? a : b, dist = r.task === 'number' ? 'Typical distance of the two predictions, in spreads of the target.' : 'Share of the rows where the two members decide differently.'
  const ranked = [...r.pairs].sort((x, y) => y.corr - x.corr), name = (id: string) => r.members[at(id)].name, inside = index(r.chosen.members)
  const table = (list: typeof ranked) => <table className="list tight"><thead><tr><th scope="col">Pair</th><th scope="col" className="r">Errors</th></tr></thead><tbody>{list.map((q) => <tr key={q.a + q.b} className="go" onClick={() => setPick([at(q.a), at(q.b)])}><th scope="row"><button type="button">{name(q.a)} + {name(q.b)}</button></th><td className="r">{num(q.corr, 3)}</td></tr>)}</tbody></table>
  return (
    <div className="rows"><div className="toolbar"><Seg value={by} options={have.map((k) => [k, ALIKE[k].name])} onPick={setBy} name="Measure" /><Seg value={sort} options={[['family', 'By family'], ['alike', 'Similar ones together']]} onPick={setSort} name="Order" /></div>
      <div className="split main-side"><Card title={ALIKE[by].name} text={by === 'differ' ? dist : ALIKE[by].what}><Matrix r={r} values={v} order={sort === 'family' ? r.members.map((_, i) => i) : chain(r.alike.errors!)} text={text} pick={pick} onPick={setPick} /></Card>
        <div className="rows"><Card title="This pair"><div className="pair"><Chip id={a.id} name={a.name} /><Chip id={b.id} name={b.name} /></div><dl className="facts">{have.map((k) => <div key={k}><dt>{k === 'differ' && r.task !== 'number' ? 'Decide differently' : ALIKE[k].name}</dt><dd>{k === 'errors' || k === 'predictions' || r.task === 'number' ? num(r.alike[k]![pick[0]][pick[1]], 3) : pct(r.alike[k]![pick[0]][pick[1]], 1)}</dd></div>)}<div><dt>Error of the better one</dt><dd>{err(better.loss)}</dd></div><div><dt>Error as a pair</dt><dd>{err(better.loss - p.gain)}</dd></div></dl><p className="muted">{Math.abs(p.gain) < 0.00005 ? 'As a pair, they are worth as much as one of them.' : p.gain > 0 ? `Together they are better than ${low(better.name)} alone.` : `The weaker one drags the pair down by ${signed(-p.gain, 4).slice(1)}.`}</p></Card>
          <Card title="On average"><dl className="facts"><div><dt>All members</dt><dd>{num(r.everyone.corr, 3)}</dd></div><div><dt>The council</dt><dd>{num(meanOf(r.alike.errors!, inside) ?? 1, 3)}</dd></div></dl>{r.task !== 'number' && <p className="muted">Errors are always similar when the outcome itself depends on chance: nobody can know it, so all are wrong together.</p>}</Card></div></div>
      <div className="split two"><Card title="Most similar errors" className="flush"><div className="table-box">{table(ranked.slice(0, 7))}</div></Card><Card title="Most different errors" className="flush"><div className="table-box">{table(ranked.slice(-7).reverse())}</div></Card></div>
      <Card title="Letters on the seats"><ul className="letters">{r.members.map((m) => <li key={m.id} className={`f-${m.family}`}><i>{CODE[m.id]}</i>{m.name}</li>)}</ul></Card></div>
  )
}
