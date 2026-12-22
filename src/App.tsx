import { useCallback, useEffect, useRef, useState } from 'react'
import type { Game } from './game/types'
import { importLegacy, loadCareer, saveCareer } from './save'
import { money } from './game/market'
import { cloneGame } from './game/clone'
import { matchLabel } from './game/cups'
import { slotLabel } from './game/calendar'
import { divName, endSeason, finishRound, myFixture, seasonLabel, seasonOver, startRound } from './game/season'
import { nextFriendly, skipFriendlies } from './game/friendlies'
import { markNewsRead, unreadNews } from './game/news'
import { Menu } from './ui/Menu'
import { Dashboard } from './ui/Dashboard'
import { Squad } from './ui/Squad'
import { Tactics } from './ui/Tactics'
import { Calendar } from './ui/Calendar'
import { Tables } from './ui/Tables'
import { Cups } from './ui/Cups'
import { Market } from './ui/Market'
import { Finance } from './ui/Finance'
import { Inbox } from './ui/Inbox'
import { Career } from './ui/Career'
import { Match } from './ui/Match'
import { Report } from './ui/Report'
import { SeasonEnd } from './ui/SeasonEnd'
import { PlayerPanel } from './ui/PlayerPanel'
import { Crest } from './ui/bits'
import { Icon, type IconName } from './ui/icons'

export type Page = 'home' | 'squad' | 'tactics' | 'calendar' | 'tables' | 'cups' | 'market' | 'finance' | 'inbox' | 'career'
const NAV: [Page, string, IconName][] = [
  ['home', 'Panoramica', 'home'], ['squad', 'Rosa', 'squad'], ['tactics', 'Tattica', 'tactics'], ['calendar', 'Calendario', 'calendar'],
  ['tables', 'Classifiche', 'table'], ['cups', 'Coppe', 'cup'], ['market', 'Mercato', 'market'], ['finance', 'Finanze', 'money'], ['inbox', 'Notizie', 'inbox'],
]

/** Apply a change to a copy of the game, save it, and return what the change returned. */
export type Update = <T>(fn: (g: Game) => T) => T

/** What the pages need to move around the app. */
export interface Nav {
  go: (p: Page) => void
  player: (id: number) => void
  play: () => void
  report: () => void
}

export default function App() {
  const [game, setGame] = useState<Game | null>(null)
  const [ready, setReady] = useState(false)
  const [page, setPage] = useState<Page>('home')
  const [mode, setMode] = useState<'match' | 'report' | null>(null)
  const [panel, setPanel] = useState<number | null>(null)
  const current = useRef(game)

  useEffect(() => { void importLegacy().then(() => setReady(true)) }, [])

  const open = useCallback((g: Game | null) => {
    current.current = g
    setGame(g)
    setPage('home')
    setMode(null)
    setPanel(null)
    if (g) saveCareer(g)
  }, [])

  const update: Update = useCallback(<T,>(fn: (g: Game) => T): T => {
    const next = cloneGame(current.current!)
    const result = fn(next)
    current.current = next
    saveCareer(next)
    setGame(next)
    return result
  }, [])

  // news on screen is read, also what comes in while the inbox is open
  const reading = page === 'inbox' && !mode && !!game && unreadNews(game) > 0
  useEffect(() => { if (reading) update(markNewsRead) }, [reading, update])

  const go = (p: Page) => { setPage(p); setMode(null); window.scrollTo(0, 0) }

  if (!ready) return null
  if (!game) return <Menu onOpen={id => void loadCareer(id).then(open)} onCreate={open} />

  const me = game.teams[game.myTeam]
  const over = seasonOver(game)
  // with the season over, only the final tables and cups can still be browsed
  const ended = over && page !== 'cups' && page !== 'tables' && page !== 'career'
  const fixture = myFixture(game)
  const myRound = game.fixtures.filter(f => !f.comp && f.round < game.round && (f.home === game.myTeam || f.away === game.myTeam)).length + 1
  const unread = unreadNews(game) + game.offers.length
  const friendly = nextFriendly(game)

  const proceed = () => {
    if (over) return
    if (friendly || fixture) { setMode('match'); setPanel(null); window.scrollTo(0, 0); return }
    // nothing to play: on to the club's next match, stopping if somebody makes an offer
    update(g => {
      const offers = g.offers.length
      do finishRound(g, startRound(g), Math.random)
      while (!seasonOver(g) && !myFixture(g) && g.offers.length <= offers)
    })
  }
  const nav: Nav = { go, player: setPanel, play: proceed, report: () => { if (game.lastReport) { setMode('report'); window.scrollTo(0, 0) } } }

  const cta = over ? null : friendly
    ? <>Gioca l'amichevole</>
    : fixture
    ? fixture.comp ? <>Gioca in coppa</> : <>Gioca la {myRound}ª giornata</>
    : <>Vai alla prossima partita</>

  const title = mode === 'match' ? 'Partita' : mode === 'report' ? 'Dopo la partita' : ended ? 'Fine stagione' : NAV.find(n => n[0] === page)?.[1] ?? 'Carriera'

  return (
    <div className="app">
      <aside className="side">
        <div className="side-club">
          <Crest team={me} size={52} />
          <div>
            <b>{me.name}</b>
            <span>{game.manager}</span>
          </div>
        </div>
        <nav className="side-nav" aria-label="Sezioni">
          {NAV.map(([id, label, icon]) => (
            <button key={id} className={page === id && !mode ? 'on' : ''} aria-current={page === id && !mode ? 'page' : undefined}
              onClick={() => go(id)}>
              <Icon name={icon} /><span>{label}</span>
              {id === 'inbox' && unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-money"><span>Budget</span><b className={me.budget < 0 ? 'neg' : ''}>{money(me.budget)}</b></div>
          <button className={`side-link ${page === 'career' && !mode ? 'on' : ''}`} onClick={() => go('career')}><Icon name="menu" size={18} /> Carriera e salvataggi</button>
        </div>
      </aside>

      <div className="main">
        <header className="bar">
          <div className="bar-title">
            <Crest team={me} size={30} />
            <div>
              <h1>{title}</h1>
              <p>{divName(me)}, stagione {seasonLabel(game.season)}{!over && (friendly ? ', precampionato' : `, ${slotLabel(game.round, game.season)}`)}{!over && !friendly && fixture?.comp ? `, ${matchLabel(fixture)}` : ''}</p>
            </div>
          </div>
          {!mode && cta && (
            <button className="btn-primary continue" onClick={proceed}>
              {cta} <Icon name="arrow" />
            </button>
          )}
        </header>

        <main className="page" id="main">
          {mode === 'match' ? (
            <Match game={game} nav={nav} onDone={fn => { update(fn); setMode('report'); window.scrollTo(0, 0) }} />
          ) : mode === 'report' && game.lastReport ? (
            <Report game={game} report={game.lastReport} nav={nav} onClose={() => go('home')} />
          ) : ended ? (
            <SeasonEnd game={game} onNext={() => update(g => endSeason(g, Math.random))} />
          ) : (
            <>
              {page === 'home' && <Dashboard game={game} nav={nav} onSkip={() => update(skipFriendlies)} />}
              {page === 'squad' && <Squad game={game} nav={nav} />}
              {page === 'tactics' && <Tactics game={game} update={update} nav={nav} />}
              {page === 'calendar' && <Calendar game={game} nav={nav} />}
              {page === 'tables' && <Tables game={game} nav={nav} />}
              {page === 'cups' && <Cups game={game} />}
              {page === 'market' && <Market game={game} update={update} nav={nav} />}
              {page === 'finance' && <Finance game={game} />}
              {page === 'inbox' && <Inbox game={game} update={update} nav={nav} />}
              {page === 'career' && <Career game={game} onMenu={() => open(null)} />}
            </>
          )}
        </main>
      </div>

      <nav className="tabbar" aria-label="Sezioni">
        {NAV.map(([id, label, icon]) => (
          <button key={id} className={page === id && !mode ? 'on' : ''} onClick={() => go(id)}>
            <Icon name={icon} size={22} /><span>{label}</span>
            {id === 'inbox' && unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
          </button>
        ))}
        <button className={page === 'career' && !mode ? 'on' : ''} onClick={() => go('career')}><Icon name="menu" size={22} /><span>Carriera</span></button>
      </nav>

      {panel !== null && <PlayerPanel game={game} id={panel} update={update} onClose={() => setPanel(null)} />}
    </div>
  )
}
