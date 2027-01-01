import { useState, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fix, num, pct, type FullStudy, type Result } from '../api'
import { doubtful, err, named, times, verdict, wrongText } from '../words'
import { Chip, Families, Seats } from '../parts/charts'
import { Card, Seg } from '../parts/ui'

export default function ResultPage({ r, study, actions }: { r: Result; study: FullStudy; actions: ReactNode }) {
  const [view, setView] = useState<'after' | 'before'>('after'), v = verdict(r), name = named(r), n = r.chosen.members.length, all = r.members.length, now = view === 'after' ? r.chosen : r.everyone, on = new Set(view === 'after' ? r.chosen.members : r.members.map((m) => m.id)), to = (k: string) => `/studies/${study.id}/${k}`, d = doubtful(r), ways = Object.values(r.ways.chosen)
  return (
    <div className="rows"><section className="pane chamber"><header className="pane-head"><div><h2 className="huge">{v.title}</h2><p>{v.text}</p></div>{actions}</header>
      <div className="chamber-body"><div><Seats members={r.members} on={on}><strong>{fix(now.score)}</strong><span>{r.score}, {on.size} members</span></Seats><div className="row middle"><Seg value={view} options={[['before', `Everyone, ${all}`], ['after', `Council, ${n}`]]} onPick={setView} name="View" /></div></div>
        <div className="stay"><h3>Who stays</h3><ul>{r.members.filter((m) => m.in).map((m) => <li key={m.id}><Chip id={m.id} name={m.name} /><small>{m.what}</small></li>)}</ul><Families r={r} /></div></div></section>
      {study.council && <p className="note">You use your own council with {study.council.length} members for new rows. <Link to={to('council')}>Change it</Link></p>}
      <div className="split four"><Link to={to('similarity')} className="pane fact"><p>Similar errors</p><strong>{num(r.everyone.corr, 2)}</strong><small>Average correlation of two members. In the council: {num(r.chosen.corr ?? 0, 2)}</small></Link><Link to={to('removal')} className="pane fact"><p>Left the council</p><strong>{all - n} members</strong><small>Their errors were repeated by others, or too large</small></Link><Link to={to('change')} className="pane fact"><p>Speed</p><strong>{times(r.everyone.ms / r.chosen.ms)}× as fast</strong><small>{num(r.chosen.ms, 1)} instead of {num(r.everyone.ms, 1)} ms for 1,000 rows</small></Link><Link to={to('members')} className="pane fact"><p>Best single member</p><strong>{name(r.star.id)}</strong><small>{r.score} {fix(r.star.score)} alone</small></Link></div>
      <div className="split two"><Card title="What to take away"><ul className="ticks"><li>{v.star}</li><li>A simple average of {n} members gives {fix(ways[0].score)}, the best weights {fix(ways[1].score)}.</li>{d && <li>{d.helps ? `When the members disagree most, the council is wrong ${r.task === 'number' ? `by ${wrongText(r, d.last.wrong)} on average, and by ${wrongText(r, d.first.wrong)} when they agree most.` : `in ${wrongText(r, d.last.wrong)} of the cases. When they agree most, in ${wrongText(r, d.first.wrong)}.`}` : 'Disagreement between the members is no useful warning in this data.'}</li>}</ul><Link to={to('ask')} className="btn main">Ask the council<ArrowRight size={17} /></Link></Card>
        <Card title="How it was measured"><ul className="ticks"><li>{num(r.rows.train)} rows teach the members, {num(r.rows.choose)} others decide who leaves, and {num(r.rows.test)} rows that nobody has seen are the test{r.by_time ? '. They are the newest ones' : ''}.</li><li>The choice does not depend on one lucky sample: {pct(r.members.filter((m) => m.in).reduce((a, m) => a + m.stay, 0) / n)} of the seats stay the same, on average, when the rows that decide are drawn again.</li><li>Squared error of the council: {err(r.chosen.loss)}, of everyone: {err(r.everyone.loss)}.</li>{r.notes.map((q) => <li key={q}>{q}</li>)}</ul></Card></div></div>
  )
}
