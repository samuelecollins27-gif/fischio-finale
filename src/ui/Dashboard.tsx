import type { Fixture, Game } from '../game/types'
import type { Nav } from '../App'
import { squadOf } from '../game/market'
import { myFixture, standings, strength } from '../game/season'
import { nextFriendly } from '../game/friendlies'
import { leagueOf } from '../game/leagues'
import { matchLabel } from '../game/cups'
import { slotLabel } from '../game/calendar'
import { extraNote } from './Cups'
import { available } from '../game/players'
import { formOf } from '../game/engine'
import { Bar, Crest, Face, Fit, Ovr, PosTag, Results, Status, Voto } from './bits'
import { Icon } from './icons'
import { avgRating, NEWS_FROM } from './format'
import { LinkedText, TeamLink, useNames } from './links'

export function Dashboard({ game, nav, onSkip }: { game: Game; nav: Nav; onSkip: () => void }) {
  const me = game.teams[game.myTeam]
  const friendly = nextFriendly(game)
  const f = friendly ?? myFixture(game)
  const friendlies = game.friendlies ?? []
  const names = useNames(game)
  const table = standings(game, me.league, me.tier)
  const myRow = table.findIndex(r => r.team === me.id)
  const squad = squadOf(game, me.id)
  const l = leagueOf(me.league)

  const lastPlayed = game.fixtures.filter(x => x.hg !== undefined && (x.home === me.id || x.away === me.id)).sort((a, b) => b.round - a.round)[0]
    ?? friendlies.findLast(x => x.hg !== undefined)
  const rep = game.lastReport

  const around = (() => {
    const from = Math.max(0, Math.min(table.length - 5, myRow - 2))
    return table.slice(from, from + 5).map((r, i) => ({ r, pos: from + i + 1 }))
  })()

  const out = squad.filter(p => !available(p) || p.yellows === 4)
  const tired = squad.filter(p => available(p) && p.fitness < 82).sort((a, b) => a.fitness - b.fitness).slice(0, 4)
  const scorer = [...squad].sort((a, b) => b.goals - a.goals || b.assists - a.assists)[0]
  const best = [...squad].filter(p => p.rN >= 2).sort((a, b) => b.rSum / b.rN - a.rSum / a.rN)[0]
  const boardTone = game.board >= 65 ? 'ok' : game.board >= 40 ? 'mid' : 'low'

  return (
    <div className="dash">
      <section className="next card-x">
        {f ? (() => {
          const home = game.teams[f.home], away = game.teams[f.away]
          const opp = f.home === me.id ? away : home
          const official = friendly ? undefined : f as Fixture
          const oppRow = table.find(r => r.team === opp.id)
          const meRow = table[myRow]
          return (
            <>
              <header className="next-head">
                <span>{friendly ? `Amichevole ${friendlies.indexOf(friendly) + 1} di ${friendlies.length}` : 'Prossima partita'}</span>
                <span>{friendly ? 'Precampionato' : `${official!.comp ? matchLabel(official!) : me.tier === 1 ? l.name : l.lower}, ${slotLabel(official!.round, game.season)}`}, {!friendly && official!.neutral ? 'campo neutro' : f.home === me.id ? 'in casa' : 'in trasferta'}</span>
              </header>
              <div className="next-teams">
                <TeamLink team={home} nav={nav} size={84} className="nt"><b>{home.name}</b></TeamLink>
                <div className="led-board small" aria-hidden="true"><span className="led-txt">VS</span></div>
                <TeamLink team={away} nav={nav} size={84} className="nt"><b>{away.name}</b></TeamLink>
              </div>
              <dl className="next-cmp">
                <div><dt>Forza</dt><dd><Bar a={strength(game, home.id)} b={strength(game, away.id)} /></dd></div>
                <div><dt>Morale</dt><dd><Bar a={home.morale} b={away.morale} /></dd></div>
                {!friendly && <div><dt>Ultime</dt><dd className="next-form">
                  <Results list={(f.home === me.id ? meRow : oppRow)?.form.slice(-5) ?? []} />
                  <Results list={(f.home === me.id ? oppRow : meRow)?.form.slice(-5) ?? []} />
                </dd></div>}
              </dl>
              <div className="next-actions">
                <button className="btn-quiet" onClick={() => nav.go('tactics')}><Icon name="tactics" /> Prepara la formazione</button>
                {friendly && <button className="btn-quiet" onClick={onSkip}><Icon name="ffwd" /> Salta le amichevoli</button>}
                <button className="btn-primary" onClick={nav.play}><Icon name="whistle" /> Vai alla partita</button>
              </div>
            </>
          )
        })() : (
          <div className="rest">
            <h2>Oggi non giochi</h2>
            <p>Gli altri vanno in campo e i tuoi recuperano energie. Si passa alla tua prossima partita, con i risultati di tutti i turni in mezzo.</p>
            <button className="btn-primary" onClick={nav.play}>Vai alla prossima partita <Icon name="arrow" /></button>
          </div>
        )}
      </section>

      <section className="card last">
        <h2>Ultimo risultato</h2>
        {lastPlayed ? (
          <>
            <div className="last-score">
              <Crest team={game.teams[lastPlayed.home]} size={40} />
              <div className="led-board"><span className="led-txt">{lastPlayed.hg}</span><span className="led-sep">-</span><span className="led-txt">{lastPlayed.ag}</span></div>
              <Crest team={game.teams[lastPlayed.away]} size={40} />
            </div>
            <p className="last-names"><TeamLink team={game.teams[lastPlayed.home]} nav={nav} /> – <TeamLink team={game.teams[lastPlayed.away]} nav={nav} />{extraNote(lastPlayed) && ` (${extraNote(lastPlayed)})`}</p>
            {lastPlayed.comp && <p className="hint">{matchLabel(lastPlayed)}</p>}
            {rep && rep.home === lastPlayed.home && rep.away === lastPlayed.away && (
              <button className="btn-quiet full" onClick={nav.report}>Pagelle e statistiche</button>
            )}
          </>
        ) : <p className="empty">La stagione non è ancora cominciata.</p>}
      </section>

      <section className="card board-card">
        <h2>Società</h2>
        <p className="obj"><span>Obiettivo</span><b>{game.objective.label}</b></p>
        <div className={`meter m-${boardTone}`} role="meter" aria-valuenow={game.board} aria-valuemin={0} aria-valuemax={100} aria-label="Fiducia della società">
          <span style={{ width: `${game.board}%` }} />
        </div>
        <p className="meter-label">Fiducia {game.board}%: {game.board >= 75 ? 'la dirigenza è entusiasta' : game.board >= 55 ? 'la dirigenza è contenta' : game.board >= 40 ? 'la dirigenza aspetta risultati' : game.board >= 20 ? 'la panchina scotta' : 'sei a un passo dall\'esonero'}</p>
        <p className="meter-label">Morale della squadra {me.morale}%</p>
      </section>

      <section className="card table-card">
        <header className="card-head"><h2>Classifica</h2><button className="link" onClick={() => nav.go('tables')}>Completa</button></header>
        <table className="grid compact">
          <tbody>
            {around.map(({ r, pos }) => (
              <tr key={r.team} className={`row-click ${r.team === me.id ? 'mine' : ''}`} onClick={() => nav.team(r.team)}>
                <td className="pos-n">{pos}</td>
                <td className="l name"><TeamLink team={game.teams[r.team]} nav={nav} size={20} /></td>
                <td>{r.p}</td>
                <td className="dr">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
                <td className="pts">{r.pts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card squad-card">
        <header className="card-head"><h2>Stato della rosa</h2><button className="link" onClick={() => nav.go('squad')}>Rosa</button></header>
        {out.length === 0 && tired.length === 0 ? <p className="empty">Tutti disponibili e in forma.</p> : (
          <ul className="plist">
            {out.map(p => (
              <li key={p.id}><button onClick={() => nav.player(p.id)}><PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span>{p.name}</span><Status p={p} /></button></li>
            ))}
            {tired.map(p => (
              <li key={p.id}><button onClick={() => nav.player(p.id)}><PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span>{p.name}</span><Fit value={p.fitness} wide /></button></li>
            ))}
          </ul>
        )}
        <div className="leaders">
          {scorer && scorer.goals > 0 && <button onClick={() => nav.player(scorer.id)}><span>Capocannoniere</span><b>{scorer.name}</b><em>{scorer.goals} gol</em></button>}
          {best && <button onClick={() => nav.player(best.id)}><span>Media voto</span><b>{best.name}</b><Voto value={avgRating(best)} /></button>}
          {!scorer?.goals && !best && <p className="empty">I migliori compaiono dopo le prime giornate.</p>}
        </div>
      </section>

      <section className="card news-card">
        <header className="card-head"><h2>Notizie</h2><button className="link" onClick={() => nav.go('inbox')}>Tutte</button></header>
        <ul className="news-mini">
          {game.news.slice(0, 5).map((n, i) => (
            <li key={i}><span className={`from from-${n.kind ?? 'lega'}`}>{NEWS_FROM[n.kind ?? 'lega']}</span><p><LinkedText text={n.text} index={names} nav={nav} /></p></li>
          ))}
        </ul>
      </section>

      <section className="card xi-card">
        <header className="card-head"><h2>I più in forma</h2><button className="link" onClick={() => nav.go('tactics')}>Tattica</button></header>
        <ul className="plist">
          {[...squad].filter(p => p.last.length).sort((a, b) => formOf(b) - formOf(a)).slice(0, 4).map(p => (
            <li key={p.id}><button onClick={() => nav.player(p.id)}><PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span>{p.name}</span><Ovr value={p.skill} /><Voto value={Math.round(formOf(p) * 2) / 2} /></button></li>
          ))}
        </ul>
        {!squad.some(p => p.last.length) && <p className="empty">La forma si vede dopo la prima giornata.</p>}
      </section>
    </div>
  )
}
