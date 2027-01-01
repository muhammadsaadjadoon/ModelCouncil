export type Task = 'binary' | 'classes' | 'number'
export type Family = 'linear' | 'near' | 'tree' | 'boost' | 'net'
export type Measure = 'errors' | 'predictions' | 'differ' | 'both_wrong'
export type Method = 'twins' | 'value' | 'weakest'
export type Way = 'average' | 'weights' | 'vote'
export type Values = Record<string, number | string | null>
export interface User { id: number; name: string; email: string | null; role: string; avatar: string | null; guest: boolean; key: string | null; since: string }
export interface Gain { gain: number; low: number; high: number }
export interface Split { members: number; spread: number; council: number }
export interface Member { id: string; name: string; family: Family; what: string; score: number; loss: number; choose: number; needed: number; twin: string; twin_corr: number; average_corr: number; in: boolean; stay: number; weight: number; weight_chosen: number; seconds: number; ms: number }
export interface Step { size: number; choose: number; test: number; score: number; check?: number; out?: string; twin?: string; corr?: number }
export interface Pair { a: string; b: string; corr: number; gain: number; apart: number }
export interface Result {
  target: string; task: Task; classes: string[]; score: string; loss: string; base: number; base_loss: number; time: string | null; by_time: boolean; rows: { train: number; choose: number; test: number; all: number }; families: Record<Family, string>
  members: Member[]; alike: Partial<Record<Measure, number[][]>>; gram: number[][]; steps: Record<Method, Step[]>; luck: { size: number; mid: number; low: number; high: number; score: number }[]; found: Record<'twins' | 'value', string[]>
  chosen: { method: 'twins' | 'value'; members: string[]; score: number; loss: number; ms: number; split: Split; corr: number | null }; everyone: { score: number; loss: number; ms: number; split: Split; corr: number }; star: { id: string; score: number; loss: number }
  ways: Record<'all' | 'chosen', Record<Way, { score: number; loss: number }>>; change: Record<'all' | 'star' | 'all_star', Gain>; pairs: Pair[]; link: { all: number; equal: number }; doubt: { bins: { spread: number; wrong: number; loss: number; rows: number }[]; link: number; border: number } | null; notes: string[]
}
export interface Summary { target: string; task: Task; score: string; before: number; members: string[]; value: number; all: number; star: number; star_id: string; gain: Gain; faster: number; corr: number; corr_new: number | null; method: 'twins' | 'value' }
export interface Study { id: string; name: string; file: string; status: 'running' | 'done' | 'failed'; progress: number; step: string; summary: Summary | null; target: string; used: number; created: string }
export type Size = 'quick' | 'normal' | 'thorough'
export interface Setup { target: string; time: string | null; leave: string[]; size: Size }
export interface FullStudy extends Study { setup: Setup; result: Result | null; council: string[] | null; tries: number }
export interface Arrived { id: string; alone: number; council: number; size: number; seconds: number }
export interface Column { name: string; kind: 'date' | 'text' | 'number'; unique: number; missing: number; values: { value: string; count: number; share: number }[]; task: Task | null }
export interface Dataset { id: string; name: string; rows: number; columns: Column[]; preview: (string | null)[][]; suggested: { target: string | null; time: string | null } }
export interface Sample { id: string; title: string; about: string; text: string; rows: number; source: string }
export interface Batch { id: number; study_id: string; study: string; source: 'file' | 'example' | 'api'; name: string; rows: number; info: { score: string; members: string[]; disputed: number; known?: number; real?: number; all?: number; alone?: number[]; wrong_disputed?: number; wrong_agreed?: number; mean?: number; low?: number; high?: number; counts?: Record<string, number> }; created: string }
export interface FullBatch extends Batch { target: string; found: number; columns: string[]; rows_shown: (string | number | null)[][] }
export interface Notice { id: number; study_id: string | null; study: string | null; kind: 'done' | 'failed'; text: string; seen: boolean; created: string }
export interface Field { name: string; kind: 'number' | 'text'; value: string | number; options: string[] }
export interface OneAnswer { answer: Record<string, string | number>; votes: { id: string; value: number; says: string | null }[] }
export interface Trial { members: string[]; score: number; loss: number; split: Split; against_all: Gain; against_chosen: Gain; tries: number }

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  const form = body instanceof FormData
  try {
    r = await fetch(path, { method, credentials: 'same-origin', headers: { 'X-ModelCouncil': '1', ...(body && !form ? { 'Content-Type': 'application/json' } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined })
  } catch { throw new ApiError('ModelCouncil is not answering. Check that the program is still running.', 0) }
  if (r.status === 204) return undefined as T
  const data = await r.json().catch(() => null)
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith('/api/auth')) window.dispatchEvent(new Event('modelcouncil-signed-out'))
    const d = data?.detail
    throw new ApiError(typeof d === 'string' ? d : Array.isArray(d) ? String(d[0]?.msg ?? '').replace(/^Value error, /, '') || 'Check your entries.' : 'Something went wrong. Try again.', r.status)
  }
  return data as T
}
const file = (f: File) => { const d = new FormData(); d.append('file', f); return d }

export const api = {
  me: () => call<{ user: User | null }>('/api/me'),
  register: (b: { name: string; email: string; password: string }) => call<{ user: User }>('/api/auth/register', 'POST', b),
  login: (b: { email: string; password: string }) => call<{ user: User }>('/api/auth/login', 'POST', b),
  guest: () => call<{ user: User }>('/api/auth/guest', 'POST'),
  logout: () => call<void>('/api/auth/logout', 'POST'),
  profile: (b: { name?: string; role?: string; avatar?: string }) => call<{ user: User }>('/api/me', 'PATCH', b),
  password: (b: { current: string; new: string }) => call<void>('/api/me/password', 'POST', b),
  remove: (password: string) => call<void>('/api/me/delete', 'POST', { password }),
  key: () => call<{ key: string; user: User }>('/api/me/key', 'POST'),
  dropKey: () => call<{ user: User }>('/api/me/key', 'DELETE'),
  samples: () => call<Sample[]>('/api/samples'),
  sample: (id: string) => call<Dataset>(`/api/datasets/sample/${id}`, 'POST'),
  upload: (f: File) => call<Dataset>('/api/datasets', 'POST', file(f)),
  studies: () => call<Study[]>('/api/studies'),
  study: (id: string) => call<FullStudy>(`/api/studies/${id}`),
  live: (id: string, after: number) => call<{ status: Study['status']; progress: number; step: string; cells: Arrived[] }>(`/api/studies/${id}/live?after=${after}`),
  create: (b: Setup & { dataset_id: string; name: string }) => call<Study>('/api/studies', 'POST', b),
  rename: (id: string, name: string) => call<Study>(`/api/studies/${id}`, 'PATCH', { name }),
  stop: (id: string) => call<void>(`/api/studies/${id}/stop`, 'POST'),
  rerun: (id: string) => call<Study>(`/api/studies/${id}/rerun`, 'POST'),
  deleteStudy: (id: string) => call<void>(`/api/studies/${id}`, 'DELETE'),
  overview: () => call<{ studies: Study[]; batches: Batch[] }>('/api/overview'),
  notices: () => call<Notice[]>('/api/notices'),
  seen: () => call<void>('/api/notices/seen', 'POST'),
  attempt: (id: string, members: string[]) => call<Trial>(`/api/studies/${id}/try`, 'POST', { members }),
  use: (id: string, members: string[]) => call<{ council: string[] | null }>(`/api/studies/${id}/council`, 'PUT', { members }),
  batches: (study = '') => call<Batch[]>(`/api/batches${study ? `?study=${study}` : ''}`),
  batch: (id: number, skip = 0, disputed = false) => call<FullBatch>(`/api/batches/${id}?skip=${skip}&take=20${disputed ? '&disputed=true' : ''}`),
  deleteBatch: (id: number) => call<void>(`/api/batches/${id}`, 'DELETE'),
  send: (id: string, f: File) => call<Batch>(`/api/studies/${id}/predict`, 'POST', file(f)),
  example: (id: string) => call<Batch>(`/api/studies/${id}/example`, 'POST'),
  form: (id: string) => call<Field[]>(`/api/studies/${id}/form`),
  one: (id: string, values: Values) => call<OneAnswer>(`/api/studies/${id}/one`, 'POST', { values }),
}

export const METHODS: Record<Method, { name: string; what: string }> = {
  twins: { name: 'Twins first', what: 'The two most similar members are found, and the weaker one leaves.' },
  value: { name: 'Least useful first', what: 'The member leaves whose absence helps the council most, or harms it least.' },
  weakest: { name: 'Weakest first', what: 'The member with the lowest quality of its own leaves.' },
}
export const WAYS: Record<Way, { name: string; what: string }> = { average: { name: 'Average', what: 'Every member counts the same.' }, weights: { name: 'Weights', what: 'Weights that were best on the rows that choose.' }, vote: { name: 'Vote', what: 'Every member has one vote. For numbers, the middle one wins.' } }
export const ALIKE: Record<Measure, { name: string; what: string }> = {
  errors: { name: 'Errors', what: 'Correlation of the errors. 1 means that two members are always wrong in the same way.' },
  predictions: { name: 'Predictions', what: 'Correlation of the predictions themselves.' },
  differ: { name: 'Difference', what: '' },
  both_wrong: { name: 'Both wrong', what: 'Share of the rows where both members decide wrongly. No average can repair these rows.' },
}
export const num = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
export const pct = (v: number, d = 0) => `${num(v * 100, d)}%`
export const fix = (v: number) => num(v, 3)
/** A loss or a value with a sensible number of digits for its size. */
export const fine = (v: number) => num(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 100 ? 1 : Math.abs(v) >= 10 ? 2 : 3)
export const show = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? '' : typeof v === 'string' ? v : v.toLocaleString('en-US', { maximumFractionDigits: 4, useGrouping: Math.abs(v) >= 10000 }))
export const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export function ago(s: string) {
  const m = (Date.now() - new Date(s).getTime()) / 60000
  return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : day(s)
}
/** A name inside a sentence. */
export const low = (s: string) => (/^[A-Z][^a-z]|^Bayes/.test(s) ? s : s[0].toLowerCase() + s.slice(1))
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`
export const nice = (s: string) => s.replaceAll('_', ' ')
export const list = (v: string[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`)
