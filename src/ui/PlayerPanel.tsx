import { useState } from 'react'
import type { Game, Player } from '../game/types'
import type { Nav, Update } from '../App'
import { FREE, isMine, money, squadOf, toggleWatch, type Outcome } from '../game/market'
import { talkOf } from '../game/talks'
import { otherRoles, ROLE_NAME, ROLE_POS, rolesOf } from '../game/roles'
import { currentLineup } from '../game/players'
import { divName } from '../game/season'
import { Face, Fit, FormDots, Ovr, PosTag, Status, Voto } from './bits'
import { avgRating, POS_NAME } from './format'
import { Deal } from './Deal'
import { TeamLink } from './links'
import { Potential } from './Potential'
import { ValueChart } from './ValueChart'

export function PlayerPanel({ game, p, update, nav, locked }: { game: Game; p: Player; update: Update; nav: Nav; locked?: string }) {
  const [msg, setMsg] = useState<Outcome | null>(null)
  const team = p.teamId === FREE ? null : game.teams[p.teamId]
  const mine = p.teamId === game.myTeam
  const xi = !!team && currentLineup(team, squadOf(game, team.id)).includes(p.id)
  const avg = avgRating(p)
  const said = talkOf(game, p.id)?.said
  const watched = game.watch.includes(p.id)

  return (
    <>
      <header className="pp-head" style={{ '--c1': team?.colors[0] ?? '#6f878c' } as React.CSSProperties}>
        <Face p={p} size={96} />
        <div>
          <h2>{p.name} <Ovr value={p.skill} big /></h2>
          <p>{POS_NAME[p.pos]}, {p.age} anni{team && `, ${divName(team)}`}</p>
          <p className="pp-club">{team ? <TeamLink team={team} nav={nav} size={22}><span>{team.name}</span></TeamLink> : 'Senza squadra'}</p>
        </div>
      </header>

      <div className="pp-status"><Status p={p} />{!mine && <button className={`btn-quiet small ${watched ? 'on' : ''}`} aria-pressed={watched} onClick={() => update(g => toggleWatch(g, p.id))}>{watched ? 'Osservato' : 'Osserva'}</button>}{xi && <span className="st st-xi">Titolare</span>}</div>

      <dl className="facts">
        <div><dt>Valore</dt><dd>{money(p.value)}</dd></div>
        <div><dt>Ingaggio</dt><dd>{money(p.salary)}<small>/turno</small></dd></div>
        <div><dt>Contratto</dt><dd>{team ? <>{p.until}<small> giugno</small></> : 'Nessuno'}</dd></div>
      </dl>

      <ValueChart key={p.id} p={p} />
      <Potential p={p} mine={isMine(game, p)} />

      <section className="pp-sec">
        <h3>{otherRoles(p).length ? 'Ruoli' : 'Ruolo'}</h3>
        <ul className="pp-roles">
          {rolesOf(p).map((r, i) => <li key={r} className={i === 0 ? 'first' : ''}><PosTag pos={ROLE_POS[r]} role={r} /> {ROLE_NAME[r]}{i === 0 && otherRoles(p).length > 0 && <small>principale</small>}</li>)}
        </ul>
      </section>

      <section className="pp-sec">
        <h3>Condizione</h3>
        <Fit value={p.fitness} wide />
        <p className="hint">{p.fitness >= 92 ? 'Fresco, pronto a giocare.' : p.fitness >= 82 ? 'Un po\' di fatica nelle gambe.' : 'Stanco: rende meno e rischia di più l\'infortunio.' + (mine ? ' Fallo riposare.' : '')}</p>
      </section>

      <section className="pp-sec">
        <h3>Stagione</h3>
        <dl className="stats-row">
          <div><dt>Presenze</dt><dd>{p.apps}</dd></div>
          <div><dt>Gol</dt><dd>{p.goals}</dd></div>
          <div><dt>Assist</dt><dd>{p.assists}</dd></div>
          <div><dt>Media voto</dt><dd><Voto value={avg === null ? null : Math.round(avg * 10) / 10} /></dd></div>
        </dl>
        <h3>Ultimi voti</h3>
        <FormDots p={p} />
      </section>

      {!msg && said && <p className="note said">{said}</p>}
      {msg && <p className={`toast ${msg.ok ? '' : 'ko'}`} role="status">{msg.msg}</p>}
      <section className="pp-actions" aria-label="Mercato">
        {locked ? <p className="note">{locked}</p> : <Deal game={game} p={p} update={update} say={setMsg} />}
      </section>
    </>
  )
}
