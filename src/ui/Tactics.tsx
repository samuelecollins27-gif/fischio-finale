import { useState } from 'react'
import type { Formation, Game, Mentality, Player, Pressing, Team } from '../game/types'
import type { Nav, Update } from '../App'
import { squadOf } from '../game/market'
import { FORMATIONS } from '../game/players'
import { available, changeFormation, currentBench, currentLineup, fitBand, fitOf, scoreIn, SLOTS, swapPlayers, valueIn } from '../game/tactics'
import { powers, surname } from '../game/engine'
import { lookup } from '../game/season'
import { Face, Fit, OtherRoles, Ovr, PosTag, Status } from './bits'
import { DragGhost, Pitch, useSwapDrag } from './Pitch'

const MENTALITIES: [Mentality, string, string][] = [
  ['difensiva', 'Difensiva', 'Baricentro basso: si subisce meno, si crea meno.'],
  ['equilibrata', 'Equilibrata', 'L\'approccio di sempre.'],
  ['offensiva', 'Offensiva', 'Più uomini in avanti: più occasioni da entrambe le parti, più fatica.'],
]
const PRESSINGS: [Pressing, string, string][] = [
  ['basso', 'Basso', 'Si aspetta dietro la palla: meno possesso, gambe più fresche.'],
  ['medio', 'Medio', 'Si pressa quando serve.'],
  ['alto', 'Alto', 'Si recupera palla in avanti: più possesso, ma la squadra si stanca prima.'],
]
const ORDER = { P: 0, D: 1, C: 2, A: 3 }

type Setup = Pick<Team, 'formation' | 'lineup' | 'bench'>

const Delta = ({ n }: { n: number }) => <span className={`delta ${n > 0 ? 'up' : n < 0 ? 'down' : ''}`}>{n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '='}</span>

export function Tactics({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const squad = squadOf(game, me.id)
  const byId = new Map(squad.map(p => [p.id, p]))
  const slots = SLOTS[me.formation]
  const ids = currentLineup(me, squad)
  const benchIds = currentBench(me, squad, ids)
  const bench = benchIds.map(id => byId.get(id)!).sort((a, b) => ORDER[a.pos] - ORDER[b.pos] || b.skill - a.skill)
  const stands = squad.filter(p => !ids.includes(p.id) && !benchIds.includes(p.id))
    .sort((a, b) => Number(available(b)) - Number(available(a)) || ORDER[a.pos] - ORDER[b.pos] || b.skill - a.skill)

  const [picked, setSel] = useState<number | null>(null)
  const [past, setPast] = useState<Setup[]>([])
  const sel = picked !== null ? byId.get(picked) ?? null : null
  const slotOf = (id: number) => ids.indexOf(id)
  const roleOf = (id: number) => slots[slotOf(id)]?.role
  const group = (id: number) => ids.includes(id) ? 'xi' : benchIds.includes(id) ? 'bench' : 'stands'

  const side = {
    formation: me.formation, onPitch: ids, slot: Object.fromEntries(ids.map((id, i) => [id, i])), mentality: me.mentality,
    pressing: me.pressing ?? 'medio', cond: Object.fromEntries(ids.map(id => [id, byId.get(id)!.fitness])),
  }
  const pw = powers(side, lookup(game), me.morale)
  const outOfRole = ids.filter((id, i) => fitBand(fitOf(byId.get(id)!, slots[i].role)) === 'low').map(id => byId.get(id)!)

  /** What the eleven gains or loses, in points of value, if two players trade places. */
  const gain = (a: Player, b: Player) => {
    const ra = roleOf(a.id), rb = roleOf(b.id)
    return (ra ? valueIn(b, ra) - valueIn(a, ra) : 0) + (rb ? valueIn(a, rb) - valueIn(b, rb) : 0)
  }

  const edit = (fn: (t: Team, squad: Player[]) => void) => {
    setPast(h => [...h.slice(-19), { formation: me.formation, lineup: me.lineup, bench: me.bench }])
    update(g => { const t = g.teams[g.myTeam]; fn(t, squadOf(g, t.id)) })
    setSel(null)
  }
  const undo = () => {
    const last = past[past.length - 1]
    setPast(h => h.slice(0, -1))
    update(g => { Object.assign(g.teams[g.myTeam], structuredClone(last)) })
    setSel(null)
  }
  const canSwap = (a: number, b: number) => {
    const pa = byId.get(a), pb = byId.get(b)
    return !!pa && !!pb && a !== b && available(pa) && available(pb) && (group(a) === 'xi' || group(a) !== group(b))
  }
  const swap = (a: number, b: number) => { if (canSwap(a, b)) edit((t, sq) => { swapPlayers(t, sq, a, b) }) }

  const tap = (p: Player) => {
    if (!available(p)) nav.player(p.id)
    else if (!sel) setSel(p.id)
    else if (sel.id === p.id) setSel(null)
    else if (canSwap(sel.id, p.id)) swap(sel.id, p.id)
    else setSel(p.id)
  }
  const { ghost, bind } = useSwapDrag((id, to) => { if (to.id !== undefined) swap(id, to.id) }, id => available(byId.get(id)!))
  const active = ghost ? byId.get(ghost.id)! : sel

  const suggestions = !sel ? [] : group(sel.id) === 'xi'
    ? [...bench, ...stands].filter(available).sort((a, b) => scoreIn(b, roleOf(sel.id)) - scoreIn(a, roleOf(sel.id))).slice(0, 6)
    : ids.map(id => byId.get(id)!).sort((a, b) => gain(sel, b) - gain(sel, a)).slice(0, 6)

  const setFormation = (f: Formation) => { if (f !== me.formation) edit((t, sq) => changeFormation(t, sq, f)) }

  const row = (p: Player) => (
    <li key={p.id} className="bl-row">
      <button data-pid={p.id} data-scroll="" className={sel?.id === p.id ? 'sel' : ''} onClick={() => tap(p)} aria-pressed={sel?.id === p.id}>
        <PosTag pos={p.pos} role={p.role} />
        <Face p={p} size={30} />
        <span className="bl-name"><span>{p.name}</span><OtherRoles p={p} /></span>
        {!available(p) ? <Status p={p} /> : active && group(active.id) === 'xi' ? <Delta n={gain(active, p)} /> : <Fit value={p.fitness} />}
        <Ovr value={p.skill} />
      </button>
      <button className="info-btn" onClick={() => nav.player(p.id)} aria-label={`Apri la scheda di ${p.name}`} title="Scheda">i</button>
    </li>
  )

  return (
    <div className={`tactics ${ghost ? 'dragging' : ''}`} {...bind}>
      <section className="pitch-wrap">
        <Pitch formation={me.formation} colors={me.colors} sel={sel?.id ?? null} selected={active} onTap={tap} onInfo={p => nav.player(p.id)}
          tokens={ids.map((id, i) => ({ p: byId.get(id)!, slot: i, cond: byId.get(id)!.fitness }))}
          badge={t => active && active.id !== t.p.id ? <Delta n={gain(active, t.p)} /> : null} />
        <div className="pitch-tools">
          <p className="hint">Tocca due giocatori per scambiarli, o trascina uno sull'altro: in campo, in panchina o in tribuna. Da selezionato, Scheda apre la sua pagina.</p>
          <button className="btn-quiet small" disabled={!past.length} onClick={undo}>Annulla</button>
        </div>
        {sel && (
          <div className="swap-bar" role="region" aria-label="Scambio">
            <div className="swap-head">
              <span><b>{surname(sel)}</b> <PosTag pos={sel.pos} role={sel.role} /> <OtherRoles p={sel} /> <small>{group(sel.id) === 'xi' ? `gioca ${roleOf(sel.id)}, chi al suo posto?` : 'al posto di chi?'}</small></span>
              <button className="btn-quiet small" onClick={() => nav.player(sel.id)}>Apri scheda</button>
              <button className="icon-btn" onClick={() => setSel(null)} aria-label="Annulla la selezione">×</button>
            </div>
            <div className="swap-list">
              {suggestions.map(p => (
                <button key={p.id} onClick={() => swap(sel.id, p.id)}>
                  <PosTag pos={p.pos} role={roleOf(p.id) ?? p.role} />
                  <Face p={p} size={28} />
                  <span className="sw-name">{surname(p)}</span>
                  <Fit value={p.fitness} />
                  <Delta n={gain(sel, p)} />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="tac-side">
        <div className="card">
          <h2>Modulo</h2>
          <div className="chips" role="radiogroup" aria-label="Modulo">
            {FORMATIONS.map(f => (
              <button key={f} role="radio" aria-checked={me.formation === f} className={me.formation === f ? 'on' : ''} onClick={() => setFormation(f)}>{f}</button>
            ))}
          </div>
          {outOfRole.length > 0 && <p className="warn">Fuori ruolo: {outOfRole.map(surname).join(', ')}. Lì {outOfRole.length === 1 ? 'rende' : 'rendono'} molto meno.</p>}
          <h2>Atteggiamento</h2>
          <div className="seg full" role="radiogroup" aria-label="Atteggiamento">
            {MENTALITIES.map(([m, label]) => (
              <button key={m} role="radio" aria-checked={me.mentality === m} className={me.mentality === m ? 'on' : ''}
                onClick={() => update(g => { g.teams[g.myTeam].mentality = m })}>{label}</button>
            ))}
          </div>
          <p className="hint">{MENTALITIES.find(m => m[0] === me.mentality)![2]}</p>
          <h2>Pressing</h2>
          <div className="seg full" role="radiogroup" aria-label="Pressing">
            {PRESSINGS.map(([k, label]) => (
              <button key={k} role="radio" aria-checked={side.pressing === k} className={side.pressing === k ? 'on' : ''}
                onClick={() => update(g => { g.teams[g.myTeam].pressing = k })}>{label}</button>
            ))}
          </div>
          <p className="hint">{PRESSINGS.find(k => k[0] === side.pressing)![2]}</p>
          <label className="taker">
            <span>Rigorista</span>
            <select value={me.penalty !== undefined && byId.has(me.penalty) ? me.penalty : ''} onChange={e => { const v = e.target.value; update(g => { g.teams[g.myTeam].penalty = v ? Number(v) : undefined }) }}>
              <option value="">Chi se la sente</option>
              {squad.filter(p => p.pos !== 'P').sort((a, b) => b.skill - a.skill).map(p => <option key={p.id} value={p.id}>{p.name} ({p.skill}){ids.includes(p.id) ? '' : ', non titolare'}</option>)}
            </select>
          </label>
          <dl className="power">
            <div><dt>Attacco</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.atk)}%` }} /></span><b>{Math.round(pw.atk)}</b></dd></div>
            <div><dt>Centrocampo</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.mid)}%` }} /></span><b>{Math.round(pw.mid)}</b></dd></div>
            <div><dt>Difesa</dt><dd><span className="pbar"><span style={{ width: `${Math.min(100, pw.def)}%` }} /></span><b>{Math.round(pw.def)}</b></dd></div>
          </dl>
          <p className="hint">Tengono conto di ruoli, condizione, morale, atteggiamento e pressing.</p>
          {(me.lineup.length > 0 || !!me.bench?.length) && <button className="btn-quiet full mt" onClick={() => edit(t => { t.lineup = []; t.bench = [] })}>Torna alla formazione automatica</button>}
        </div>

        <div className="card bench-card">
          <header className="card-head"><h2>Panchina</h2><span className="pill">{bench.length} in distinta</span></header>
          <ul className="bench-list">{bench.map(row)}</ul>
          {stands.length > 0 && <><h3>Tribuna</h3><ul className="bench-list">{stands.map(row)}</ul></>}
        </div>
      </section>
      <DragGhost ghost={ghost} player={ghost ? byId.get(ghost.id) : undefined} />
    </div>
  )
}
