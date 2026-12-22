import { useState } from 'react'
import type { Game, Player } from '../game/types'
import type { Nav } from '../App'
import { standings } from '../game/season'
import { isMajor, LEAGUES, leagueOf, MAJORS, type LeagueId } from '../game/leagues'
import { placesOf } from '../game/cups'
import { Crest, Face, Results, Voto } from './bits'
import { avgRating } from './format'
import { TeamLink } from './links'

type Stat = 'goals' | 'assists' | 'avg'

export function Tables({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const [league, setLeague] = useState<LeagueId>(me.league)
  const [tier, setTier] = useState<1 | 2>(me.tier)
  const [stat, setStat] = useState<Stat>('goals')
  const l = leagueOf(league)
  const rows = standings(game, league, tier)
  const ids = new Set(rows.map(r => r.team))
  const maxP = Math.max(1, ...rows.map(r => r.p))
  const pool = game.players.filter(p => ids.has(p.teamId))
  const leaders: [Player, React.ReactNode][] = (stat === 'goals'
    ? pool.filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || a.apps - b.apps).map(p => [p, p.goals] as [Player, React.ReactNode])
    : stat === 'assists'
      ? pool.filter(p => p.assists > 0).sort((a, b) => b.assists - a.assists || a.apps - b.apps).map(p => [p, p.assists] as [Player, React.ReactNode])
      : pool.filter(p => p.rN >= Math.max(1, Math.floor(maxP * 0.5))).sort((a, b) => b.rSum / b.rN - a.rSum / a.rN).map(p => [p, <Voto key="v" value={Math.round(avgRating(p)! * 100) / 100} />] as [Player, React.ReactNode])
  ).slice(0, 15)
  const n = l.relegated
  const pl = placesOf(game, league)
  const cl = pl.ucl + pl.uclq, el = cl + pl.uel + pl.uelq, co = el + pl.uecl
  const pick = (id: LeagueId) => { setLeague(id); if (!isMajor(id)) setTier(1) }

  return (
    <div className="tables">
      <div className="tables-head">
        <div className="chips" role="tablist" aria-label="Campionato">
          {MAJORS.map(x => (
            <button key={x.id} role="tab" aria-selected={league === x.id} className={league === x.id ? 'on' : ''} onClick={() => pick(x.id)}>{x.country}</button>
          ))}
          <select className={isMajor(league) ? '' : 'on'} aria-label="Altri campionati" value={isMajor(league) ? '' : league} onChange={e => e.target.value && pick(e.target.value as LeagueId)}>
            <option value="">Resto d'Europa</option>
            {LEAGUES.filter(x => !isMajor(x.id)).sort((a, b) => a.country.localeCompare(b.country)).map(x => <option key={x.id} value={x.id}>{x.country}</option>)}
          </select>
        </div>
        {l.lower === null ? <b className="league-name">{l.name}</b> : <div className="seg" role="radiogroup" aria-label="Divisione">
          <button role="radio" aria-checked={tier === 1} className={tier === 1 ? 'on' : ''} onClick={() => setTier(1)}>{l.name}</button>
          <button role="radio" aria-checked={tier === 2} className={tier === 2 ? 'on' : ''} onClick={() => setTier(2)}>{l.lower}</button>
        </div>}
      </div>
      <div className="tables-grid">
        <section className="card flush">
          <div className="table-wrap">
            <table className="grid standings">
              <thead>
                <tr><th>#</th><th className="l">Squadra</th><th>G</th><th className="hide-s">V</th><th className="hide-s">N</th><th className="hide-s">P</th><th className="hide-m">GF</th><th className="hide-m">GS</th><th>DR</th><th>Pt</th><th className="hide-s l">Forma</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const t = game.teams[r.team]
                  const zone = tier === 1 ? (i === 0 ? 'z-champ' : i < cl ? 'z-eu' : i < el ? 'z-el' : i < co ? 'z-co' : i >= rows.length - n ? 'z-down' : '') : (i < n ? 'z-up' : i < n + 4 ? 'z-po' : '')
                  return (
                    <tr key={r.team} className={`row-click ${zone} ${r.team === me.id ? 'mine' : ''}`} onClick={() => nav.team(t.id)}>
                      <td className="pos-n">{i + 1}</td>
                      <td className="l name"><TeamLink team={t} nav={nav} size={22} /></td>
                      <td>{r.p}</td><td className="hide-s">{r.w}</td><td className="hide-s">{r.d}</td><td className="hide-s">{r.l}</td>
                      <td className="hide-m">{r.gf}</td><td className="hide-m">{r.ga}</td>
                      <td className="dr">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
                      <td className="pts">{r.pts}</td>
                      <td className="hide-s l"><Results list={r.form.slice(-5)} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="legend">
            <span>Tocca una squadra per la sua scheda.</span>
            {tier === 1
              ? <><span className="lg"><span className="z z-champ" /> Campione</span> {cl > 1 && <><span className="lg"><span className="z z-eu" /> Champions League</span> </>}{el > cl && <><span className="lg"><span className="z z-el" /> Europa League</span> </>}<span className="lg"><span className="z z-co" /> Conference League</span> {n > 0 && <><span className="lg"><span className="z z-down" /> Retrocessione</span></>}</>
              : <><span className="lg"><span className="z z-up" /> Promozione in {l.name}</span> <span className="lg"><span className="z z-po" /> A ridosso</span></>}
          </p>
        </section>
        <aside className="card leaders-card">
          <div className="seg full" role="tablist" aria-label="Classifica individuale">
            <button role="tab" aria-selected={stat === 'goals'} className={stat === 'goals' ? 'on' : ''} onClick={() => setStat('goals')}>Gol</button>
            <button role="tab" aria-selected={stat === 'assists'} className={stat === 'assists' ? 'on' : ''} onClick={() => setStat('assists')}>Assist</button>
            <button role="tab" aria-selected={stat === 'avg'} className={stat === 'avg' ? 'on' : ''} onClick={() => setStat('avg')}>Media voto</button>
          </div>
          {leaders.length === 0 ? <p className="empty">Si comincia alla prima giornata.</p> : (
            <ol className="leader-list">
              {leaders.map(([p, v], i) => (
                <li key={p.id} className={p.teamId === me.id ? 'mine' : ''}>
                  <span className="ll-n">{i + 1}</span>
                  <button className="tl" aria-label={`Scheda ${game.teams[p.teamId].name}`} title={game.teams[p.teamId].name} onClick={() => nav.team(p.teamId)}><Crest team={game.teams[p.teamId]} size={20} /></button>
                  <Face p={p} size={28} />
                  <button className="ll-name" onClick={() => nav.player(p.id)}>{p.name}</button>
                  <b>{v}</b>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  )
}
