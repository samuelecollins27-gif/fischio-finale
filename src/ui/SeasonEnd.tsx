import type { Game } from '../game/types'
import type { Nav } from '../App'
import { divName, seasonLabel, standings } from '../game/season'
import { LEAGUES, leagueOf, MAJORS } from '../game/leagues'
import { cupName, EURO } from '../game/cups'
import { Crest, Voto } from './bits'
import { avgRating } from './format'
import { PlayerLink, TeamLink } from './links'

export function SeasonEnd({ game, nav, onNext }: { game: Game; nav: Nav; onNext: () => void }) {
  const me = game.teams[game.myTeam]
  const l = leagueOf(me.league)
  const table = standings(game, me.league, me.tier)
  const pos = table.findIndex(r => r.team === me.id) + 1
  const n = l.relegated
  const verdict =
    pos === 1 ? `Campioni di ${divName(me)}!` :
    me.tier === 2 && pos <= n ? `Promossi in ${l.name}!` :
    me.tier === 1 && n > 0 && pos > table.length - n ? `Retrocessi in ${l.lower}` :
    `${pos}° posto in ${divName(me)}`
  const won = game.cups.filter(c => c.winner === me.id)
  const cups = game.cups.filter(c => c.winner !== undefined && ((EURO as readonly string[]).includes(c.id) || c.id.startsWith(`${me.league}-`)))
  const met = pos <= game.objective.target
  const squad = game.players.filter(p => p.teamId === me.id)
  const scorer = [...squad].sort((a, b) => b.goals - a.goals)[0]
  const best = [...squad].filter(p => p.rN >= 10).sort((a, b) => b.rSum / b.rN - a.rSum / a.rN)[0]

  return (
    <div className="season-end">
      <section className="se-hero">
        <Crest team={me} size={110} />
        <div>
          <p className="se-season">Stagione {seasonLabel(game.season)}</p>
          <h2>{verdict}</h2>
          <p>{table[pos - 1].pts} punti, {table[pos - 1].w} vittorie, {table[pos - 1].d} pareggi e {table[pos - 1].l} sconfitte.</p>
          {won.length > 0 && <p className="se-cups">In bacheca: {won.map(c => cupName(c.id)).join(', ')}.</p>}
          <p className={`se-obj ${met ? 'ok' : 'ko'}`}>Obiettivo "{game.objective.label}": {met ? 'raggiunto' : 'mancato'}.</p>
        </div>
      </section>
      <div className="se-grid">
        <section className="card">
          <h2>Classifica finale</h2>
          <ol className="mini-table">
            {table.map((r, i) => {
              const tm = game.teams[r.team]
              const tag = me.tier === 1 ? (i === 0 ? 'Campione' : n > 0 && i >= table.length - n ? 'Retrocede' : '') : (i < n ? 'Promossa' : '')
              return <li key={r.team} className={r.team === me.id ? 'mine' : ''}><span className="mt-n">{i + 1}</span><TeamLink team={tm} nav={nav} size={20} className="mt-name" />{tag && <small>{tag}</small>}<b>{r.pts}</b></li>
            })}
          </ol>
        </section>
        <section className="card">
          <h2>I tuoi migliori</h2>
          <dl className="facts col">
            {scorer && scorer.goals > 0 && <div><dt>Capocannoniere</dt><dd><PlayerLink p={scorer} nav={nav} />, {scorer.goals} gol</dd></div>}
            {best && <div><dt>Miglior media voto</dt><dd><PlayerLink p={best} nav={nav} /> <Voto value={Math.round(avgRating(best)! * 100) / 100} /></dd></div>}
          </dl>
          <h2 className="mt">Campioni d'Europa, campionato per campionato</h2>
          <ul className="champs">
            {(MAJORS.some(x => x.id === me.league) ? MAJORS : [...MAJORS, ...LEAGUES.filter(x => x.id === me.league)]).map(x => {
              const t = game.teams[standings(game, x.id)[0].team]
              return <li key={x.id}><TeamLink team={t} nav={nav} size={28}><span><small>{x.name}</small>{t.name}</span></TeamLink></li>
            })}
          </ul>
          <h2 className="mt">Coppe</h2>
          <ul className="champs">
            {cups.map(c => <li key={c.id}><TeamLink team={game.teams[c.winner!]} nav={nav} size={28}><span><small>{cupName(c.id)}</small>{game.teams[c.winner!].name}</span></TeamLink></li>)}
          </ul>
          <p className="hint">In estate i giocatori invecchiano: i giovani crescono, i trentenni calano, qualcuno si ritira e il vivaio riempie i buchi.</p>
          <button className="btn-primary big full" onClick={onNext}>Inizia la stagione {seasonLabel(game.season + 1)}</button>
        </section>
      </div>
    </div>
  )
}
