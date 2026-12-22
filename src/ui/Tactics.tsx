import { useState } from 'react'
import type { Formation, Game, Mentality, Player, Pos } from '../game/types'
import type { Nav, Update } from '../App'
import { squadOf } from '../game/market'
import { available, currentLineup, FORMATIONS, shape } from '../game/players'
import { powers, surname, type Side } from '../game/engine'
import { lookup } from '../game/season'
import { Face, Fit, Ovr, PosTag, Status } from './bits'

const LATERAL: Record<string, number> = { TS: 0, ES: 0, AS: 0, TD: 2, ED: 2, AD: 2 }
const DEPTH: Record<string, number> = { CDC: 0, CC: 1, COC: 2, ES: 2, ED: 2 }
const lat = (p: Player) => LATERAL[p.role] ?? 1

/** Rows of the formation from the goalkeeper up, each with the players in it, left to right. */
function placeXI(xi: Player[], f: Formation): { pos: Pos; players: Player[] }[] {
  const nums = f.split('-').map(Number)
  const rows: { pos: Pos; n: number }[] = [{ pos: 'P', n: 1 }, { pos: 'D', n: nums[0] }]
  for (const n of nums.slice(1, -1)) rows.push({ pos: 'C', n })
  rows.push({ pos: 'A', n: nums[nums.length - 1] })
  const pool = new Map<Pos, Player[]>((['P', 'D', 'C', 'A'] as Pos[]).map(k => [k, xi.filter(p => p.pos === k)]))
  pool.get('C')!.sort((a, b) => (DEPTH[a.role] ?? 1) - (DEPTH[b.role] ?? 1))
  const used = new Set<number>()
  const out = rows.map(r => {
    const own = pool.get(r.pos)!.filter(p => !used.has(p.id)).slice(0, r.n)
    own.forEach(p => used.add(p.id))
    return { pos: r.pos, n: r.n, players: own }
  })
  // players out of position fill the holes left
  const rest = xi.filter(p => !used.has(p.id))
  for (const r of out) while (r.players.length < r.n && rest.length) r.players.push(rest.shift()!)
  return out.map(r => ({ pos: r.pos, players: [...r.players].sort((a, b) => lat(a) - lat(b)) }))
}

const MENTALITIES: [Mentality, string, string][] = [
  ['difensiva', 'Difensiva', 'Baricentro basso: si subisce meno, si crea meno.'],
  ['equilibrata', 'Equilibrata', 'L\'approccio di sempre.'],
  ['offensiva', 'Offensiva', 'Più uomini in avanti: più occasioni da entrambe le parti, più fatica.'],
]

export function Tactics({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const squad = squadOf(game, me.id)
  const ids = currentLineup(me, squad)
  const xi = ids.map(id => squad.find(p => p.id === id)!).filter(Boolean)
  const bench = squad.filter(p => !ids.includes(p.id)).sort((a, b) => Number(available(b)) - Number(available(a)) || ({ P: 0, D: 1, C: 2, A: 3 })[a.pos] - ({ P: 0, D: 1, C: 2, A: 3 })[b.pos] || b.skill - a.skill)
  const [sel, setSel] = useState<number | null>(null)
  const rows = placeXI(xi, me.formation)
  const need = shape(me.formation)
  const wrong = (['P', 'D', 'C', 'A'] as Pos[]).filter(k => xi.filter(p => p.pos === k).length !== need[k])

  const side = { onPitch: ids, cond: Object.fromEntries(xi.map(p => [p.id, p.fitness])), mentality: me.mentality } as unknown as Side
  const pw = powers(side, lookup(game), me.morale)

  const swap = (a: number, b: number) => update(g => {
    const t = g.teams[g.myTeam]
    const cur = currentLineup(t, squadOf(g, t.id))
    const inA = cur.includes(a), inB = cur.includes(b)
    if (inA && !inB) t.lineup = cur.map(x => (x === a ? b : x))
    else if (!inA && inB) t.lineup = cur.map(x => (x === b ? a : x))
    else t.lineup = cur
  })

  const tap = (p: Player) => {
    if (!available(p)) { nav.player(p.id); return }
    if (sel === null) { setSel(p.id); return }
    if (sel === p.id) { setSel(null); return }
    const inXi = (id: number) => ids.includes(id)
    if (inXi(sel) !== inXi(p.id)) swap(sel, p.id)
    setSel(inXi(sel) === inXi(p.id) ? p.id : null)
  }

  return (
    <div className="tactics">
      <section className="pitch-wrap">
        <div className="pitch" aria-label={`Formazione ${me.formation}`}>
          <div className="pitch-lines" aria-hidden="true"><span className="pl-box top" /><span className="pl-box bottom" /><span className="pl-circle" /><span className="pl-half" /></div>
          {[...rows].reverse().map((r, i) => (
            <div key={i} className={`pitch-row row-${r.pos}`}>
              {r.players.map(p => (
                <button key={p.id} className={`token ${sel === p.id ? 'sel' : ''} ${p.pos !== r.pos ? 'oop' : ''}`} onClick={() => tap(p)}
                  style={{ '--shirt': r.pos === 'P' ? '#e9c46a' : me.colors[0], '--trim': r.pos === 'P' ? '#222' : me.colors[1] } as React.CSSProperties}
                  aria-pressed={sel === p.id} aria-label={`${p.name}, ${p.role}, valutazione ${p.skill}, condizione ${p.fitness}%`}>
                  <span className="token-face"><Face p={p} size={46} /><span className="shirt">{p.skill}</span></span>
                  <span className="token-name">{surname(p)}</span>
                  <span className="token-fit"><span style={{ width: `${p.fitness}%` }} className={p.fitness < 80 ? 'low' : p.fitness < 90 ? 'mid' : ''} /></span>
                  {p.pos !== r.pos && <span className="token-warn" title="Fuori ruolo">{p.role}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
        <p className="hint">{sel === null ? 'Tocca un titolare e poi un giocatore in panchina per scambiarli.' : 'Ora tocca chi deve prendere il suo posto.'}</p>
      </section>

      <section className="tac-side">
        <div className="card">
          <h2>Modulo</h2>
          <div className="chips" role="radiogroup" aria-label="Modulo">
            {FORMATIONS.map(f => (
              <button key={f} role="radio" aria-checked={me.formation === f} className={me.formation === f ? 'on' : ''}
                onClick={() => update(g => { g.teams[g.myTeam].formation = f; g.teams[g.myTeam].lineup = [] })}>{f}</button>
            ))}
          </div>
          {wrong.length > 0 && <p className="warn">La formazione non rispetta il modulo: qualcuno gioca fuori ruolo e rende meno.</p>}
          <h2>Atteggiamento</h2>
          <div className="seg full" role="radiogroup" aria-label="Atteggiamento">
            {MENTALITIES.map(([m, label]) => (
              <button key={m} role="radio" aria-checked={me.mentality === m} className={me.mentality === m ? 'on' : ''}
                onClick={() => update(g => { g.teams[g.myTeam].mentality = m })}>{label}</button>
            ))}
          </div>
          <p className="hint">{MENTALITIES.find(m => m[0] === me.mentality)![2]}</p>
          <dl className="power">
            <div><dt>Attacco</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.atk)}%` }} /></span><b>{Math.round(pw.atk)}</b></dd></div>
            <div><dt>Centrocampo</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.mid)}%` }} /></span><b>{Math.round(pw.mid)}</b></dd></div>
            <div><dt>Difesa</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.def)}%` }} /></span><b>{Math.round(pw.def)}</b></dd></div>
          </dl>
          <p className="hint">Tengono conto di condizione, morale e atteggiamento.</p>
          {me.lineup.length > 0 && <button className="btn-quiet full" onClick={() => update(g => { g.teams[g.myTeam].lineup = [] })}>Torna alla formazione automatica</button>}
        </div>

        <div className="card bench-card">
          <h2>Panchina e tribuna</h2>
          <ul className="bench-list">
            {bench.map(p => (
              <li key={p.id}>
                <button className={`${sel === p.id ? 'sel' : ''}`} onClick={() => tap(p)} aria-pressed={sel === p.id} disabled={false}>
                  <PosTag pos={p.pos} role={p.role} />
                  <Face p={p} size={30} /><span className="bl-name">{p.name}</span>
                  {!available(p) ? <Status p={p} /> : <Fit value={p.fitness} />}
                  <Ovr value={p.skill} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
