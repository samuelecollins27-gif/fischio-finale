import { useCallback, useRef, useState } from 'react'
import type { Game } from './game/types'
import { load, save } from './save'
import { money } from './game/market'
import { divName, endSeason, finishRound, myFixture, seasonLabel, seasonOver, startRound } from './game/season'
import { Start } from './ui/Start'
import { Squad } from './ui/Squad'
import { Table } from './ui/Table'
import { Calendar } from './ui/Calendar'
import { Market } from './ui/Market'
import { Club } from './ui/Club'
import { Live } from './ui/Live'
import { SeasonEnd } from './ui/SeasonEnd'
import { Crest } from './ui/bits'

type Tab = 'rosa' | 'classifica' | 'calendario' | 'mercato' | 'club'
const TABS: [Tab, string][] = [['rosa', 'Rosa'], ['classifica', 'Classifica'], ['calendario', 'Calendario'], ['mercato', 'Mercato'], ['club', 'Club']]

/** Apply a change to a copy of the game, save it, and return what the change returned. */
export type Update = <T>(fn: (g: Game) => T) => T

export default function App() {
  const [game, setGame] = useState<Game | null>(() => load())
  const [tab, setTab] = useState<Tab>('rosa')
  const [playing, setPlaying] = useState(false)

  const current = useRef(game)

  const update: Update = useCallback(<T,>(fn: (g: Game) => T): T => {
    const next = structuredClone(current.current!)
    const result = fn(next)
    current.current = next
    save(next)
    setGame(next)
    return result
  }, [])

  const start = (g: Game) => { save(g); current.current = g; setGame(g); setTab('rosa') }
  const reset = () => { save(null); current.current = null; setGame(null) }

  if (!game || game.myTeam < 0) return <Start onStart={start} />

  const me = game.teams[game.myTeam]
  const over = seasonOver(game)
  const resting = !over && !myFixture(game)
  // matchday number within my own division (it rests on some of the season's slots)
  const myRound = game.fixtures.filter(f => f.round < game.round && (f.home === game.myTeam || f.away === game.myTeam)).length + 1

  return (
    <div className="shell">
      <header className="topbar">
        <div className="club">
          <Crest team={me} size={34} />
          <div>
            <div className="club-name">{me.name}</div>
            <div className="club-sub">{divName(me)}, stagione {seasonLabel(game.season)}</div>
          </div>
        </div>
        <div className="budget" title="Budget del club">
          <span className="budget-label">Budget</span>
          <span className={me.budget < 0 ? 'neg' : ''}>{money(me.budget)}</span>
        </div>
        {!playing && !over && (resting ? (
          <button className="btn-play" onClick={() => update(g => finishRound(g, startRound(g), Math.random))}>
            Turno di riposo: simula la giornata
          </button>
        ) : (
          <button className="btn-play" onClick={() => setPlaying(true)}>
            Gioca la {myRound}ª giornata
          </button>
        ))}
      </header>

      {playing ? (
        <Live game={game} onDone={(fn) => { update(fn); setPlaying(false) }} />
      ) : over ? (
        <SeasonEnd game={game} onNext={() => update(g => endSeason(g, Math.random))} />
      ) : (
        <>
          <nav className="tabs" aria-label="Sezioni">
            {TABS.map(([id, label]) => (
              <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                {label}
                {id === 'mercato' && game.offers.length > 0 && <span className="dot" aria-label={`${game.offers.length} offerte`}>{game.offers.length}</span>}
              </button>
            ))}
          </nav>
          <main className="page">
            {tab === 'rosa' && <Squad game={game} update={update} />}
            {tab === 'classifica' && <Table game={game} />}
            {tab === 'calendario' && <Calendar game={game} />}
            {tab === 'mercato' && <Market game={game} update={update} />}
            {tab === 'club' && <Club game={game} onLoad={start} onReset={reset} />}
          </main>
        </>
      )}
    </div>
  )
}
