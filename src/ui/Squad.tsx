import { useState } from 'react'
import type { Game, Player, Pos } from '../game/types'
import type { Nav } from '../App'
import { FREE, money, squadOf, wageBill, yearsLeft } from '../game/market'
import { currentLineup, MAX_SQUAD } from '../game/players'
import { avgRating } from './format'
import { Face, Fit, FormDots, OtherRoles, Ovr, PosTag, Status, Voto } from './bits'

const ORDER: Record<Pos, number> = { P: 0, D: 1, C: 2, A: 3 }
type Sort = 'role' | 'skill' | 'age' | 'fit' | 'avg' | 'goals' | 'value'
const SORTS: Record<Sort, (a: Player, b: Player) => number> = {
  role: (a, b) => ORDER[a.pos] - ORDER[b.pos] || b.skill - a.skill,
  skill: (a, b) => b.skill - a.skill,
  age: (a, b) => a.age - b.age,
  fit: (a, b) => a.fitness - b.fitness,
  avg: (a, b) => (avgRating(b) ?? 0) - (avgRating(a) ?? 0),
  goals: (a, b) => b.goals - a.goals || b.assists - a.assists,
  value: (a, b) => b.value - a.value,
}

export function Squad({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const [sort, setSort] = useState<Sort>('role')
  const [pos, setPos] = useState<Pos | ''>('')
  const all = squadOf(game, me.id)
  const xi = new Set(currentLineup(me, all))
  const squad = all.filter(p => !pos || p.pos === pos).sort(SORTS[sort])
  const wages = wageBill(game).get(me.id) ?? 0
  const away = game.players.filter(p => p.loan?.from === me.id && p.teamId !== FREE)
  const value = all.reduce((s, p) => s + p.value, 0)
  const avgAge = all.reduce((s, p) => s + p.age, 0) / all.length

  const th = (k: Sort, label: string, cls = '') => (
    <th className={cls} aria-sort={sort === k ? 'descending' : undefined}>
      <button className={`th-sort ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>{label}</button>
    </th>
  )

  return (
    <div className="squad">
      <div className="kpis">
        <div><span>Giocatori</span><b>{all.length}<small>/{MAX_SQUAD}</small></b></div>
        <div><span>Età media</span><b>{avgAge.toFixed(1)}</b></div>
        <div><span>Valore rosa</span><b>{money(value)}</b></div>
        <div><span>Ingaggi a turno</span><b>{money(wages)}</b></div>
      </div>
      <div className="chips" role="radiogroup" aria-label="Reparto">
        {(['', 'P', 'D', 'C', 'A'] as const).map(r => (
          <button key={r || 'all'} role="radio" aria-checked={pos === r} className={pos === r ? 'on' : ''} onClick={() => setPos(r)}>
            {r === '' ? 'Tutti' : r === 'P' ? 'Portieri' : r === 'D' ? 'Difensori' : r === 'C' ? 'Centrocampisti' : 'Attaccanti'}
          </button>
        ))}
      </div>
      <div className="table-wrap">
        <table className="grid squad-table">
          <thead>
            <tr>
              {th('role', 'Ruolo')}
              <th className="l">Giocatore</th>
              {th('age', 'Età', 'hide-s')}
              {th('skill', 'Val.')}
              {th('fit', 'Cond.')}
              <th className="hide-m l">Forma</th>
              <th className="hide-s">Pres.</th>
              {th('goals', 'Gol', 'hide-s')}
              <th className="hide-s">Ass.</th>
              {th('avg', 'Media')}
              {th('value', 'Valore', 'hide-m')}
              <th className="hide-m">Ingaggio</th>
              <th className="hide-m">Contratto</th>
            </tr>
          </thead>
          <tbody>
            {squad.map(p => (
              <tr key={p.id} className={`row-click ${xi.has(p.id) ? 'xi' : ''}`} onClick={() => nav.player(p.id)}>
                <td className="roles-cell"><PosTag pos={p.pos} role={p.role} /><OtherRoles p={p} /></td>
                <td className="l name">
                  <Face p={p} size={34} />
                  <button className="row-name" onClick={e => { e.stopPropagation(); nav.player(p.id) }}>{p.name}</button>
                  {xi.has(p.id) && <span className="xi-dot" title="Titolare" />}
                  <Status p={p} />
                </td>
                <td className="hide-s">{p.age}</td>
                <td><Ovr value={p.skill} /></td>
                <td><Fit value={p.fitness} /></td>
                <td className="hide-m l"><FormDots p={p} /></td>
                <td className="hide-s">{p.apps || '–'}</td>
                <td className="hide-s">{p.goals || '–'}</td>
                <td className="hide-s">{p.assists || '–'}</td>
                <td><Voto value={avgRating(p) === null ? null : Math.round(avgRating(p)! * 10) / 10} /></td>
                <td className="hide-m num">{money(p.value)}</td>
                <td className="hide-m num">{money(p.salary)}</td>
                <td className={`hide-m ${yearsLeft(game, p) === 1 ? 'due' : ''}`}>{p.until}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {away.length > 0 && (
        <section className="card mt">
          <h2>In prestito altrove</h2>
          <ul className="plist">
            {away.map(p => (
              <li key={p.id}><button onClick={() => nav.player(p.id)}><PosTag pos={p.pos} role={p.role} /><span>{p.name}</span><small>{game.teams[p.teamId].name}, {p.apps} presenze, {p.goals} gol</small><Ovr value={p.skill} /></button></li>
            ))}
          </ul>
        </section>
      )}
      <p className="hint">Tocca un giocatore per la sua scheda. Il pallino verde indica i titolari della prossima partita.</p>
    </div>
  )
}
