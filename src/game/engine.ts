import type { Player, Pos, Team } from './types'
import { pick, weighted, type Rng } from './rng'
import { available, currentLineup } from './players'

export const MAX_SUBS = 5
/** chance of an attack ending in a shot, per minute */
export const CHANCE_PER_MIN = 0.12

export type EventKind = 'goal' | 'save' | 'miss' | 'yellow' | 'red' | 'injury' | 'sub'

export interface MatchEvent {
  min: number
  side: 0 | 1
  kind: EventKind
  player: number
  /** sub: player coming on */
  other?: number
  text: string
}

export interface Side {
  teamId: number
  onPitch: number[]
  bench: number[]
  /** everyone who took the field (for appearances) */
  played: number[]
  booked: number[]
  sentOff: number[]
  injuredNow: number[]
  subsLeft: number
  goals: number
  shots: number
}

export interface MatchState {
  fixture: number
  minute: number
  /** stoppage time of the second half, decided at 90' */
  stoppage: number
  sides: [Side, Side]
  events: MatchEvent[]
  done: boolean
}

const W_ATK: Record<Pos, number> = { P: 0, D: 0.2, C: 0.6, A: 1 }
const W_DEF: Record<Pos, number> = { P: 1.5, D: 1, C: 0.5, A: 0.1 }
const W_MID: Record<Pos, number> = { P: 0, D: 0.3, C: 1, A: 0.3 }

export type Lookup = Map<number, Player>

/**
 * Attack, defence and midfield of the side on the pitch: weighted averages of skill, so a
 * different formation shifts them a little (+3.5% per extra man in a line) instead of rewriting them.
 * Missing players (red cards, no subs left) weaken every line.
 */
export function powers(side: Side, players: Lookup) {
  const xi = side.onPitch.map(id => players.get(id)!)
  const avg = (w: Record<Pos, number>) => {
    let s = 0, n = 0
    for (const p of xi) { s += p.skill * w[p.pos]; n += w[p.pos] }
    return n ? s / n : 30
  }
  const count = (pos: Pos) => xi.filter(p => p.pos === pos).length
  const D = count('D'), C = count('C'), A = count('A')
  const short = Math.pow(xi.length / 11, 0.7)
  return {
    atk: avg(W_ATK) * (1 + 0.035 * (A - 2) + 0.012 * (C - 4)) * short,
    def: avg(W_DEF) * (1 + 0.035 * (D - 4) + 0.012 * (C - 4)) * short,
    mid: avg(W_MID) * (1 + 0.035 * (C - 4)) * short,
  }
}

function makeSide(team: Team, squad: Player[]): Side {
  const xi = currentLineup(team, squad)
  const bench = squad.filter(p => available(p) && !xi.includes(p.id)).sort((a, b) => b.skill - a.skill)
  // keep a goalkeeper on the bench when there is one
  const gk = bench.find(p => p.pos === 'P')
  const rest = bench.filter(p => p !== gk).slice(0, gk ? 8 : 9)
  return {
    teamId: team.id, onPitch: [...xi], bench: [...(gk ? [gk.id] : []), ...rest.map(p => p.id)], played: [...xi],
    booked: [], sentOff: [], injuredNow: [], subsLeft: MAX_SUBS, goals: 0, shots: 0,
  }
}

export function createMatch(fixture: number, home: Team, away: Team, players: Player[]): MatchState {
  const sq = (t: Team) => players.filter(p => p.teamId === t.id)
  return { fixture, minute: 0, stoppage: 0, sides: [makeSide(home, sq(home)), makeSide(away, sq(away))], events: [], done: false }
}

const surname = (p: Player) => p.name.replace(/^\S+\s/, '')

export function substitute(m: MatchState, s: 0 | 1, outId: number, inId: number, players: Lookup): boolean {
  const side = m.sides[s]
  if (m.done || side.subsLeft <= 0 || !side.onPitch.includes(outId) || !side.bench.includes(inId)) return false
  side.onPitch[side.onPitch.indexOf(outId)] = inId
  side.bench = side.bench.filter(id => id !== inId)
  side.played.push(inId)
  side.subsLeft--
  const pin = players.get(inId)!, pout = players.get(outId)!
  m.events.push({ min: Math.max(1, m.minute), side: s, kind: 'sub', player: outId, other: inId, text: `Cambio: entra ${surname(pin)}, esce ${surname(pout)}` })
  return true
}

/** Bring on the closest replacement for a player who cannot go on. */
function autoReplace(m: MatchState, s: 0 | 1, outId: number, players: Lookup) {
  const side = m.sides[s]
  if (side.subsLeft <= 0 || side.bench.length === 0) {
    side.onPitch = side.onPitch.filter(id => id !== outId)
    return
  }
  const pos = players.get(outId)!.pos
  const same = side.bench.filter(id => players.get(id)!.pos === pos)
  const pool = same.length ? same : side.bench.filter(id => players.get(id)!.pos !== 'P')
  const inId = (pool.length ? pool : side.bench).reduce((a, b) => (players.get(a)!.skill >= players.get(b)!.skill ? a : b))
  substitute(m, s, outId, inId, players)
}

/** Play one minute. Returns the events of that minute. */
export function stepMinute(m: MatchState, rng: Rng, players: Lookup, autoSubs: [boolean, boolean] = [true, true]): MatchEvent[] {
  if (m.done) return []
  m.minute++
  if (m.minute === 90) m.stoppage = 1 + Math.floor(rng() * 5)
  const before = m.events.length
  const [h, a] = m.sides
  const ph = powers(h, players), pa = powers(a, players)
  ph.mid *= 1.05
  ph.atk *= 1.04
  const homeShare = ph.mid ** 5 / (ph.mid ** 5 + pa.mid ** 5)

  if (rng() < CHANCE_PER_MIN) {
    const s: 0 | 1 = rng() < homeShare ? 0 : 1
    const att = s === 0 ? ph : pa, dfn = s === 0 ? pa : ph
    const side = m.sides[s], opp = m.sides[1 - s as 0 | 1]
    side.shots++
    const shooters = side.onPitch.map(id => players.get(id)!).filter(p => p.pos !== 'P')
    if (shooters.length) {
      const shooter = weighted(rng, shooters, p => ({ P: 0, D: 0.7, C: 2.2, A: 5 })[p.pos] * (p.skill / 50) ** 2)
      const pGoal = Math.min(0.6, Math.max(0.05, 0.2 * (att.atk / Math.max(1, dfn.def)) ** 3.2))
      const keeper = opp.onPitch.map(id => players.get(id)!).find(p => p.pos === 'P')
      if (rng() < pGoal) {
        side.goals++
        m.events.push({ min: m.minute, side: s, kind: 'goal', player: shooter.id, text: `GOL! ${surname(shooter)}` })
      } else if (keeper && rng() < 0.55) {
        m.events.push({ min: m.minute, side: s, kind: 'save', player: keeper.id, text: `Parata di ${surname(keeper)} su ${surname(shooter)}` })
      } else {
        m.events.push({ min: m.minute, side: s, kind: 'miss', player: shooter.id, text: pick(rng, ['Fuori di poco', 'Sulla traversa', 'Alto sopra la porta', 'Palo!']) + ` (${surname(shooter)})` })
      }
    }
  }

  // discipline
  if (rng() < 0.036) {
    const s: 0 | 1 = rng() < 0.5 ? 0 : 1
    const side = m.sides[s]
    const outfield = side.onPitch.map(id => players.get(id)!).filter(p => p.pos !== 'P')
    if (outfield.length) {
      const p = weighted(rng, outfield, x => ({ P: 0.2, D: 2, C: 1.4, A: 0.8 })[x.pos])
      const straightRed = rng() < 0.05
      if (straightRed || side.booked.includes(p.id)) {
        side.onPitch = side.onPitch.filter(id => id !== p.id)
        side.sentOff.push(p.id)
        m.events.push({ min: m.minute, side: s, kind: 'red', player: p.id, text: straightRed ? `Rosso diretto a ${surname(p)}` : `Secondo giallo, espulso ${surname(p)}` })
      } else {
        side.booked.push(p.id)
        m.events.push({ min: m.minute, side: s, kind: 'yellow', player: p.id, text: `Ammonito ${surname(p)}` })
      }
    }
  }

  // injuries
  if (rng() < 0.0028) {
    const s: 0 | 1 = rng() < 0.5 ? 0 : 1
    const side = m.sides[s]
    const id = pick(rng, side.onPitch)
    if (id !== undefined) {
      const p = players.get(id)!
      side.injuredNow.push(id)
      m.events.push({ min: m.minute, side: s, kind: 'injury', player: id, text: `Infortunio per ${surname(p)}` })
      if (autoSubs[s]) autoReplace(m, s, id, players)
    }
  }

  if (m.minute >= 90 + m.stoppage) m.done = true
  return m.events.slice(before)
}

export function playToEnd(m: MatchState, rng: Rng, players: Lookup): MatchState {
  while (!m.done) stepMinute(m, rng, players)
  return m
}
