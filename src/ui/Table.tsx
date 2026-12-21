import { useState } from 'react'
import type { Game } from '../game/types'
import { standings } from '../game/season'
import { Crest } from './bits'

export function Table({ game }: { game: Game }) {
  const me = game.teams[game.myTeam]
  const [div, setDiv] = useState<1 | 2>(me.div)
  const rows = standings(game, div)
  const scorers = game.players
    .filter(p => p.goals > 0 && game.teams[p.teamId].div === div)
    .sort((a, b) => b.goals - a.goals || a.apps - b.apps)
    .slice(0, 10)

  return (
    <div className="table-page">
      <div className="seg" role="tablist">
        {([1, 2] as const).map(d => (
          <button key={d} role="tab" aria-selected={div === d} className={div === d ? 'on' : ''} onClick={() => setDiv(d)}>
            {d === 1 ? 'Prima Divisione' : 'Seconda Divisione'}
          </button>
        ))}
      </div>
      <div className="two-col">
        <table className="grid standings">
          <thead>
            <tr><th>#</th><th className="l">Squadra</th><th>G</th><th>V</th><th>N</th><th>P</th><th className="hide-s">GF</th><th className="hide-s">GS</th><th>DR</th><th>Pt</th><th className="hide-s l">Forma</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const t = game.teams[r.team]
              const zone = div === 1 ? (i === 0 ? 'z-champ' : i >= rows.length - 2 ? 'z-down' : '') : (i < 2 ? 'z-up' : '')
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
            {div === 1 ? <><span className="z z-champ" /> Campione <span className="z z-down" /> Retrocede</> : <><span className="z z-up" /> Promossa</>}
          </p>
        </aside>
      </div>
    </div>
  )
}
