import { useState } from 'react'
import { num, type Result } from '../api'
import { doubtful, lesson, named, wrongText } from '../words'
import { Pairs, signed } from '../parts/charts'
import { Card, Seg } from '../parts/ui'

export default function Difference({ r }: { r: Result }) {
  const [who, setWho] = useState<'equal' | 'all'>('equal'), mid = [...r.pairs].map((p) => p.apart).sort((a, b) => a - b)[Math.floor(r.pairs.length / 2)], near = r.pairs.filter((p) => p.apart <= mid), list = who === 'equal' ? near : r.pairs, name = named(r), top = [...r.pairs].sort((a, b) => b.gain - a.gain).slice(0, 6), d = doubtful(r), most = d ? Math.max(...r.doubt!.bins.map((b) => b.wrong)) : 1
  return (
    <div className="rows"><div className="toolbar"><Seg value={who} options={[['equal', 'Pairs of similar quality'], ['all', `All ${r.pairs.length} pairs`]]} onPick={setWho} name="Pairs" /></div>
      <div className="split main-side"><Card title="Two members as a small council" text="Up: how much the pair is better than its better member (squared error)."><Pairs r={r} pairs={list} /></Card>
        <div className="rows"><Card title="What this means"><p>{lesson(r)}</p><dl className="facts"><div><dt>Similar quality</dt><dd>{num(r.link.equal, 2).replace('-', '−')}</dd></div><div><dt>All pairs</dt><dd>{num(r.link.all, 2).replace('-', '−')}</dd></div></dl><p className="muted">Rank correlation between similarity and gain. −1: the more different, the more gain.</p>{r.link.all > -0.2 && <p className="muted">Over all pairs the rule disappears. The most different members are often the worst ones, and a bad partner costs more than its different view brings.</p>}</Card>
          <Card title="Best partners" className="flush"><table className="list partners"><tbody>{top.map((p) => <tr key={p.a + p.b}><th scope="row">{name(p.a)} + {name(p.b)}</th><td className="r">{signed(p.gain, 4)}</td></tr>)}</tbody></table></Card></div></div>
      {d && <Card title="Disagreement as a warning" text={`The test rows in five equal groups, from agreement to dispute. ${r.task === 'number' ? 'The bars show the average error.' : 'The bars show how often the council decides wrongly.'}`}><ol className="doubts">{r.doubt!.bins.map((b, i) => <li key={i} className={i === 4 ? 'last' : ''}><b>{wrongText(r, b.wrong)}</b><i style={{ height: `${Math.max(2, (b.wrong / most) * 150)}px` }} /><span>{['Most agreement', '', 'Middle', '', 'Most dispute'][i]}</span></li>)}</ol><p>{d.helps ? 'The council shows when it may be wrong. On the page Ask the council, such rows are marked as disputed, so that a person can look at them.' : 'In this data, rows with more disagreement are not predicted worse. Do not use the mark “disputed” as a warning here.'}</p></Card>}</div>
  )
}
