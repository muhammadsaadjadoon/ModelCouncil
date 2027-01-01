import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { fix, type Arrived, type FullStudy, type Result, type Study, type User } from '../api'
import { inverse, jury, majority, phi } from '../jury'
import { places } from '../parts/charts'
import { chain, CODE, err, FAMILY, index, meanOf, ORDER, splitOf, twinsAbove, verdict } from '../words'

const r = JSON.parse(readFileSync('src/test/study.json', 'utf8')) as Result, chosen = r.chosen.members
const user: User = { id: 1, name: 'Saad Jadoon', email: 's@example.com', role: '', avatar: null, guest: false, key: null, since: '2027-01-01T00:00:00Z' }
const study: Study = { id: 's1', name: 'Deposits', file: 'deposits.parquet', status: 'done', progress: 100, step: 'Finished', target: r.target, used: 0, created: '2027-01-01T10:00:00Z',
  summary: { target: r.target, task: r.task, score: r.score, before: 20, members: chosen, value: r.chosen.score, all: r.everyone.score, star: r.star.score, star_id: r.star.id, gain: r.change.all, faster: 5.6, corr: r.everyone.corr, corr_new: r.chosen.corr, method: r.chosen.method } }
const full: FullStudy = { ...study, setup: { target: r.target, time: null, leave: [], size: 'normal' }, result: r, council: null, tries: 0 }
const cells: Arrived[] = ['boost', 'net', 'line'].map((id, i) => ({ id, alone: 0.7 + i / 50, council: 0.71 + i / 50, size: i + 1, seconds: 1 }))
const batch = { id: 3, study_id: 's1', study: 'Deposits', source: 'example', name: 'Test rows 1 to 500', rows: 500, info: { score: 'AUC', members: chosen, disputed: 98, known: 500, real: 0.79, all: 0.78, alone: chosen.map(() => 0.77), wrong_disputed: 0.25, wrong_agreed: 0.05, counts: { no: 450, yes: 50 } }, created: '2027-01-01T10:00:00Z' }
let me: User | null, sent: [string, string, unknown][], running: boolean

beforeEach(() => {
  me = user; sent = []; running = false
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} }); window.scrollTo = () => undefined
  vi.stubGlobal('fetch', async (url: string, o: RequestInit = {}) => {
    const method = o.method ?? 'GET', body = typeof o.body === 'string' ? JSON.parse(o.body) : undefined, reply = (x: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(x), { status })
    if (method !== 'GET') { sent.push([method, url, body]); expect((o.headers as Record<string, string>)['X-ModelCouncil']).toBe('1') }
    if (url === '/api/me') return reply({ user: me })
    if (url === '/api/auth/login') return reply({ detail: 'Email or password is not correct.' }, 401)
    if (url === '/api/auth/guest') { me = { ...user, guest: true }; return reply({ user: me }) }
    if (url.startsWith('/api/notices')) return method === 'POST' ? reply(null, 204) : reply([])
    if (url === '/api/samples') return reply([{ id: 'deposits', title: 'Deposits', about: 'Will the customer open a deposit?', text: 'Calls.', rows: 16000, source: 'Real' }])
    if (url === '/api/datasets/sample/deposits') return reply({ id: 'd1', name: 'deposits.parquet', rows: 16000, columns: [{ name: 'age', kind: 'number', unique: 70, missing: 0, values: [], task: 'number' }, { name: 'subscribed', kind: 'text', unique: 2, missing: 0, values: [], task: 'binary' }], preview: [['41', 'no']], suggested: { target: 'subscribed', time: null } }, 201)
    if (url === '/api/studies') return method === 'POST' ? reply({ ...study, status: 'running' }, 201) : reply([running ? { ...study, status: 'running', progress: 40, summary: null } : study])
    if (url === '/api/studies/s1') return reply(running ? { ...full, status: 'running', progress: 40, result: null } : full)
    if (url.startsWith('/api/studies/s1/live')) return reply({ status: 'running', progress: 40, step: 'Training the members', cells: cells.slice(Number(url.split('=')[1])) })
    if (url === '/api/studies/s1/stop') return reply(null, 204)
    if (url === '/api/studies/s1/try') return reply({ members: body.members, score: 0.801, loss: 0.07, split: r.chosen.split, against_all: r.change.all, against_chosen: { gain: 0.01, low: -0.01, high: 0.02 }, tries: 5 })
    if (url === '/api/studies/s1/council') return reply({ council: body.members })
    if (url === '/api/studies/s1/form') return reply([{ name: 'age', kind: 'number', value: 41, options: [] }])
    if (url === '/api/studies/s1/one') return reply({ answer: { prediction: 'no', 'chance of yes': 0.12, 'members who agree': 2, disputed: 'yes' }, votes: [{ id: 'forest', value: 0.1, says: 'no' }, { id: 'extra', value: 0.14, says: 'no' }] })
    if (url === '/api/studies/s1/example') return reply(batch, 201)
    if (url === '/api/overview') return reply({ studies: [study], batches: [batch] })
    if (url.startsWith('/api/batches/3')) { const only = url.includes('disputed'); return reply({ ...batch, target: 'subscribed', found: only ? 1 : 500, columns: ['row', 'prediction', 'chance of yes', 'members who agree', 'disputed', 'age'], rows_shown: only ? [[7, 'yes', 0.51, 4, 'yes', '33']] : [[1, 'no', 0.1, chosen.length, 'no', '41']] }) }
    if (url.startsWith('/api/batches')) return reply([batch])
    return reply({ detail: 'Not found' }, 404)
  })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

test('the browser computes the same councils as the server', () => {
  expect(r.members.map((m) => m.id)).toEqual(ORDER); expect(new Set(Object.values(CODE)).size).toBe(20); for (const m of r.members) expect(FAMILY[m.id]).toBe(m.family)
  for (const k of ['value', 'twins'] as const) { const left = [...ORDER]; for (const s of r.steps[k]) { if (s.out) left.splice(left.indexOf(s.out), 1); const q = splitOf(r.gram, index(left)); expect(q.council).toBeCloseTo(s.choose, 8); expect(q.members - q.spread).toBeCloseTo(q.council, 10) } }
  expect(meanOf(r.alike.errors!, index(chosen))).toBeCloseTo(r.chosen.corr!, 4)
})

test('a border for twins removes the same members as the server', () => {
  const gone = twinsAbove(r.alike.errors!, r.members.map((m) => m.choose), 0.99), s = r.steps.twins.slice(1).filter((q) => q.corr! > 0.99)
  expect(gone.length).toBe(s.length); expect(gone.length).toBeGreaterThan(2); expect(gone.map((q) => ORDER[q.out]).sort()).toEqual(s.map((q) => q.out).sort())
  expect(twinsAbove(r.alike.errors!, r.members.map((m) => m.choose), 1)).toEqual([]); expect([...chain(r.alike.errors!)].sort((a, b) => a - b)).toEqual(ORDER.map((_, i) => i))
})

test('the words follow from the numbers', () => {
  const g = (low: number, high: number) => verdict({ ...r, change: { ...r.change, all: { gain: 0, low, high } } })
  expect(g(0.01, 0.02).title).toContain('better'); expect(g(-0.01, 0.01).title).toContain('are enough'); expect(g(-0.02, -0.01).good).toBe(false); expect(g(-0.02, -0.01).text).toContain('real')
  expect(verdict({ ...r, change: { ...r.change, star: { gain: -1, low: -2, high: -0.5 } } }).star).toContain('does not pay')
})

test('every member has a seat of its own', () => {
  for (const n of [5, 12, 20]) { const p = places(n); expect(p).toHaveLength(n); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) expect(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y)).toBeGreaterThan(p[i].r * 1.95) }
})

test('the jury follows Condorcet', () => {
  expect(phi(1.96)).toBeCloseTo(0.975, 3); expect(inverse(0.975)).toBeCloseTo(1.96, 2)
  expect(majority(3, 0.6)).toBeCloseTo(0.648, 6); expect(jury(3, 0.6, 0)).toBeCloseTo(0.648, 3); expect(jury(1, 0.7, 0.4)).toBeCloseTo(0.7, 3)
  expect(jury(25, 0.65, 0)).toBeGreaterThan(jury(25, 0.65, 0.3)); expect(jury(25, 0.65, 0.3)).toBeGreaterThan(0.65); expect(jury(25, 0.4, 0.1)).toBeLessThan(0.4)
})

test('signed out people see the sign-in form, and a wrong password says so', async () => {
  me = null; open('/')
  await userEvent.type(await screen.findByLabelText('Email'), 'a@example.com'); await userEvent.type(screen.getByLabelText('Password'), 'wrong'); await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect((await screen.findByRole('alert')).textContent).toContain('not correct')
  await userEvent.click(screen.getByRole('button', { name: 'Continue as a guest' })); await screen.findByRole('link', { name: 'Open the study' })
})

test('every side tab opens its page', async () => {
  open('/studies/s1'); await screen.findByText('Who stays')
  const main = screen.getByRole('navigation', { name: 'Main' })
  for (const [tab, text] of [['Members', 'Strong is not enough'], ['Similarity', 'This pair'], ['Removal', 'Who left, in this order'], ['Performance change', 'Is the change real?'], ['Does difference pay?', 'Best partners'], ['Your council', 'Give and take seats'], ['Ask the council', 'Answers of this council']]) { await userEvent.click(within(main).getByRole('link', { name: tab })); await screen.findByText(text) }
  for (const t of ['Studies', 'Predictions', 'Jury lab', 'Guide', 'Account', 'Home']) { await userEvent.click(within(main).getByRole('link', { name: t })); await screen.findByRole('heading', { level: 1, name: t }) }
})

test('the slider sends members home', async () => {
  open('/studies/s1/removal'); fireEvent.change(await screen.findByLabelText('Seats in the council'), { target: { value: '19' } })
  expect(screen.getAllByText(fix(r.steps[r.chosen.method][1].score)).length).toBeGreaterThan(0); await userEvent.click(screen.getByRole('button', { name: 'Back to the recommended council' })); expect(screen.getByLabelText<HTMLInputElement>('Seats in the council').value).toBe(String(chosen.length))
})

test('a council can be changed, measured and used', async () => {
  open('/studies/s1/council'); const out = ORDER.find((id) => !chosen.includes(id))!, name = r.members.find((m) => m.id === out)!.name, want = ORDER.filter((id) => chosen.includes(id) || id === out)
  const seat = await screen.findByRole('checkbox', { name }); expect(seat.getAttribute('aria-checked')).toBe('false'); await userEvent.click(seat); expect(screen.getAllByText(err(splitOf(r.gram, index(want)).council)).length).toBeGreaterThan(0)
  await userEvent.click(screen.getByRole('button', { name: 'Measure on the test' })); await screen.findByText('0.801'); expect(sent.at(-1)).toEqual(['POST', '/api/studies/s1/try', { members: want }]); screen.getByText(/look number 5/)
  await userEvent.click(screen.getByRole('button', { name: 'Use this council' })); await waitFor(() => expect(sent.at(-1)).toEqual(['PUT', '/api/studies/s1/council', { members: want }]))
})

test('a new study sends the setup, and a running one can be stopped', async () => {
  open('/new'); await userEvent.click(await screen.findByRole('button', { name: /Will the customer/ })); await userEvent.click(await screen.findByLabelText(/Quick/)); running = true; await userEvent.click(screen.getByRole('button', { name: 'Start the study' }))
  await waitFor(() => expect(sent.at(-1)).toEqual(['POST', '/api/studies', { dataset_id: 'd1', name: 'Deposits', target: 'subscribed', time: null, leave: [], size: 'quick' }]))
  await screen.findByText('The members take their seats'); await screen.findByText('average of 3 so far'); await userEvent.click(screen.getByRole('button', { name: 'Stop' })); await waitFor(() => expect(sent.at(-1)![1]).toBe('/api/studies/s1/stop'))
})

test('the council answers, and disputed rows can be shown alone', async () => {
  open('/studies/s1/ask'); await userEvent.click(await screen.findByRole('tab', { name: 'One row' })); await screen.findByText(/^Disputed:/); expect(sent.at(-1)).toEqual(['POST', '/api/studies/s1/one', { values: { age: 41 } }])
  await userEvent.click(screen.getByRole('tab', { name: 'Test rows' })); await userEvent.click(screen.getByRole('button', { name: /^Ask about 500/ })); await screen.findByText('The members alone')
  await userEvent.click(screen.getByRole('button', { name: 'Only disputed, 98' })); await screen.findByText('33'); expect(screen.queryByText('41')).toBeNull()
})
