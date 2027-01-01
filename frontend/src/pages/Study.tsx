import { useCallback, useEffect, useRef, useState } from 'react'
import { Ellipsis, FileText, Square, TriangleAlert } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, fix, num, type Arrived, type FullStudy } from '../api'
import { useSession } from '../session'
import { ORDER } from '../words'
import { Curves, Seats } from '../parts/charts'
import { Card, Dialog, Empty, Loading, useOutside } from '../parts/ui'
import { SECTIONS } from '../parts/Shell'
import ResultPage from './Result'
import Members from './Members'
import Similarity from './Similarity'
import Removal from './Removal'
import Change from './Change'
import Difference from './Difference'
import Council from './Council'
import Ask from './Ask'

export default function StudyPage() {
  const { id = '', tab = '' } = useParams(), { toast, refresh } = useSession(), go = useNavigate(), [s, setS] = useState<FullStudy | null>(null), [error, setError] = useState(''), [menu, setMenu] = useState(false), [ask, setAsk] = useState<'' | 'rename' | 'delete'>(''), [name, setName] = useState('')
  const box = useOutside(menu, useCallback(() => setMenu(false), [])), load = useCallback(() => api.study(id).then(setS, (e: Error) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (s) document.title = `${tab ? `${SECTIONS.find(([k]) => k === tab)?.[1]}, ` : ''}${s.name} | ModelCouncil` }, [s, tab])
  const ended = useCallback(() => { load(); refresh() }, [load, refresh])
  if (error) return <Card><Empty icon={<FileText size={26} />} title="This study cannot be opened" text={error}><Link to="/studies" className="btn main">All studies</Link></Empty></Card>
  if (!s) return <Loading rows={5} />
  const run = async (work: () => Promise<unknown>, after?: () => void) => { try { await work(); after?.() } catch (e) { toast((e as Error).message, true) } }, again = () => run(() => api.rerun(id), () => { setMenu(false); ended() }), r = s.result
  const actions = <div className="row">{r && <Link to={`/studies/${id}/report`} className="btn"><FileText size={17} />Report</Link>}<div ref={box} className="bell"><button type="button" className="btn square" aria-label="More actions" aria-expanded={menu} onClick={() => setMenu(!menu)}><Ellipsis size={19} /></button>{menu && <div className="menu"><button type="button" onClick={() => { setName(s.name); setAsk('rename'); setMenu(false) }}>Rename</button>{r && <><a href={`/api/studies/${id}/council.py`} download>Download Python script</a><a href={`/api/studies/${id}/members.csv`} download>Download all members</a></>}<a href={`/api/studies/${id}/data.csv`} download>Download the table</a>{s.status !== 'running' && <button type="button" onClick={again}>Run again</button>}<button type="button" className="bad-text" onClick={() => { setAsk('delete'); setMenu(false) }}>Delete</button></div>}</div></div>
  return (
    <>{s.status === 'running' ? <Live key={s.id} study={s} onEnd={ended} /> : s.status === 'failed' ? <Card title={s.name} aside={actions}><Empty icon={<TriangleAlert size={26} />} title="This study has no result" text={s.step}><button type="button" className="btn main" onClick={again}>Run again</button></Empty></Card>
      : r && (tab === 'members' ? <Members r={r} /> : tab === 'similarity' ? <Similarity r={r} /> : tab === 'removal' ? <Removal r={r} /> : tab === 'change' ? <Change r={r} /> : tab === 'difference' ? <Difference r={r} /> : tab === 'council' ? <Council study={s} onChange={ended} /> : tab === 'ask' ? <Ask study={s} onChange={ended} /> : <ResultPage r={r} study={s} actions={actions} />)}
      {ask === 'rename' && <Dialog title="Rename study" onClose={() => setAsk('')}><form onSubmit={(e) => { e.preventDefault(); run(() => api.rename(id, name), () => { setAsk(''); ended() }) }}><label className="field"><span>Name</span><input value={name} maxLength={120} required onChange={(e) => setName(e.target.value)} /></label><button className="btn main">Save</button></form></Dialog>}
      {ask === 'delete' && <Dialog title="Delete this study?" onClose={() => setAsk('')}><p>All 20 members and {num(s.used)} predicted rows will be gone. This cannot be undone.</p><div className="row"><button type="button" className="btn danger" onClick={() => run(() => api.deleteStudy(id), () => { refresh(); go('/studies'); toast('Study deleted.') })}>Delete</button><button type="button" className="btn" onClick={() => setAsk('')}>Keep it</button></div></Dialog>}</>
  )
}

const ALL = ORDER.map((id) => ({ id, name: id }))
function Live({ study, onEnd }: { study: FullStudy; onEnd: () => void }) {
  const { toast } = useSession(), [cells, setCells] = useState<Arrived[]>([]), [now, setNow] = useState({ progress: study.progress, step: study.step }), [stopping, setStopping] = useState(false), count = useRef(0)
  useEffect(() => {
    let on = true, t = 0
    const look = async () => { try { const v = await api.live(study.id, count.current); if (!on) return; if (v.cells.length) { count.current += v.cells.length; setCells((a) => [...a, ...v.cells]) } setNow({ progress: v.progress, step: v.step }); if (v.status !== 'running') { onEnd(); return } } catch { /* try again */ } if (on) t = window.setTimeout(look, 500) }
    look()
    return () => { on = false; clearTimeout(t) }
  }, [study.id, onEnd])
  const last = cells[cells.length - 1]
  return <div className="rows"><Card title="The members take their seats" text={now.step} aside={<button type="button" className="btn" disabled={stopping} onClick={() => { setStopping(true); api.stop(study.id).catch((e: Error) => { toast(e.message, true); setStopping(false) }) }}><Square size={15} />{stopping ? 'Stopping' : 'Stop'}</button>}><progress max={100} value={now.progress} aria-label="Progress" /><p className="muted">You can leave this page.</p></Card>
    <div className="split two"><Card><Seats members={ALL} on={new Set(cells.map((c) => c.id))}><strong>{last ? fix(last.council) : cells.length}</strong><span>{last ? `average of ${last.size} so far` : 'nobody is here yet'}</span></Seats></Card><Card title="The average grows">{cells.length > 1 ? <Curves lines={[{ id: 'c', name: 'Together', tone: 0, pts: cells.map((c) => ({ x: c.size, y: c.council })) }, { id: 'a', name: 'New member', tone: 1, pts: cells.map((c) => ({ x: c.size, y: c.alone })) }]} height={310} xName="Members" yText={fix} /> : <p className="waiting">The first members are in training.</p>}</Card></div></div>
}
