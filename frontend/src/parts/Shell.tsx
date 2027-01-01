import { useCallback, useEffect, useState } from 'react'
import { Armchair, Bell, BookOpen, ChevronRight, CircleAlert, CircleCheck, FileOutput, FolderOpen, Gavel, GitCompareArrows, Grid3x3, House, LogOut, Menu, Moon, PanelLeft, Plus, Scale, Search, Sun, TrendingUp, UserMinus, UserRound, Users, type LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ago, api, type Notice } from '../api'
import { useSession } from '../session'
import Find from './Find'
import { Avatar, useOutside } from './ui'

const TOP: [string, string, LucideIcon][] = [['/', 'Home', House], ['/studies', 'Studies', FolderOpen]], LOW: [string, string, LucideIcon][] = [['/predictions', 'Predictions', FileOutput], ['/jury', 'Jury lab', Gavel], ['/guide', 'Guide', BookOpen], ['/account', 'Account', UserRound]]
export const SECTIONS: [string, string, LucideIcon][] = [['', 'Result', Scale], ['members', 'Members', Users], ['similarity', 'Similarity', Grid3x3], ['removal', 'Removal', UserMinus], ['change', 'Performance change', TrendingUp], ['difference', 'Does difference pay?', GitCompareArrows], ['council', 'Your council', Armchair], ['ask', 'Ask the council', FileOutput]]

export default function Shell() {
  const { user, setUser, toast, dark, setDark, studies } = useSession(), go = useNavigate(), { pathname } = useLocation()
  const [small, setSmall] = useState(() => { try { return localStorage.getItem('modelcouncil-side') === 'small' } catch { return false } }), [drawer, setDrawer] = useState(false), [find, setFind] = useState(false), [seenPath, setSeenPath] = useState(pathname), [shut, setShut] = useState('')
  const [me, setMe] = useState(false), [bell, setBell] = useState(false), [notes, setNotes] = useState<Notice[]>([])
  if (seenPath !== pathname) { setSeenPath(pathname); setDrawer(false); setMe(false); setBell(false); setShut('') }
  const meRef = useOutside(me, useCallback(() => setMe(false), [])), bellRef = useOutside(bell, useCallback(() => setBell(false), []))
  const load = useCallback(() => { api.notices().then(setNotes, () => undefined) }, [])
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load, pathname, studies])
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true) } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [])
  const fold = () => { setSmall(!small); try { localStorage.setItem('modelcouncil-side', small ? 'wide' : 'small') } catch { /* storage can be blocked */ } }
  const leave = async () => { try { await api.logout() } catch { /* the cookie is gone either way */ } setUser(null); go('/login') }
  const [, part = '', id = '', sub = ''] = pathname.split('/'), open = part === 'studies' && id ? studies.find((s) => s.id === id) : undefined, fresh = notes.filter((n) => !n.seen).length
  const showBell = () => { setBell(!bell); if (!bell && fresh) { api.seen().then(() => setTimeout(load, 1500), () => toast('Could not update the notifications.', true)) } }
  const title = open && open.status !== 'done' ? (open.status === 'running' ? 'Progress' : 'No result') : open ? SECTIONS.find(([k]) => k === sub)?.[1] : part === 'new' ? 'New study' : part === 'predictions' && id ? `Predictions ${id}` : [...TOP, ...LOW].find(([p]) => p === `/${part}`)?.[1] ?? 'Page'
  const shown = studies.slice(0, 5), list = open && !shown.includes(open) ? [...shown.slice(0, 4), open] : shown, item = ([p, t, I]: [string, string, LucideIcon]) => <NavLink key={p} to={p} end title={t}><I size={19} strokeWidth={1.9} /><span>{t}</span></NavLink>
  return (
    <div className={`app ${small ? 'small' : ''} ${drawer ? 'drawer' : ''}`}>
      <a href="#main" className="skip">Skip to content</a>
      <aside className="side" aria-label="Sidebar">
        <div className="side-top"><Link to="/" className="brand"><img src="/logo.svg" width={34} height={34} alt="" /><span>ModelCouncil</span></Link></div>
        <Link to="/new" className="new" title="New study"><Plus size={19} /><span>New study</span></Link>
        <div className="scroll"><nav aria-label="Main">{TOP.map(item)}
          {list.length > 0 && <ul className="tree">{list.map((s) => { const here = s.id === id && open, wide = here && s.status === 'done' && shut !== s.id; return <li key={s.id} className={here ? 'here' : ''}><Link to={`/studies/${s.id}`} className="study" aria-current={here ? 'true' : undefined} aria-expanded={here ? !!wide : undefined} title={s.name} onClick={(e) => { if (here && !sub) { e.preventDefault(); setShut(shut === s.id ? '' : s.id) } }}><ChevronRight size={15} className={wide ? 'down' : ''} /><span>{s.name}</span>{s.status === 'running' ? <small>{s.progress}%</small> : s.status === 'failed' ? <CircleAlert size={15} /> : null}</Link>
            {wide && <ul aria-label="Study pages">{SECTIONS.map(([k, t, I]) => <li key={k}><NavLink to={`/studies/${s.id}${k ? `/${k}` : ''}`} end title={t}><I size={17} strokeWidth={1.9} /><span>{t}</span></NavLink></li>)}</ul>}</li> })}</ul>}
          {LOW.map(item)}</nav></div>
        <div ref={meRef} className="me"><button type="button" aria-expanded={me} aria-label="Account menu" onClick={() => setMe(!me)}><Avatar user={user!} size={34} /><span><strong>{user!.name}</strong><small>{user!.guest ? 'Guest, kept for 7 days' : user!.role || user!.email}</small></span></button>
          {me && <div className="menu up">{user!.guest && <Link to="/register" className="btn main">Keep my work</Link>}<Link to="/account"><UserRound size={17} />Account</Link><button type="button" onClick={leave}><LogOut size={17} />Sign out</button></div>}</div>
      </aside>
      <button type="button" className="shade" aria-label="Close the menu" tabIndex={-1} onClick={() => setDrawer(false)} />
      <div className="sheet">
        <header className="top"><button type="button" className="icon fold" aria-label={small ? 'Open the sidebar' : 'Fold the sidebar'} onClick={fold}><PanelLeft size={19} /></button><button type="button" className="icon burger" aria-label="Open the menu" onClick={() => setDrawer(true)}><Menu size={22} /></button><div className="where">{open && <Link to={`/studies/${id}`}>{open.name}</Link>}<h1>{title}</h1></div>
          <button type="button" className="search" onClick={() => setFind(true)}><Search size={17} /><span>Search</span><kbd>Ctrl K</kbd></button><button type="button" className="icon" aria-label={dark ? 'Use light colours' : 'Use dark colours'} onClick={() => setDark(!dark)}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
          <div ref={bellRef} className="bell"><button type="button" className="icon" aria-label={fresh ? `Notifications, ${fresh} new` : 'Notifications'} aria-expanded={bell} onClick={showBell}><Bell size={19} />{fresh > 0 && <b>{fresh > 9 ? '9+' : fresh}</b>}</button>
            {bell && <div className="menu notices"><h2>Notifications</h2>{notes.length ? notes.slice(0, 8).map((n) => <Link key={n.id} to={`/studies/${n.study_id}`} className={`${n.kind} ${n.seen ? '' : 'new'}`}>{n.kind === 'done' ? <CircleCheck size={19} /> : <CircleAlert size={19} />}<span><strong>{n.study}</strong>{n.text}<small>{ago(n.created)}</small></span></Link>) : <p>Finished studies appear here.</p>}</div>}</div></header>
        <main id="main" key={part + id}><Outlet /></main>
      </div>
      {find && <Find onClose={() => setFind(false)} />}
    </div>
  )
}
