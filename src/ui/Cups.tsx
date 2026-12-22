import { useState } from 'react'
import type { Nav } from '../App'
import type { Cup, CupRound, Fixture, Game, Tie } from '../game/types'
import { cupName, cupNation, EURO, isEuro, nationRank, phaseTable, stageName } from '../game/cups'
import { slotLabel } from '../game/calendar'
import { LEAGUES, leagueOf, type LeagueId } from '../game/leagues'
import { Results } from './bits'
import { TeamLink } from './links'

/** Penalty score or extra time, after a result. */
export const extraNote = (f: Fixture) => f.pens ? `${f.pens[0]}-${f.pens[1]} rig.` : f.aet ? 'dts' : ''

export function Cups({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const mine = game.cups.filter(c => c.teams.includes(me.id))
  const [id, setId] = useState(() => (mine.find(c => isEuro(c.id)) ?? mine.find(c => c.id.endsWith('-CUP')) ?? game.cups[0]).id)
  const [ranking, setRanking] = useState(false)
  const cup = game.cups.find(c => c.id === id) ?? game.cups[0]
  const nation = isEuro(cup.id) || cup.id === 'USC' ? null : cupNation(cup.id)
  const shown = nation ?? me.league
  const national = game.cups.filter(c => c.id.startsWith(`${shown}-`))

  return (
    <div className="tables cups">
      <div className="tables-head">
        <div className="chips" role="tablist" aria-label="Coppa">
          {[...EURO, 'USC'].map(x => game.cups.some(c => c.id === x) && <Chip key={x} on={!ranking && id === x} mine={mine.some(c => c.id === x)} onClick={() => { setRanking(false); setId(x) }}>{cupName(x)}</Chip>)}
          {national.map(c => <Chip key={c.id} on={!ranking && id === c.id} mine={mine.includes(c)} onClick={() => { setRanking(false); setId(c.id) }}>{cupName(c.id)}</Chip>)}
          <Chip on={ranking} onClick={() => setRanking(true)}>Ranking UEFA</Chip>
        </div>
        <label className="nation-pick">Coppe nazionali
          <select value={shown} onChange={e => { setRanking(false); setId(`${e.target.value}-CUP`) }}>
            {LEAGUES.filter(l => game.cups.some(c => c.id === `${l.id}-CUP`)).map(l => <option key={l.id} value={l.id}>{l.country}</option>)}
          </select>
        </label>
      </div>
      {ranking ? <Ranking game={game} /> : <CupView key={cup.id} game={game} cup={cup} nav={nav} />}
    </div>
  )
}

function Chip({ on, mine, onClick, children }: { on: boolean; mine?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={onClick}>{children}{mine && <i className="mine-dot" title="Ci giochi anche tu" />}</button>
}

function CupView({ game, cup, nav }: { game: Game; cup: Cup; nav: Nav }) {
  const euro = isEuro(cup.id)
  const phase = euro ? phaseTable(game, cup.id) : []
  // qualifying paths of the same round are shown together
  const rounds: CupRound[] = []
  for (const r of cup.rounds) {
    const same = rounds.find(x => x.stage === r.stage)
    if (same) same.ties = [...same.ties, ...r.ties]
    else rounds.push({ ...r })
  }
  const knock = rounds.filter(r => !r.path), quali = rounds.filter(r => r.path)
  const inCup = cup.teams.includes(game.myTeam)
  return (
    <>
      {cup.winner !== undefined && (
        <section className="cup-winner">
          <TeamLink team={game.teams[cup.winner]} nav={nav} size={72}><div><span>{cupName(cup.id)}</span><b>{game.teams[cup.winner].name}</b></div></TeamLink>
          <small>Battuto in finale <TeamLink team={game.teams[cup.runnerUp!]} nav={nav} /></small>
        </section>
      )}
      {cup.rounds.length === 0 && phase.length === 0 && <section className="card"><p className="empty">Il sorteggio arriva dopo i turni preliminari.</p></section>}
      {knock.length > 0 && (
        <section className="bracket" aria-label="Turni a eliminazione">
          {[...knock].reverse().map(r => <Round key={r.stage} game={game} round={r} nav={nav} />)}
        </section>
      )}
      {phase.length > 0 && (
        <div className="tables-grid">
          <section className="card flush">
            <div className="table-wrap">
              <table className="grid standings">
                <thead><tr><th>#</th><th className="l">Squadra</th><th>G</th><th className="hide-s">V</th><th className="hide-s">N</th><th className="hide-s">P</th><th>DR</th><th>Pt</th><th className="hide-s l">Forma</th></tr></thead>
                <tbody>
                  {phase.map((r, i) => {
                    const t = game.teams[r.team]
                    return (
                      <tr key={r.team} onClick={() => nav.team(r.team)} className={`row-click ${i < 8 ? 'z-eu' : i < 24 ? 'z-po' : ''} ${r.team === game.myTeam ? 'mine' : ''}`}>
                        <td className="pos-n">{i + 1}</td>
                        <td className="l name"><TeamLink team={t} nav={nav} size={22} /> <small className="nat">{t.league}</small></td>
                        <td>{r.p}</td><td className="hide-s">{r.w}</td><td className="hide-s">{r.d}</td><td className="hide-s">{r.l}</td>
                        <td className="dr">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
                        <td className="pts">{r.pts}</td>
                        <td className="hide-s l"><Results list={r.form.slice(-5)} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="legend"><span className="lg"><span className="z z-eu" /> Agli ottavi</span> <span className="lg"><span className="z z-po" /> Playoff, le altre sono eliminate</span></p>
          </section>
          <PhaseMatches nav={nav} game={game} id={cup.id} mineFirst={inCup} />
        </div>
      )}
      {quali.length > 0 && (
        <details className="card quali" open={phase.length === 0}>
          <summary>Qualificazioni</summary>
          <div className="bracket">{[...quali].reverse().map(r => <Round key={r.stage} game={game} round={r} nav={nav} />)}</div>
        </details>
      )}
    </>
  )
}

function Round({ game, round, nav }: { nav: Nav; game: Game; round: CupRound }) {
  const order = [...round.ties].sort((x, y) => Number(has(y, game.myTeam)) - Number(has(x, game.myTeam)))
  const last = game.fixtures[round.ties[0].fx.at(-1)!]
  return (
    <section className="card round">
      <header className="card-head"><h2>{stageName(round.stage)}</h2><span className="pill">{slotLabel(last.round, game.season)}</span></header>
      <ul className="ties">{order.map(t => <TieRow key={`${t.a}-${t.b}`} game={game} tie={t} nav={nav} />)}</ul>
    </section>
  )
}
const has = (t: Tie, id: number) => t.a === id || t.b === id

function TieRow({ game, tie, nav }: { nav: Nav; game: Game; tie: Tie }) {
  const fs = tie.fx.map(i => game.fixtures[i])
  const played = fs.filter(f => f.hg !== undefined)
  const goals = (team: number, f: Fixture) => f.home === team ? f.hg : f.ag
  const note = extraNote(fs[fs.length - 1])
  return (
    <li className={has(tie, game.myTeam) ? 'mine' : ''}>
      {[tie.a, tie.b].map(id => (
        <span key={id} className={`tie-t ${tie.winner === undefined ? '' : tie.winner === id ? 'won' : 'out'}`}>
          <TeamLink team={game.teams[id]} nav={nav} size={20} />
          {fs.map((f, i) => <em key={i}>{goals(id, f) ?? '–'}</em>)}
          {fs.length > 1 && <b>{played.length ? played.reduce((s, f) => s + (goals(id, f) ?? 0), 0) : ''}</b>}
        </span>
      ))}
      {note && <small>{note}</small>}
    </li>
  )
}

function PhaseMatches({ game, id, mineFirst, nav }: { nav: Nav; game: Game; id: string; mineFirst: boolean }) {
  const all = game.fixtures.filter(f => f.comp === id && f.stage === 'LP')
  const days = [...new Set(all.map(f => f.round))].sort((a, b) => a - b)
  const [md, setMd] = useState(() => { const next = days.findIndex(r => r >= game.round); return next < 0 ? days.length - 1 : Math.max(0, next) })
  const list = all.filter(f => f.round === days[md])
  if (mineFirst) list.sort((x, y) => Number(y.home === game.myTeam || y.away === game.myTeam) - Number(x.home === game.myTeam || x.away === game.myTeam))
  return (
    <aside className="card matchday">
      <div className="md-nav">
        <button className="icon-btn" disabled={md <= 0} onClick={() => setMd(md - 1)} aria-label="Giornata precedente">‹</button>
        <b>{md + 1}ª giornata</b>
        <button className="icon-btn" disabled={md >= days.length - 1} onClick={() => setMd(md + 1)} aria-label="Giornata successiva">›</button>
      </div>
      <p className="hint md-date">{slotLabel(days[md], game.season)}</p>
      <ul className="scores">
        {list.map(f => (
          <li key={f.home} className={f.home === game.myTeam || f.away === game.myTeam ? 'mine' : ''}>
            <TeamLink team={game.teams[f.home]} nav={nav} className="sc-t r" />
            <span className="sc-n">{f.hg !== undefined ? `${f.hg} – ${f.ag}` : '–'}</span>
            <TeamLink team={game.teams[f.away]} nav={nav} className="sc-t" />
          </li>
        ))}
      </ul>
    </aside>
  )
}

function Ranking({ game }: { game: Game }) {
  const rank = nationRank(game).filter(l => game.teams.some(t => t.league === l))
  const mine: LeagueId = game.teams[game.myTeam].league
  return (
    <section className="card flush">
      <div className="table-wrap">
        <table className="grid">
          <thead><tr><th>#</th><th className="l">Nazione</th><th className="l hide-s">Campionato</th><th>Coefficiente</th><th>Punti stagione</th></tr></thead>
          <tbody>
            {rank.map((l, i) => (
              <tr key={l} className={l === mine ? 'mine' : ''}>
                <td className="pos-n">{i + 1}</td><td className="l"><b>{leagueOf(l).country}</b></td><td className="l hide-s">{leagueOf(l).name}</td>
                <td>{game.coeff[l].toLocaleString('it-IT', { maximumFractionDigits: 1 })}</td>
                <td>{(game.euroPoints[l] ?? 0).toLocaleString('it-IT', { maximumFractionDigits: 1 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="legend">L'ordine decide quanti posti nelle coppe europee ha ogni campionato la stagione prossima.</p>
    </section>
  )
}
