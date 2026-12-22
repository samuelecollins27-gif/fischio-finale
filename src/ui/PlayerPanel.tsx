import { useEffect, useRef, useState } from 'react'
import type { Game } from '../game/types'
import type { Update } from '../App'
import { FREE, money, squadOf, toggleWatch, type Outcome } from '../game/market'
import { talkOf } from '../game/talks'
import { otherRoles, ROLE_NAME, ROLE_POS, rolesOf } from '../game/roles'
import { currentLineup } from '../game/players'
import { divName } from '../game/season'
import { Crest, Face, Fit, FormDots, Ovr, PosTag, Status, Voto } from './bits'
import { avgRating, POS_NAME } from './format'
import { Deal } from './Deal'
import { Icon } from './icons'

export function PlayerPanel({ game, id, update, onClose }: { game: Game; id: number; update: Update; onClose: () => void }) {
  const p = game.players.find(x => x.id === id)
  const [msg, setMsg] = useState<Outcome | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  if (!p) return null
  const team = p.teamId === FREE ? null : game.teams[p.teamId]
  const mine = p.teamId === game.myTeam
  const me = game.teams[game.myTeam]
  const xi = mine && currentLineup(me, squadOf(game, me.id)).includes(p.id)
  const avg = avgRating(p)
  const said = talkOf(game, p.id)?.said
  const watched = game.watch.includes(p.id)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={`Scheda di ${p.name}`} tabIndex={-1} ref={ref} onClick={e => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label="Chiudi"><Icon name="close" /></button>
        <header className="pp-head" style={{ '--c1': team?.colors[0] ?? '#6f878c' } as React.CSSProperties}>
          <Face p={p} size={96} />
          <div>
            <h2>{p.name} <Ovr value={p.skill} big /></h2>
            <p>{POS_NAME[p.pos]}, {p.age} anni</p>
            <p className="pp-club">{team ? <><Crest team={team} size={22} /> {team.name}, {divName(team)}</> : 'Senza squadra'}</p>
          </div>
        </header>

        <div className="pp-status"><Status p={p} />{!mine && <button className={`btn-quiet small ${watched ? 'on' : ''}`} aria-pressed={watched} onClick={() => update(g => toggleWatch(g, p.id))}>{watched ? 'Osservato' : 'Osserva'}</button>}{xi && <span className="st st-xi">Titolare</span>}</div>

        <dl className="facts">
          <div><dt>Valore</dt><dd>{money(p.value)}</dd></div>
          <div><dt>Ingaggio</dt><dd>{money(p.salary)}<small>/turno</small></dd></div>
          <div><dt>Contratto</dt><dd>{team ? <>{p.until}<small> giugno</small></> : 'Nessuno'}</dd></div>
        </dl>

        <section className="pp-sec">
          <h3>{otherRoles(p).length ? 'Ruoli' : 'Ruolo'}</h3>
          <ul className="pp-roles">
            {rolesOf(p).map((r, i) => <li key={r} className={i === 0 ? 'first' : ''}><PosTag pos={ROLE_POS[r]} role={r} /> {ROLE_NAME[r]}{i === 0 && otherRoles(p).length > 0 && <small>principale</small>}</li>)}
          </ul>
        </section>

        <section className="pp-sec">
          <h3>Condizione</h3>
          <Fit value={p.fitness} wide />
          <p className="hint">{p.fitness >= 92 ? 'Fresco, pronto a giocare.' : p.fitness >= 82 ? 'Un po\' di fatica nelle gambe.' : 'Stanco: rende meno e rischia di più l\'infortunio. Fallo riposare.'}</p>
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
          <Deal game={game} p={p} update={update} say={setMsg} />
        </section>
      </div>
    </div>
  )
}
