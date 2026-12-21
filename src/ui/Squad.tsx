import { useState } from 'react'
import type { Formation, Game, Pos } from '../game/types'
import type { Update } from '../App'
import { money, quickSell, squadOf } from '../game/market'
import { available, currentLineup, roundMoney, shape } from '../game/players'
import { PosTag, Skill, Status } from './bits'

const FORMATIONS: Formation[] = ['4-4-2', '4-3-3', '3-5-2', '5-3-2', '4-5-1', '3-4-3']
const ORDER: Record<Pos, number> = { P: 0, D: 1, C: 2, A: 3 }

export function Squad({ game, update }: { game: Game; update: Update }) {
  const me = game.teams[game.myTeam]
  const squad = squadOf(game, me.id).sort((a, b) => ORDER[a.pos] - ORDER[b.pos] || b.skill - a.skill)
  const lineup = new Set(currentLineup(me, squad))
  const [msg, setMsg] = useState<string | null>(null)
  const need = shape(me.formation)
  const count = (pos: Pos) => squad.filter(p => lineup.has(p.id) && p.pos === pos).length
  const wages = squad.reduce((s, p) => s + p.salary, 0)
  const custom = me.lineup.length > 0

  const toggle = (id: number) => update(g => {
    const t = g.teams[g.myTeam]
    const cur = currentLineup(t, squadOf(g, t.id))
    t.lineup = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
  })

  return (
    <div className="squad">
      <div className="squad-bar">
        <div className="formations" role="radiogroup" aria-label="Modulo">
          {FORMATIONS.map(f => (
            <button key={f} role="radio" aria-checked={me.formation === f} className={me.formation === f ? 'on' : ''}
              onClick={() => update(g => { g.teams[g.myTeam].formation = f; g.teams[g.myTeam].lineup = [] })}>{f}</button>
          ))}
        </div>
        <div className="xi-count">
          {(['P', 'D', 'C', 'A'] as Pos[]).map(pos => (
            <span key={pos} className={count(pos) === need[pos] ? '' : 'off'}><PosTag pos={pos} /> {count(pos)}/{need[pos]}</span>
          ))}
          {custom && <button className="btn-ghost small" onClick={() => update(g => { g.teams[g.myTeam].lineup = [] })}>Formazione automatica</button>}
        </div>
      </div>
      {custom && lineup.size !== 11 && <p className="warn">Hai {lineup.size} titolari: ne servono 11, altrimenti in partita scende la formazione automatica.</p>}
      <p className="hint">Tocca un giocatore per metterlo dentro o fuori dagli undici. Ingaggi: {money(wages)} a settimana.</p>
      {msg && <p className="toast" role="status">{msg}</p>}

      <table className="grid">
        <thead>
          <tr>
            <th aria-label="Titolare" /><th>Ruolo</th><th className="l">Giocatore</th><th>Età</th><th>Valore tecnico</th>
            <th className="hide-s">Gol</th><th className="hide-s">Pres.</th><th className="hide-s">Prezzo</th><th className="hide-s">Ingaggio</th><th className="l">Mercato</th>
          </tr>
        </thead>
        <tbody>
          {squad.map(p => (
            <tr key={p.id} className={lineup.has(p.id) ? 'xi' : available(p) ? '' : 'out'}>
              <td>
                <button className="xi-toggle" aria-pressed={lineup.has(p.id)} disabled={!available(p)} onClick={() => toggle(p.id)}
                  aria-label={lineup.has(p.id) ? `Togli ${p.name} dai titolari` : `Metti ${p.name} titolare`} />
              </td>
              <td><PosTag pos={p.pos} /></td>
              <td className="l name">{p.name} <Status p={p} /></td>
              <td>{p.age}</td>
              <td><Skill value={p.skill} /></td>
              <td className="hide-s">{p.goals || ''}</td>
              <td className="hide-s">{p.apps || ''}</td>
              <td className="hide-s num">{money(p.value)}</td>
              <td className="hide-s num">{money(p.salary)}</td>
              <td className="l actions">
                <button className={`btn-tag ${p.forSale ? 'on' : ''}`} aria-pressed={p.forSale}
                  onClick={() => update(g => { const x = g.players.find(y => y.id === p.id)!; x.forSale = !x.forSale })}>
                  {p.forSale ? 'In vendita' : <><span className="hide-s">Metti in vendita</span><span className="show-s">Vendi</span></>}
                </button>
                <button className="btn-tag" onClick={() => {
                  setMsg(update(g => quickSell(g, p.id, Math.random)).msg)
                }}><span className="hide-s">Cedi ora a </span><span className="show-s">Cedi </span>{money(roundMoney(p.value * 0.7))}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
