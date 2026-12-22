import type { Fixture, Game, Player, Pos } from '../game/types'
import type { Nav } from '../App'
import { money, squadOf } from '../game/market'
import { currentLineup } from '../game/players'
import { divName, standings, strength } from '../game/season'
import { leagueOf } from '../game/leagues'
import { cupName, matchLabel } from '../game/cups'
import { slotLabel } from '../game/calendar'
import { extraNote } from './Cups'
import { Crest, Face, Ovr, PosTag, Results, Status, Voto } from './bits'
import { avgRating } from './format'
import { TeamLink } from './links'
import { Pitch } from './Pitch'

const LINES: [Pos, string][] = [['P', 'Portieri'], ['D', 'Difensori'], ['C', 'Centrocampisti'], ['A', 'Attaccanti']]

/** A club's page: where it stands, who plays, whom it meets. */
export function TeamPanel({ game, id, nav }: { game: Game; id: number; nav: Nav }) {
  const t = game.teams[id]
  const mine = id === game.myTeam
  const squad = squadOf(game, id).sort((a, b) => b.skill - a.skill)
  const byId = new Map(squad.map(p => [p.id, p]))
  const xi = currentLineup(t, squad)
  const table = standings(game, t.league, t.tier)
  const pos = table.findIndex(r => r.team === id)
  const row = table[pos]
  const league = leagueOf(t.league)
  // two countries can call their league the same
  const div = league.lower === null ? `${divName(t)} (${league.country})` : divName(t)
  const all = game.fixtures.filter(f => f.home === id || f.away === id).sort((a, b) => a.round - b.round)
  const played = all.filter(f => f.hg !== undefined)
  const next = all.filter(f => f.hg === undefined)
  const against = mine ? [] : all.filter(f => f.home === game.myTeam || f.away === game.myTeam)
  const scorer = [...squad].sort((a, b) => b.goals - a.goals || b.assists - a.assists)[0]
  const best = squad.filter(p => p.rN >= Math.max(2, row.p / 2)).sort((a, b) => b.rSum / b.rN - a.rSum / a.rN)[0]

  const match = (f: Fixture) => {
    const home = f.home === id
    const [gf, ga] = home ? [f.hg, f.ag] : [f.ag, f.hg]
    const won = f.pens && (f.pens[0] > f.pens[1]) === home
    const res = gf === undefined || ga === undefined ? null : gf > ga || won ? 'V' : gf < ga || f.pens ? 'P' : 'N'
    return (
      <li key={f.round}>
        <span className={`fx-ha ${home ? 'h' : 'a'}`} title={f.neutral ? 'Campo neutro' : home ? 'In casa' : 'In trasferta'}>{f.neutral ? 'N' : home ? 'C' : 'T'}</span>
        <TeamLink team={game.teams[home ? f.away : f.home]} nav={nav} size={22} className="fx-opp"><span>{game.teams[home ? f.away : f.home].name}{f.comp && <small title={matchLabel(f)}>{cupName(f.comp)}{extraNote(f) && `, ${extraNote(f)}`}</small>}</span></TeamLink>
        {res ? <><b>{f.hg} – {f.ag}</b><Results list={[res]} /></> : <small>{slotLabel(f.round, game.season)}</small>}
      </li>
    )
  }
  const star = (label: string, p: Player, value: React.ReactNode) => <button onClick={() => nav.player(p.id)}><span>{label}</span><b>{p.name}</b>{value}</button>

  return (
    <>
      <header className="pp-head" style={{ '--c1': t.colors[0] } as React.CSSProperties}>
        <Crest team={t} size={84} />
        <div>
          <h2>{t.name}</h2>
          <p>{row.p > 0 ? `${pos + 1}° in ${div}, ${row.pts} punti` : div}</p>
          {row.form.length > 0 && <p className="tp-form"><Results list={row.form.slice(-5)} /></p>}
        </div>
      </header>

      <dl className="facts">
        <div><dt>Forza</dt><dd>{strength(game, id)}</dd></div>
        <div><dt>Valore rosa</dt><dd>{money(squad.reduce((s, p) => s + p.value, 0))}</dd></div>
        <div><dt>Età media</dt><dd>{(squad.reduce((s, p) => s + p.age, 0) / Math.max(1, squad.length)).toLocaleString('it-IT', { maximumFractionDigits: 1 })}</dd></div>
        <div><dt>Vinte, pari, perse</dt><dd>{row.w} / {row.d} / {row.l}</dd></div>
        <div><dt>Gol fatti e subiti</dt><dd>{row.gf} / {row.ga}</dd></div>
        <div><dt>Pubblico medio</dt><dd>{t.fans.toLocaleString('it-IT')}</dd></div>
      </dl>
      {mine && <button className="btn-quiet full" onClick={() => nav.go('squad')}>Vai alla tua rosa</button>}

      {(!!scorer?.goals || best) && (
        <div className="leaders">
          {scorer.goals > 0 && star('Capocannoniere', scorer, <em>{scorer.goals} gol</em>)}
          {best && star('Media voto', best, <Voto value={Math.round(avgRating(best)! * 10) / 10} />)}
        </div>
      )}

      {against.length > 0 && <section className="pp-sec"><h3>Contro di te</h3><ul className="tp-matches">{against.map(match)}</ul></section>}
      {played.length > 0 && <section className="pp-sec"><h3>Ultime partite</h3><ul className="tp-matches">{played.slice(-5).reverse().map(match)}</ul></section>}
      {next.length > 0 && <section className="pp-sec"><h3>Prossime partite</h3><ul className="tp-matches">{next.slice(0, 3).map(match)}</ul></section>}

      <section className="pp-sec tp-pitch">
        <h3>{mine ? 'La tua formazione' : 'Probabile formazione'}, {t.formation}</h3>
        <Pitch compact formation={t.formation} colors={t.colors} sel={null} onTap={p => nav.player(p.id)}
          tokens={xi.map((pid, i) => ({ p: byId.get(pid)!, slot: i, cond: byId.get(pid)!.fitness }))} />
      </section>

      <section className="pp-sec">
        <h3>Rosa, {squad.length} giocatori</h3>
        {LINES.map(([k, label]) => (
          <div key={k} className="tp-line">
            <h4>{label}</h4>
            <ul className="plist">
              {squad.filter(p => p.pos === k).map(p => (
                <li key={p.id}><button onClick={() => nav.player(p.id)}>
                  <PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span>{p.name}</span>
                  {xi.includes(p.id) && <i className="xi-dot" title="Titolare" />}<Status p={p} /><small>{p.age} anni</small><Ovr value={p.skill} />
                </button></li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  )
}
