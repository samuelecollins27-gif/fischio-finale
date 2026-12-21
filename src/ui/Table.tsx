import { useState } from 'react'
import type { Game } from '../game/types'
import { standings } from '../game/season'
import { LEAGUES, leagueOf, type LeagueId } from '../game/leagues'
import { Crest } from './bits'

export function Table({ game }: { game: Game }) {
  const me = game.teams[game.myTeam]
  const [league, setLeague] = useState<LeagueId>(me.league)
  const [tier, setTier] = useState<1 | 2>(me.tier)
  const l = leagueOf(league)
  const rows = standings(game, league, tier)
  const ids = new Set(rows.map(r => r.team))
  const scorers = game.players
    .filter(p => p.goals > 0 && ids.has(p.teamId))
    .sort((a, b) => b.goals - a.goals || a.apps - b.apps)
    .slice(0, 12)
  const n = l.relegated

  return (
    <div className="table-page">
      <div className="seg wrap" role="tablist" aria-label="Campionato">
        {LEAGUES.map(x => (
          <button key={x.id} role="tab" aria-selected={league === x.id} className={league === x.id ? 'on' : ''} onClick={() => setLeague(x.id)}>{x.country}</button>
        ))}
      </div>
      <div className="seg small tier" role="radiogroup" aria-label="Divisione">
        <button role="radio" aria-checked={tier === 1} className={tier === 1 ? 'on' : ''} onClick={() => setTier(1)}>{l.name}</button>
        <button role="radio" aria-checked={tier === 2} className={tier === 2 ? 'on' : ''} onClick={() => setTier(2)}>{l.lower}</button>
      </div>
      <div className="two-col">
        <table className="grid standings">
          <thead>
            <tr><th>#</th><th className="l">Squadra</th><th>G</th><th>V</th><th>N</th><th>P</th><th className="hide-s">GF</th><th className="hide-s">GS</th><th>DR</th><th>Pt</th><th className="hide-s l">Forma</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const t = game.teams[r.team]
              const zone = tier === 1 ? (i === 0 ? 'z-champ' : i < 4 ? 'z-eu' : i >= rows.length - n ? 'z-down' : '') : (i < n ? 'z-up' : '')
              return (
                <tr key={r.team} className={`${zone} ${r.team === me.id ? 'mine' : ''}`}>
                  <td className="pos-n">{i + 1}</td>
                  <td className="l name"><Crest team={t} /> {t.name}</td>
                  <td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td>
                  <td className="hide-s">{r.gf}</td><td className="hide-s">{r.ga}</td>
                  <td>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
                  <td className="pts">{r.pts}</td>
                  <td className="hide-s l form">{r.form.slice(-5).map((f, k) => <span key={k} className={`f-${f}`}>{f}</span>)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <aside>
          <h3>Marcatori</h3>
          {scorers.length === 0 ? <p className="hint">Nessun gol ancora: si parte alla prima giornata.</p> : (
            <ol className="scorers">
              {scorers.map(p => (
                <li key={p.id}><span>{p.name} <small>{game.teams[p.teamId].short}</small></span><b>{p.goals}</b></li>
              ))}
            </ol>
          )}
          <p className="legend">
            {tier === 1
              ? <><span className="z z-champ" /> Campione <span className="z z-eu" /> Zona Champions <span className="z z-down" /> Retrocede</>
              : <><span className="z z-up" /> Promossa in {l.name}</>}
          </p>
        </aside>
      </div>
    </div>
  )
}
