import { useState } from 'react'
import type { Fixture, Friendly, Game } from '../game/types'
import type { Nav } from '../App'
import { matchLabel, stageName, cupName } from '../game/cups'
import { slotLabel } from '../game/calendar'
import { nextFriendly } from '../game/friendlies'
import { Crest } from './bits'
import { extraNote } from './Cups'

export function Calendar({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const mine = game.fixtures.filter(f => f.home === me.id || f.away === me.id).sort((a, b) => a.round - b.round)
  const friendlies = game.friendlies ?? []
  const pre = nextFriendly(game)
  const next = pre ?? mine.find(f => f.hg === undefined)
  const div = game.fixtures.filter(f => f.league === me.league && f.tier === me.tier)
  const slots = [...new Set(div.map(f => f.round))].sort((a, b) => a - b)
  const [view, setView] = useState<'mine' | 'all'>('mine')
  const [md, setMd] = useState(() => Math.max(0, slots.findLastIndex(r => div.some(f => f.round === r && f.hg !== undefined))))

  const row = (f: Fixture | Friendly, n: number, friendly = false) => {
    const x = friendly ? undefined : f as Fixture
    const home = f.home === me.id
    const opp = game.teams[home ? f.away : f.home]
    const played = f.hg !== undefined
    const [gf, ga] = home ? [f.hg!, f.ag!] : [f.ag!, f.hg!]
    const res = !played ? '' : gf > ga || (x?.pens && (home ? x.pens[0] > x.pens[1] : x.pens[1] > x.pens[0])) ? 'V' : gf < ga || x?.pens ? 'P' : 'N'
    const r = game.lastReport
    const isLast = played && r && !!r.friendly === friendly && r.home === f.home && r.away === f.away && r.season === game.season && (friendly || r.round === x!.round)
    return (
      <li key={n} className={`${x?.comp ? 'cup' : ''} ${f === next ? 'next' : ''} ${played ? 'played' : ''}`}>
        <span className="fx-md">{x ? slotLabel(x.round, game.season) : n}</span>
        <span className={`fx-ha ${home ? 'h' : 'a'}`}>{x?.neutral ? 'N' : home ? 'C' : 'T'}</span>
        <span className="fx-opp"><Crest team={opp} size={26} /> <span>{opp.name}{x?.comp && <small title={matchLabel(x)}>{cupName(x.comp)}, {x.stage === 'LP' ? 'fase campionato' : stageName(x.stage!).toLowerCase()}{extraNote(x) && `, ${extraNote(x)}`}</small>}</span></span>
        <span className="fx-score">{played ? `${f.hg} – ${f.ag}` : f === next ? 'prossima' : ''}</span>
        {res ? <span className={`res res-${res}`}>{res}</span> : <span />}
        {isLast ? <button className="link small" onClick={nav.report}>Pagelle</button> : <span />}
      </li>
    )
  }

  return (
    <div className="calendar">
      <div className="seg" role="tablist" aria-label="Vista">
        <button role="tab" aria-selected={view === 'mine'} className={view === 'mine' ? 'on' : ''} onClick={() => setView('mine')}>Le mie partite</button>
        <button role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>Tutte le giornate</button>
      </div>

      {view === 'mine' ? (
        <>
        {friendlies.length > 0 && <>
          <h2 className="fx-head">Amichevoli precampionato</h2>
          <ol className="fixtures">{friendlies.map((f, i) => row(f, i + 1, true))}</ol>
          <h2 className="fx-head">Partite ufficiali</h2>
        </>}
        <ol className="fixtures">
          {mine.map(f => row(f, f.round))}
        </ol>
        </>
      ) : (
        <section className="matchday">
          <div className="md-nav">
            <button className="icon-btn" disabled={md <= 0} onClick={() => setMd(md - 1)} aria-label="Giornata precedente">‹</button>
            <b>{md + 1}ª giornata</b>
            <button className="icon-btn" disabled={md >= slots.length - 1} onClick={() => setMd(md + 1)} aria-label="Giornata successiva">›</button>
          </div>
          <ul className="md-list">
            {div.filter(f => f.round === slots[md]).map((f: Fixture) => (
              <li key={`${f.home}-${f.away}`} className={f.home === me.id || f.away === me.id ? 'mine' : ''}>
                <span className="md-t r">{game.teams[f.home].name} <Crest team={game.teams[f.home]} size={22} /></span>
                <span className="md-s">{f.hg !== undefined ? `${f.hg} – ${f.ag}` : '–'}</span>
                <span className="md-t"><Crest team={game.teams[f.away]} size={22} /> {game.teams[f.away].name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
