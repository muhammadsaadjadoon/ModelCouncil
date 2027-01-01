import { useEffect, useState } from 'react'
import { ArrowRight, Grid3x3, Plus, TrendingUp, UserMinus, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, fix, num, type Batch, type Sample, type Study } from '../api'
import { useSession } from '../session'
import { clear, ORDER, times } from '../words'
import { Seats } from '../parts/charts'
import { Card, Empty, Loading } from '../parts/ui'
import { BatchTable } from './Predictions'
import { StudyTable } from './Studies'

const ALL = ORDER.map((id) => ({ id, name: id }))
export default function Home() {
  const { user, studies } = useSession(), [d, setD] = useState<{ studies: Study[]; batches: Batch[] } | null>(null), [samples, setSamples] = useState<Sample[]>([]), [error, setError] = useState(''), [which, setWhich] = useState('')
  useEffect(() => { api.overview().then(setD, (e: Error) => setError(e.message)) }, [studies])
  useEffect(() => { api.samples().then(setSamples, () => undefined) }, [])
  if (error) return <p className="alert" role="alert">{error}</p>
  if (!d) return <Loading rows={4} />
  if (!d.studies.length) return (
    <div className="rows"><section className="pane hero"><div><h2>{user!.guest ? 'Who in your ensemble only repeats the others?' : `${user!.name.split(' ')[0]}, who in your ensemble only repeats the others?`}</h2><p>ModelCouncil trains 20 models, compares their errors, sends the redundant ones home, and tests what changes.</p><Link to="/new" className="btn main big"><Plus size={19} />Use my own table</Link></div><Seats members={ALL} on={new Set(ORDER)}><strong>20</strong><span>members to start with</span></Seats></section>
      <div className="split three">{samples.map((s) => <Link key={s.id} to={`/new?sample=${s.id}`} className="pane starter"><h2>{s.about}</h2><p>{s.text}</p><small>{num(s.rows)} rows. {s.source}.</small><strong>Open {s.title.toLowerCase()}<ArrowRight size={17} /></strong></Link>)}</div>
      <div className="split three">{([[Grid3x3, 'Compare', 'How similar are the errors of two models? All 190 pairs are measured.'], [UserMinus, 'Remove', 'Redundant members leave one by one, until the council would suffer.'], [TrendingUp, 'Test', 'Everyone, the small council and the best single model meet on unseen rows.']] as const).map(([I, t, x]) => <div key={t} className="pane idea"><I size={22} /><h3>{t}</h3><p>{x}</p></div>)}</div></div>
  )
  const ready = d.studies.filter((s) => s.summary), p = ready.find((x) => x.id === which) ?? ready[0], s = p?.summary, c = s && clear(s.gain)
  return (
    <div className="rows">{s ? <section className="pane hero"><div>{ready.length > 1 && <select aria-label="Study" value={p.id} onChange={(e) => setWhich(e.target.value)}>{ready.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}<h2>{ready.length > 1 ? '' : `${p.name}: `}{s.members.length} of {s.before} members {c === 'worse' ? 'stay' : 'are enough'}</h2>
      <dl className="facts"><div><dt>{s.score} with everyone</dt><dd>{fix(s.all)}</dd></div><div><dt>{s.score} with {s.members.length} members</dt><dd>{fix(s.value)}<small>{c === 'better' ? 'better' : c === 'worse' ? 'a little worse' : 'no clear difference'}</small></dd></div><div><dt>Speed</dt><dd>{times(s.faster)}×</dd></div></dl><Link to={`/studies/${p.id}`} className="btn main">Open the study<ArrowRight size={17} /></Link></div><Seats members={ALL} on={new Set(s.members)}><strong>{fix(s.value)}</strong><span>{s.score} of the council</span></Seats></section>
      : <Card><Empty icon={<Users size={26} />} title="No result yet" text="The result of the first study appears here.">{d.studies[0] && <Link to={`/studies/${d.studies[0].id}`} className="btn main">Open the study</Link>}</Empty></Card>}
      <Card title="Studies" aside={<Link to="/studies" className="more">See all</Link>} className="flush"><StudyTable list={d.studies.slice(0, 5)} /></Card>{d.batches.length > 0 && <Card title="Predictions" aside={<Link to="/predictions" className="more">See all</Link>} className="flush"><BatchTable list={d.batches} study /></Card>}</div>
  )
}
