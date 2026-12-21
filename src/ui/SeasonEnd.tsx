import type { Game } from '../game/types'
import { divName, seasonLabel, standings } from '../game/season'
import { LEAGUES, leagueOf } from '../game/leagues'
import { Crest } from './bits'

export function SeasonEnd({ game, onNext }: { game: Game; onNext: () => void }) {
  const me = game.teams[game.myTeam]
  const l = leagueOf(me.league)
  const table = standings(game, me.league, me.tier)
  const pos = table.findIndex(r => r.team === me.id) + 1
  const n = l.relegated
  const verdict =
    pos === 1 ? `Campioni di ${divName(me)}!` :
    me.tier === 2 && pos <= n ? `Promossi in ${l.name}` :
    me.tier === 1 && pos > table.length - n ? `Retrocessi in ${l.lower}` :
    `${pos}° posto`
  const best = game.players.filter(p => p.teamId === me.id).sort((a, b) => b.goals - a.goals)[0]

  return (
    <main className="page season-end">
      <h2 className="verdict">{verdict}</h2>
      <p className="lede">Stagione {seasonLabel(game.season)} finita con {table[pos - 1].pts} punti in {divName(me)}.{best && best.goals > 0 && ` Il tuo capocannoniere è ${best.name} con ${best.goals} gol.`}</p>
      <div className="two-col">
        <section>
          <h3>{divName(me)}</h3>
          <ol className="mini-table">
            {table.map((r, i) => {
              const tm = game.teams[r.team]
              const tag = me.tier === 1 ? (i === 0 ? 'Campione' : i >= table.length - n ? 'Retrocede' : '') : (i < n ? 'Promossa' : '')
              return <li key={r.team} className={r.team === me.id ? 'mine' : ''}><Crest team={tm} /> {tm.name} <b>{r.pts}</b>{tag && <small>{tag}</small>}</li>
            })}
          </ol>
        </section>
        <section>
          <h3>I campioni degli altri campionati</h3>
          <ul className="champs">
            {LEAGUES.map(x => {
              const t = game.teams[standings(game, x.id)[0].team]
              return <li key={x.id}><small>{x.name}</small> <Crest team={t} /> {t.name}</li>
            })}
          </ul>
        </section>
      </div>
      <p className="hint">Alla prossima stagione i giocatori invecchiano: i giovani crescono, i trentenni calano, qualcuno si ritira e il vivaio riempie i buchi.</p>
      <button className="btn-play" onClick={onNext}>Inizia la stagione {seasonLabel(game.season + 1)}</button>
    </main>
  )
}
