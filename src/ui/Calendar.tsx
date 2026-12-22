import { useState } from 'react'
import type { Fixture, Game } from '../game/types'
import type { Nav } from '../App'
import { matchLabel, stageName, cupName } from '../game/cups'
import { slotLabel } from '../game/calendar'
import { Crest } from './bits'
import { extraNote } from './Cups'

export function Calendar({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const mine = game.fixtures.filter(f => f.home === me.id || f.away === me.id).sort((a, b) => a.round - b.round)
  const next = mine.find(f => f.hg === undefined)
  const div = game.fixtures.filter(f => f.league === me.league && f.tier === me.tier)
  const slots = [...new Set(div.map(f => f.round))].sort((a, b) => a - b)
  const [view, setView] = useState<'mine' | 'all'>('mine')
  const [md, setMd] = useState(() => Math.max(0, slots.findLastIndex(r => div.some(f => f.round === r && f.hg !== undefined))))

  return (
    <div className="calendar">
      <div className="seg" role="tablist" aria-label="Vista">
        <button role="tab" aria-selected={view === 'mine'} className={view === 'mine' ? 'on' : ''} onClick={() => setView('mine')}>Le mie partite</button>
        <button role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>Tutte le giornate</button>
      </div>

      {view === 'mine' ? (
        <ol className="fixtures">
          {mine.map(f => {
            const home = f.home === me.id
            const opp = game.teams[home ? f.away : f.home]
            const played = f.hg !== undefined
            const [gf, ga] = home ? [f.hg!, f.ag!] : [f.ag!, f.hg!]
            const res = !played ? '' : gf > ga || (f.pens && (home ? f.pens[0] > f.pens[1] : f.pens[1] > f.pens[0])) ? 'V' : gf < ga || f.pens ? 'P' : 'N'
            const isLast = played && game.lastReport && game.lastReport.home === f.home && game.lastReport.away === f.away && game.lastReport.season === game.season
            return (
              <li key={f.round} className={`${f.comp ? 'cup' : ''} ${f === next ? 'next' : ''} ${played ? 'played' : ''}`}>
                <span className="fx-md">{slotLabel(f.round, game.season)}</span>
                <span className={`fx-ha ${home ? 'h' : 'a'}`}>{f.neutral ? 'N' : home ? 'C' : 'T'}</span>
                <span className="fx-opp"><Crest team={opp} size={26} /> <span>{opp.name}{f.comp && <small title={matchLabel(f)}>{cupName(f.comp)}, {f.stage === 'LP' ? 'fase campionato' : stageName(f.stage!).toLowerCase()}{extraNote(f) && `, ${extraNote(f)}`}</small>}</span></span>
                <span className="fx-score">{played ? `${f.hg} – ${f.ag}` : f === next ? 'prossima' : ''}</span>
                {res ? <span className={`res res-${res}`}>{res}</span> : <span />}
                {isLast ? <button className="link small" onClick={nav.report}>Pagelle</button> : <span />}
              </li>
            )
          })}
        </ol>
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
