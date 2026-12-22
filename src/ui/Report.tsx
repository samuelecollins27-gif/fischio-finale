import type { Game, MatchReport } from '../game/types'
import type { Nav } from '../App'
import { surname } from '../game/engine'
import { standings } from '../game/season'
import { matchLabel } from '../game/cups'
import { extraNote } from './Cups'
import { Bar, Face, PosTag, Voto } from './bits'
import { Momentum } from './Match'
import { EV_ICON } from './format'
import { Icon } from './icons'
import { EventText, PlayerLink, Scorers, TeamLink } from './links'

export function Report({ game, report: r, nav, onClose }: { game: Game; report: MatchReport; nav: Nav; onClose: () => void }) {
  const h = game.teams[r.home], a = game.teams[r.away]
  const byId = new Map(game.players.map(p => [p.id, p]))
  const find = (id: number) => byId.get(id)
  const mine = r.home === game.myTeam ? 0 : 1
  const gf = mine === 0 ? r.hg : r.ag, ga = mine === 0 ? r.ag : r.hg
  const fx = game.fixtures.find(f => f.round === r.round && f.home === r.home && f.away === r.away)
  const verdict = r.pens ? (r.pens[mine] > r.pens[1 - mine] ? 'Vittoria ai rigori' : 'Sconfitta ai rigori') : gf > ga ? 'Vittoria' : gf < ga ? 'Sconfitta' : 'Pareggio'
  const mvp = [...r.ratings].sort((x, y) => y[1] - x[1])[0]
  const me = game.teams[game.myTeam]
  const table = standings(game, me.league, me.tier)
  const pos = table.findIndex(x => x.team === me.id) + 1
  const roundRes = game.fixtures.filter(f => f.round === r.round && (r.comp ? f.comp === r.comp : f.league === me.league && f.tier === me.tier) && !(f.home === r.home && f.away === r.away))
  const key = r.events.filter(e => e.kind === 'goal' || e.kind === 'red' || e.kind === 'sub' || e.kind === 'injury')

  return (
    <div className="report">
      <section className="scoreboard final">
        <div className="sb-team"><TeamLink team={h} nav={nav} size={64} className="nt"><b>{h.name}</b></TeamLink>
          <Scorers events={r.events} side={0} find={find} nav={nav} /></div>
        <div className="sb-mid">
          <div className="led-board big"><span className="led-txt">{r.hg}</span><span className="led-sep">-</span><span className="led-txt">{r.ag}</span></div>
          <span className={`verdict v-${gf > ga ? 'w' : gf < ga ? 'l' : 'd'}`}>{verdict}</span>
        </div>
        <div className="sb-team"><TeamLink team={a} nav={nav} size={64} className="nt"><b>{a.name}</b></TeamLink>
          <Scorers events={r.events} side={1} find={find} nav={nav} /></div>
        <Momentum values={r.momentum} events={r.events} />
      </section>

      <div className="report-actions">
        <p>{r.friendly ? 'Amichevole precampionato: gol e cartellini non contano nelle statistiche.' : r.comp && fx ? `${matchLabel(fx)}${extraNote(fx) ? `, ${extraNote(fx)}` : ''}.` : `Sei ${pos}° in classifica.`} {mvp && byId.has(mvp[0]) && <>Migliore in campo: <b><PlayerLink p={byId.get(mvp[0])!} nav={nav} /></b> ({String(mvp[1]).replace('.', ',')}).</>}</p>
        <button className="btn-primary" onClick={onClose}>Continua <Icon name="arrow" /></button>
      </div>

      <div className="report-grid">
        <section className="card">
          <h2>Statistiche</h2>
          <dl className="mstats">
            <div><dt>Possesso</dt><dd><Bar a={r.stats[0].poss} b={r.stats[1].poss} fmt={n => `${n}%`} /></dd></div>
            <div><dt>Tiri</dt><dd><Bar a={r.stats[0].shots} b={r.stats[1].shots} /></dd></div>
            <div><dt>Tiri in porta</dt><dd><Bar a={r.stats[0].onTarget} b={r.stats[1].onTarget} /></dd></div>
            <div><dt>Gol attesi (xG)</dt><dd><Bar a={r.stats[0].xg} b={r.stats[1].xg} fmt={n => n.toLocaleString('it-IT', { minimumFractionDigits: 2 })} /></dd></div>
            <div><dt>Calci d'angolo</dt><dd><Bar a={r.stats[0].corners} b={r.stats[1].corners} /></dd></div>
            <div><dt>Falli</dt><dd><Bar a={r.stats[0].fouls} b={r.stats[1].fouls} /></dd></div>
            <div><dt>Ammonizioni</dt><dd><Bar a={r.stats[0].yellows} b={r.stats[1].yellows} /></dd></div>
            <div><dt>Espulsioni</dt><dd><Bar a={r.stats[0].reds} b={r.stats[1].reds} /></dd></div>
          </dl>
        </section>

        <section className="card pagelle">
          <h2>Pagelle</h2>
          <div className="pagelle-cols">
            {([0, 1] as const).map(sd => (
              <ul key={sd}>
                <li className="lr-head"><TeamLink team={sd === 0 ? h : a} nav={nav} size={20} /></li>
                {r.ratings.filter(x => x[2] === sd).map(([id, v]) => {
                  const p = byId.get(id)
                  if (!p) return null
                  return (
                    <li key={id} className={mvp && mvp[0] === id ? 'mvp' : ''}>
                      <PosTag pos={p.pos} role={p.role} />
                      <Face p={p} size={24} />
                      <button className="ll-name" onClick={() => nav.player(id)}>{surname(p)}</button>
                      <Voto value={v} />
                    </li>
                  )
                })}
              </ul>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>Momenti chiave</h2>
          {key.length === 0 ? <p className="empty">Una partita senza sussulti.</p> : (
            <ol className="feed">
              {key.map((e, i) => (
                <li key={i} className={`ev ev-${e.kind} ${e.side === 0 ? 'home' : 'away'}`}>
                  <span className="ev-min">{e.min}'</span>
                  <span className="ev-ico" aria-hidden="true">{EV_ICON[e.kind as keyof typeof EV_ICON]}</span>
                  <span className="ev-txt"><EventText e={e} find={find} nav={nav} /></span>
                </li>
              ))}
            </ol>
          )}
          {!r.friendly && <><h2 className="mt">Gli altri risultati</h2>
          <ul className="scores">
            {roundRes.map(f => (
              <li key={`${f.home}-${f.away}`}>
                <TeamLink team={game.teams[f.home]} nav={nav} className="sc-t r" />
                <span className="sc-n">{f.hg} – {f.ag}</span>
                <TeamLink team={game.teams[f.away]} nav={nav} className="sc-t" />
              </li>
            ))}
          </ul></>}
        </section>
      </div>
    </div>
  )
}
