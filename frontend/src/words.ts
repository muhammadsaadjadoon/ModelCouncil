import { fix, low, num, pct, type Family, type Gain, type Member, type Result, type Split } from './api'

export const FAMILIES: Family[] = ['linear', 'near', 'tree', 'boost', 'net']
/** Short names for the seats. */
export const CODE: Record<string, string> = { line: 'Li', line_firm: 'Ls', curves: 'Cu', near_5: '5', near_30: '30', near_100: '100', bayes: 'Ba', tree: 'T6', tree_deep: 'T12', forest: 'RF', forest_calm: 'CF', extra: 'ET', boost: 'B', boost_twin: 'Bh', boost_deep: 'Bd', boost_small: 'Bs', net: 'N1', net_twin: 'N2', net_wide: 'Nd', net_firm: 'Ns' }
export const ORDER = Object.keys(CODE)
export const FAMILY: Record<string, Family> = Object.fromEntries(ORDER.map((id, i) => [id, i < 3 ? 'linear' : i < 7 ? 'near' : i < 12 ? 'tree' : i < 16 ? 'boost' : 'net']))
export const named = (r: Result) => { const m = new Map(r.members.map((q) => [q.id, q.name])); return (id: string) => m.get(id) ?? id }
export const member = (r: Result, id: string): Member => r.members.find((q) => q.id === id)!
export const index = (ids: string[]) => ids.map((id) => ORDER.indexOf(id)).sort((a, b) => a - b)

/** The squared error of an average is the mean of the members' block in the matrix of error products. */
export function splitOf(gram: number[][], who: number[]): Split {
  let all = 0, own = 0
  for (const i of who) { own += gram[i][i]; for (const j of who) all += gram[i][j] }
  const members = own / who.length, council = all / who.length ** 2
  return { members, spread: members - council, council }
}
export const meanOf = (m: number[][], who: number[]) => { let s = 0, n = 0; for (const i of who) for (const j of who) if (i < j) { s += m[i][j]; n++ } return n ? s / n : null }

/** Who would leave if every pair above this similarity counted as twins: the weaker one goes, the most similar pair first. */
export function twinsAbove(m: number[][], own: number[], border: number): { out: number; twin: number; corr: number }[] {
  const left = own.map((_, i) => i), gone = []
  for (;;) {
    let a = -1, b = -1, top = border
    for (let x = 0; x < left.length; x++) for (let y = x + 1; y < left.length; y++) { const c = m[left[x]][left[y]]; if (c > top) { top = c; a = left[x]; b = left[y] } }
    if (a < 0) return gone
    const [out, twin] = own[a] > own[b] ? [a, b] : [b, a]
    left.splice(left.indexOf(out), 1); gone.push({ out, twin, corr: top })
  }
}

/** Puts similar members next to each other: always continue with the one most like the last. */
export function chain(m: number[][]): number[] {
  const n = m.length, mean = m.map((v) => v.reduce((a, b) => a + b, 0)), out = [mean.indexOf(Math.min(...mean))]
  while (out.length < n) { const last = m[out[out.length - 1]]; let best = -1; for (let i = 0; i < n; i++) if (!out.includes(i) && (best < 0 || last[i] > last[best])) best = i; out.push(best) }
  return out.reverse()
}

export const clear = (g: Gain) => (g.low > 0 ? 'better' : g.high < 0 ? 'worse' : 'open')
export const times = (v: number) => (v >= 10 ? num(v) : num(v, 1))

export function verdict(r: Result): { title: string; text: string; star: string; good: boolean } {
  const none = (a: number, b: number) => fix(a) === fix(b), n = r.chosen.members.length, all = r.members.length, g = r.change.all, s = r.change.star, c = clear(g), d = clear(s), star = low(named(r)(r.star.id)), fast = r.everyone.ms / r.chosen.ms
  return {
    good: c !== 'worse',
    title: c === 'better' ? `Smaller and better: ${n} of ${all} members stay` : c === 'worse' ? `${n} of ${all} members stay, at a small price` : `${n} of ${all} members are enough`,
    text: `Without the other ${all - n}, ${low(r.score)} is ${fix(r.chosen.score)}${none(r.chosen.score, r.everyone.score) ? ', the same as before' : ` instead of ${fix(r.everyone.score)}`}. ${none(r.chosen.score, r.everyone.score) ? '' : c === 'better' ? 'This is more than luck.' : c === 'worse' ? 'The loss is real.' : 'The difference could be luck.'}${none(r.chosen.score, r.everyone.score) ? '' : ' '}New rows are scored ${times(fast)} times as fast.`,
    star: d === 'better' ? `The council also beats its best single member (${star}, ${fix(r.star.score)}).` : d === 'worse' ? `The best single member (${star}) is better alone: ${fix(r.star.score)}. The council does not pay here.` : `The best single member (${star}) reaches ${fix(r.star.score)} alone. ${none(r.chosen.score, r.star.score) ? 'The council is no better.' : 'The difference to the council could be luck.'}`,
  }
}

/** What the picture of all pairs says. */
export function lesson(r: Result): string {
  const q = r.link.equal
  return q < -0.5 ? 'Among members of similar quality, the rule is clear: the more their errors differ, the more a pair gains.' : q < -0.2 ? 'Among members of similar quality, different errors help a little.' : 'In this data, different errors hardly help.'
}
export const doubtful = (r: Result) => { const b = r.doubt?.bins; return b ? { first: b[0], last: b[b.length - 1], helps: b[b.length - 1].wrong > 1.3 * b[0].wrong } : null }
export const wrongText = (r: Result, v: number) => (r.task === 'number' ? num(v, v >= 100 ? 0 : v >= 10 ? 1 : 2) : pct(v, 1))
/** A squared error with a sensible number of digits. */
export const err = (v: number) => num(v, 4)
export const low2 = (r: Result) => (r.task === 'binary' ? 'A vote throws the chances away, and AUC needs them.' : r.task === 'number' ? 'The middle value ignores single absurd answers.' : 'A vote counts only the decisions, not how sure the members are.')
