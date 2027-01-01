import { useEffect, useState } from 'react'
import { FileOutput } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ago, api, fix, num, pct, type Batch } from '../api'
import { useSession } from '../session'
import { Card, Empty, Loading } from '../parts/ui'
import { Row20 } from './Studies'

export function BatchTable({ list, study = false }: { list: Batch[]; study?: boolean }) {
  const go = useNavigate()
  if (!list.length) return <Empty icon={<FileOutput size={26} />} title="No predictions yet" text="Files that the council has answered appear here." />
  return <div className="table-box"><table className="list"><thead><tr><th scope="col">Data</th><th scope="col">Council</th><th scope="col" className="r">Rows</th><th scope="col" className="r">Disputed</th><th scope="col" className="r">Real quality</th></tr></thead><tbody>{list.map((b) => <tr key={b.id} className="go" onClick={() => go(`/predictions/${b.id}`)}><th scope="row"><Link to={`/predictions/${b.id}`} onClick={(e) => e.stopPropagation()}>{b.name}</Link><small>{study && `${b.study}, `}{ago(b.created)}</small></th><td><Row20 on={b.info.members} /></td><td className="r">{num(b.rows)}</td><td className="r">{pct(b.info.disputed / b.rows)}</td><td className="r strong">{b.info.real === undefined ? <span className="muted">not known</span> : <>{fix(b.info.real)}<small>{b.info.score}</small></>}</td></tr>)}</tbody></table></div>
}

export default function Predictions() {
  const { studies } = useSession(), [study, setStudy] = useState(''), [list, setList] = useState<Batch[] | null>(null), [error, setError] = useState(''), ready = studies.filter((s) => s.status === 'done')
  useEffect(() => { api.batches(study).then(setList, (e: Error) => setError(e.message)) }, [study])
  return <div className="rows"><div className="toolbar"><span className="muted grow">New rows, answered by a council.</span>{ready.length > 1 && <select aria-label="Study" value={study} onChange={(e) => { setList(null); setStudy(e.target.value) }}><option value="">All studies</option>{ready.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}{ready[0] && <Link to={`/studies/${study || ready[0].id}/ask`} className="btn main">Ask a council</Link>}</div>{error && <p className="alert" role="alert">{error}</p>}<Card className="flush">{list ? <BatchTable list={list} study /> : <Loading rows={4} />}</Card></div>
}
