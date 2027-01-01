import { useEffect, useState } from 'react'
import { FolderOpen, Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ago, fix, nice, num, type Study } from '../api'
import { useSession } from '../session'
import { FAMILY, ORDER, times } from '../words'
import { Card, Empty } from '../parts/ui'

/** Twenty small marks: who stayed, in the colour of the family. */
export const Row20 = ({ on }: { on: string[] }) => <span className="row20" role="img" aria-label={`${on.length} of ${ORDER.length} members`}>{ORDER.map((id) => <i key={id} className={`f-${FAMILY[id]} ${on.includes(id) ? 'in' : ''}`} />)}</span>

export function StudyTable({ list }: { list: Study[] }) {
  const go = useNavigate()
  return (
    <div className="table-box"><table className="list"><thead><tr><th scope="col">Study</th><th scope="col">Council</th><th scope="col" className="r">Everyone</th><th scope="col" className="r">Council</th><th scope="col" className="r">Best single</th><th scope="col" className="r">Speed</th></tr></thead>
      <tbody>{list.map((p) => { const s = p.summary; return <tr key={p.id} className="go" onClick={() => go(`/studies/${p.id}`)}><th scope="row"><Link to={`/studies/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.name}</Link><small>predicts {nice(p.target)}, {ago(p.created)}</small></th>
        {p.status === 'done' && s ? <><td><Row20 on={s.members} /><small>{s.members.length} of {s.before} members</small></td><td className="r">{fix(s.all)}<small>{s.score}</small></td><td className="r strong">{fix(s.value)}<small className={s.gain.low > 0 ? 'good-text' : s.gain.high < 0 ? 'bad-text' : ''}>{s.gain.low > 0 ? 'better' : s.gain.high < 0 ? 'worse' : 'as good'}</small></td><td className="r">{fix(s.star)}</td><td className="r">{times(s.faster)}×</td></> : <td colSpan={5}>{p.status === 'running' ? <div className="running-row"><progress max={100} value={p.progress} aria-label="Progress" /><small>{p.step}</small></div> : <span className="bad-text">{p.step}</span>}</td>}</tr> })}</tbody></table></div>
  )
}

export default function Studies() {
  const { studies, refresh } = useSession(), [q, setQ] = useState(''), found = studies.filter((p) => `${p.name} ${p.target}`.toLowerCase().includes(q.toLowerCase()))
  useEffect(refresh, [refresh])
  if (!studies.length) return <Card><Empty icon={<FolderOpen size={28} />} title="No studies yet" text="A study needs a table and a column to predict."><Link to="/new" className="btn main">Start the first study</Link></Empty></Card>
  return <div className="rows"><div className="toolbar"><label className="find-in"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a study" aria-label="Find a study" /></label><span className="muted grow">{num(found.length)} of {num(studies.length)}</span><Link to="/new" className="btn main"><Plus size={18} />New study</Link></div><Card className="flush">{found.length ? <StudyTable list={found} /> : <Empty icon={<Search size={26} />} title="No study has this name" text="Try another word." />}</Card></div>
}
