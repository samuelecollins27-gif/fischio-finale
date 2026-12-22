import { useState } from 'react'
import type { Fixture, Game } from '../game/types'
import type { Nav } from '../App'
import { TeamLink } from './links'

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
          {mine.map((f, i) => {
            const home = f.home === me.id
            const opp = game.teams[home ? f.away : f.home]
            const played = f.hg !== undefined
            const [gf, ga] = home ? [f.hg!, f.ag!] : [f.ag!, f.hg!]
            const res = !played ? '' : gf > ga ? 'V' : gf < ga ? 'P' : 'N'
            const isLast = played && game.lastReport && game.lastReport.home === f.home && game.lastReport.away === f.away && game.lastReport.season === game.season
            return (
              <li key={f.round} className={`${f === next ? 'next' : ''} ${played ? 'played' : ''}`}>
                <span className="fx-md">{i + 1}</span>
                <span className={`fx-ha ${home ? 'h' : 'a'}`}>{home ? 'C' : 'T'}</span>
                <TeamLink team={opp} nav={nav} size={26} className="fx-opp" />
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
                <TeamLink team={game.teams[f.home]} nav={nav} size={22} after className="md-t r" />
                <span className="md-s">{f.hg !== undefined ? `${f.hg} – ${f.ag}` : '–'}</span>
                <TeamLink team={game.teams[f.away]} nav={nav} size={22} className="md-t" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
