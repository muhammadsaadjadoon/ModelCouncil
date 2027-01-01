import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Code, Copy, ListChecks, PencilLine, Upload } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api, fine, nice, num, pct, type Batch, type Field, type FullStudy, type OneAnswer } from '../api'
import { useSession } from '../session'
import { FAMILY, named } from '../words'
import { Chip } from '../parts/charts'
import { Card, Drop, Loading } from '../parts/ui'
import { BatchTable } from './Predictions'

const WAYS = [['file', 'File', Upload], ['example', 'Test rows', ListChecks], ['form', 'One row', PencilLine], ['api', 'Program', Code]] as const
export default function Ask({ study, onChange }: { study: FullStudy; onChange: () => void }) {
  const { toast } = useSession(), go = useNavigate(), r = study.result!, [way, setWay] = useState<(typeof WAYS)[number][0]>('file'), [busy, setBusy] = useState(''), [list, setList] = useState<Batch[] | null>(null), name = named(r), who = study.council ?? r.chosen.members
  useEffect(() => { api.batches(study.id).then(setList, () => undefined) }, [study.id])
  const send = async (work: () => Promise<Batch>, what: string) => { setBusy(what); try { const b = await work(); onChange(); go(`/predictions/${b.id}`) } catch (e) { toast((e as Error).message, true); setBusy('') } }
  return (
    <div className="rows"><div className="toolbar"><div className="chips-line">{who.map((id) => <Chip key={id} id={id} name={name(id)} />)}</div><Link to={`/studies/${study.id}/council`} className="more">{study.council ? 'Your own council' : 'Recommended council'}</Link></div>
      <Card><div className="tabs" role="tablist" aria-label="Way">{WAYS.map(([v, s, I]) => <button key={v} type="button" role="tab" aria-selected={way === v} onClick={() => setWay(v)}><I size={17} />{s}</button>)}</div>
        {way === 'file' ? <Drop small busy={busy} text={`The same columns as the training table. If “${r.target}” is filled in, the real quality is measured, too.`} onFile={(f) => send(() => api.send(study.id, f), `Asking the council about ${f.name}`)} />
          : way === 'example' ? <div className="ask"><p>Ask the council about the next 500 test rows. Their true values are known, so you see how good the answers are, and if disputed rows really are wrong more often.</p><button type="button" className="btn main" disabled={!!busy} onClick={() => send(() => api.example(study.id), 'Asking the council')}>{busy || 'Ask about 500 rows'}</button></div>
            : way === 'form' ? <OneRow study={study} /> : <ApiHelp study={study} />}</Card><Card title="Answers of this council" className="flush">{list ? <BatchTable list={list} /> : <Loading />}</Card></div>
  )
}

function OneRow({ study }: { study: FullStudy }) {
  const { toast } = useSession(), r = study.result!, name = named(r), [fields, setFields] = useState<Field[] | null>(null), [v, setV] = useState<Record<string, string>>({}), [out, setOut] = useState<OneAnswer | null>(null), ask = useCallback(async (f: Field[], values: Record<string, string>) => { try { setOut(await api.one(study.id, Object.fromEntries(f.map((x) => [x.name, values[x.name] === '' ? null : x.kind === 'number' ? Number(values[x.name]) : values[x.name]])))) } catch (x) { toast((x as Error).message, true) } }, [study.id, toast])
  useEffect(() => { api.form(study.id).then((f) => { const s = Object.fromEntries(f.map((x) => [x.name, String(x.value)])); setFields(f); setV(s); ask(f, s) }, (e: Error) => toast(e.message, true)) }, [study.id, toast, ask])
  if (!fields) return <Loading />
  const send = (e: FormEvent) => { e.preventDefault(); ask(fields, v) }, number = r.task === 'number', vals = out?.votes.map((q) => q.value) ?? [], lo = number ? Math.min(...vals) : 0, hi = number ? Math.max(...vals) : 1, a = out?.answer.prediction, mid = out ? (number ? (a as number) : r.task === 'binary' ? (out.answer[`chance of ${r.classes[1]}`] as number) : null) : null, x = (q: number) => pct(number ? 0.06 + ((q - lo) / (hi - lo || 1)) * 0.88 : 0.02 + q * 0.96, 1)
  return <form onSubmit={send} className="one"><div className="fields three-fields">{fields.map((f) => <label key={f.name} className="field"><span>{nice(f.name)}</span>{f.kind === 'number' ? <input type="number" step="any" value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} /> : <><input list={`o-${f.name}`} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} /><datalist id={`o-${f.name}`}>{f.options.map((o) => <option key={o} value={o} />)}</datalist></>}</label>)}</div>
    <div className="answer" role="status">{out ? <><span>{nice(study.target)}</span><strong>{typeof a === 'number' ? fine(a) : a}</strong><p className={out.answer.disputed === 'yes' ? 'disputed' : 'agreed'}>{out.votes.length < 2 ? 'There is only one member.' : out.answer.disputed === 'yes' ? 'Disputed: the members are unusually far apart.' : 'The members agree as usual.'}</p><p className="muted small-text">{number ? 'What every member says' : r.task === 'binary' ? `Chance of ${r.classes[1]}, member by member` : 'How sure every member is'}</p><ul className="votes">{[...out.votes].sort((p, q) => p.value - q.value).map((q) => <li key={q.id} className={`f-${FAMILY[q.id]}`}><span>{name(q.id)}</span><div>{mid !== null && <s style={{ left: x(mid) }} />}<i style={{ left: x(q.value) }} /></div><b>{number ? fine(q.value) : r.task === 'binary' ? pct(q.value) : `${q.says}, ${pct(q.value)}`}</b></li>)}</ul></> : <p className="muted">Every member gives its opinion.</p>}<button className="btn main">Ask</button></div></form>
}

function ApiHelp({ study }: { study: FullStudy }) {
  const { toast } = useSession(), code = `import requests\n\nr = requests.post(\n    "${location.origin}/api/v1/studies/${study.id}/predict",\n    headers={"Authorization": "Bearer YOUR_KEY"},\n    json={"rows": [{"column": "value"}]},\n).json()\nfor row in r["results"]:\n    print(row["prediction"], row["disputed"])`
  return <div className="ask"><p>Other programs send rows, and get the answer of the council for each of them. Up to {num(5000)} rows in one call.</p><pre tabIndex={0}>{code}</pre><div className="row"><button type="button" className="btn main" onClick={() => { navigator.clipboard?.writeText(code).then(() => toast('Copied.'), () => toast('Copying is blocked. Select the text instead.', true)) }}><Copy size={17} />Copy</button><Link to="/account?tab=api" className="btn">Get a key</Link><a href={`/api/studies/${study.id}/council.py`} className="btn" download>Train it without ModelCouncil</a></div></div>
}
