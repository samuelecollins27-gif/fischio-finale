import type { Game } from '../game/types'
import { standings } from '../game/season'
import { Crest } from './bits'

export function SeasonEnd({ game, onNext }: { game: Game; onNext: () => void }) {
  const me = game.teams[game.myTeam]
  const t1 = standings(game, 1), t2 = standings(game, 2)
  const mine = me.div === 1 ? t1 : t2
  const pos = mine.findIndex(r => r.team === me.id) + 1
  const verdict =
    me.div === 1 && pos === 1 ? 'Campioni!' :
    me.div === 2 && pos <= 2 ? 'Promossi in Prima Divisione' :
    me.div === 1 && pos > mine.length - 2 ? 'Retrocessi in Seconda Divisione' :
    `${pos}° posto`
  const best = game.players.filter(p => p.teamId === me.id).sort((a, b) => b.goals - a.goals)[0]

  return (
    <main className="page season-end">
      <h2 className="verdict">{verdict}</h2>
      <p className="lede">Stagione {game.season} finita con {mine[pos - 1].pts} punti.{best && best.goals > 0 && ` Il tuo capocannoniere è ${best.name} con ${best.goals} gol.`}</p>
      <div className="two-col">
        {([[1, t1], [2, t2]] as const).map(([d, t]) => (
          <section key={d}>
            <h3>{d === 1 ? 'Prima Divisione' : 'Seconda Divisione'}</h3>
            <ol className="mini-table">
              {t.map((r, i) => {
                const tm = game.teams[r.team]
                const tag = d === 1 ? (i === 0 ? 'Campione' : i >= t.length - 2 ? 'Retrocede' : '') : (i < 2 ? 'Promossa' : '')
                return <li key={r.team} className={r.team === me.id ? 'mine' : ''}><Crest team={tm} /> {tm.name} <b>{r.pts}</b>{tag && <small>{tag}</small>}</li>
              })}
            </ol>
          </section>
        ))}
      </div>
      <p className="hint">Alla prossima stagione i giocatori invecchiano: i giovani crescono, i trentenni calano, qualcuno si ritira e il vivaio riempie i buchi.</p>
      <button className="btn-play" onClick={onNext}>Inizia la stagione {game.season + 1}</button>
    </main>
  )
}
