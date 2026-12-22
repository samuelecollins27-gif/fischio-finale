import type { Formation, Mentality, Player, Pos, Pressing, SideStats, Team } from './types'
import { pick, weighted, type Rng } from './rng'
import { currentBench, currentLineup, pickEleven, PRESSING, roleFit, SLOTS, type Slot } from './tactics'

export const MAX_SUBS = 5
/** chance per minute that the side in possession works a shot */
export const ATTACK_PER_MIN = 0.265

export type EventKind = 'goal' | 'save' | 'miss' | 'yellow' | 'red' | 'injury' | 'sub' | 'half' | 'tactic' | 'pen'

export interface MatchEvent {
  min: number
  side: 0 | 1
  kind: EventKind
  player: number
  /** sub: player coming on; goal: assist */
  other?: number
  text: string
}

export interface Side {
  teamId: number
  /** the manager's side: no automatic changes except forced ones (unless the assistant is on) */
  human: boolean
  mentality: Mentality
  formation: Formation
  pressing: Pressing
  /** designated penalty taker */
  taker?: number
  onPitch: number[]
  /** which slot of the formation each player has taken */
  slot: Record<number, number>
  bench: number[]
  /** everyone who took the field (for appearances) */
  played: number[]
  booked: number[]
  sentOff: number[]
  injuredNow: number[]
  subsLeft: number
  goals: number
  stats: SideStats
  /** live condition of each player who took part, 0–100 */
  cond: Record<number, number>
  /** running match rating */
  rt: Record<number, number>
  /** minute each player came on and went off */
  on: Record<number, number>
  off: Record<number, number>
}

export interface MatchState {
  fixture: number
  minute: number
  /** stoppage time of the second half, decided at 90' */
  stoppage: number
  sides: [Side, Side]
  events: MatchEvent[]
  /** one value per minute, -1 (away on top) to 1 (home on top) */
  momentum: number[]
  done: boolean
  /** morale of the two clubs at kick-off */
  morale: [number, number]
  /** no home advantage */
  neutral?: boolean
  /** needs a winner: goals each side already has from the first leg ([0, 0] for a single match) */
  agg?: [number, number]
  /** simulation minute at which extra time began */
  extraFrom?: number
  /** penalty shoot-out */
  pens?: [number, number]
}

/** Minute shown on the clock: extra time restarts from 90 whatever the stoppage time was. */
export const clockOf = (m: MatchState) => m.extraFrom === undefined ? m.minute : 90 + m.minute - m.extraFrom

const W_ATK: Record<Pos, number> = { P: 0, D: 0.2, C: 0.6, A: 1 }
const W_DEF: Record<Pos, number> = { P: 1.5, D: 1, C: 0.5, A: 0.1 }
const W_MID: Record<Pos, number> = { P: 0, D: 0.3, C: 1, A: 0.3 }

const MENTALITY: Record<Mentality, { atk: number; def: number; freq: number }> = {
  difensiva: { atk: 0.94, def: 1.06, freq: 0.86 },
  equilibrata: { atk: 1, def: 1, freq: 1 },
  offensiva: { atk: 1.06, def: 0.94, freq: 1.14 },
}

export type Lookup = Map<number, Player>

/** Average of the last few match ratings, or a neutral 6.3. */
export const formOf = (p: Player) => p.last.length ? p.last.reduce((a, b) => a + b, 0) / p.last.length : 6.3

/** What a player is worth on the pitch right now: tired legs, club morale and recent form move his skill by a few points. */
export function effective(p: Player, cond: number, morale: number): number {
  const form = Math.max(-0.02, Math.min(0.02, (formOf(p) - 6.3) * 0.012))
  return p.skill * (0.82 + 0.18 * cond / 100) * (1 + (morale - 60) / 1000) * (1 + form)
}

/** The slot a player occupies, and the line he plays in because of it. */
export const slotOf = (side: Pick<Side, 'formation' | 'slot'>, id: number): Slot => SLOTS[side.formation][side.slot[id] ?? 0]
const lineOf = (side: Side, p: Player): Pos => slotOf(side, p.id).pos

/** What `powers` needs to know about a side. */
export type Shape = Pick<Side, 'formation' | 'slot' | 'onPitch' | 'cond' | 'mentality' | 'pressing'>

/**
 * Attack, defence and midfield of the side on the pitch: weighted averages of effective skill, so a
 * different formation shifts them a little (+3.5% per extra man in a line) instead of rewriting them.
 * Players count for the line they are lined up in, and out of their role they are worth less.
 * Missing players (red cards, no subs left) weaken every line.
 */
export function powers(side: Shape, players: Lookup, morale = 60) {
  const xi = side.onPitch.map(id => {
    const p = players.get(id)!, slot = slotOf(side, id)
    return { pos: slot.pos, eff: effective(p, side.cond[id] ?? p.fitness, morale) * roleFit(p.role, slot.role) }
  })
  const avg = (w: Record<Pos, number>) => {
    let s = 0, n = 0
    for (const p of xi) { s += p.eff * w[p.pos]; n += w[p.pos] }
    return n ? s / n : 30
  }
  let D = 0, C = 0, A = 0
  for (const p of xi) { if (p.pos === 'D') D++; else if (p.pos === 'C') C++; else if (p.pos === 'A') A++ }
  const short = Math.pow(xi.length / 11, 0.7)
  const m = MENTALITY[side.mentality], pr = PRESSING[side.pressing]
  return {
    atk: avg(W_ATK) * (1 + 0.035 * (A - 2) + 0.012 * (C - 4)) * short * m.atk,
    def: avg(W_DEF) * (1 + 0.035 * (D - 4) + 0.012 * (C - 4)) * short * m.def * pr.def,
    mid: avg(W_MID) * (1 + 0.035 * (C - 4)) * short * pr.mid,
  }
}

const emptyStats = (): SideStats => ({ poss: 0, shots: 0, onTarget: 0, xg: 0, corners: 0, fouls: 0, yellows: 0, reds: 0 })

function makeSide(team: Team, squad: Player[], human: boolean): Side {
  const xi = currentLineup(team, squad)
  const benchIds = currentBench(team, squad, xi)
  const cond: Record<number, number> = {}
  for (const p of squad) if (xi.includes(p.id) || benchIds.includes(p.id)) cond[p.id] = p.fitness
  const on: Record<number, number> = {}
  for (const id of xi) on[id] = 0
  return {
    teamId: team.id, human, mentality: team.mentality, formation: team.formation, pressing: team.pressing ?? 'medio', taker: team.penalty,
    onPitch: [...xi], slot: Object.fromEntries(xi.map((id, i) => [id, i])), bench: benchIds, played: [...xi],
    booked: [], sentOff: [], injuredNow: [], subsLeft: MAX_SUBS, goals: 0, stats: emptyStats(), cond, rt: {}, on, off: {},
  }
}

export function createMatch(fixture: number, home: Team, away: Team, players: Player[], myTeam = -1): MatchState {
  const sq = (t: Team) => players.filter(p => p.teamId === t.id)
  return {
    fixture, minute: 0, stoppage: 0, events: [], momentum: [], done: false,
    sides: [makeSide(home, sq(home), home.id === myTeam), makeSide(away, sq(away), away.id === myTeam)],
    morale: [home.morale, away.morale],
  }
}

export const surname = (p: Player) => p.name.replace(/^\S+\s/, '')

function rate(side: Side, id: number, d: number) { side.rt[id] = (side.rt[id] ?? 6) + d }

export function substitute(m: MatchState, s: 0 | 1, outId: number, inId: number, players: Lookup): boolean {
  const side = m.sides[s]
  if (m.done || side.subsLeft <= 0 || !side.onPitch.includes(outId) || !side.bench.includes(inId)) return false
  side.onPitch[side.onPitch.indexOf(outId)] = inId
  side.slot[inId] = side.slot[outId]
  side.bench = side.bench.filter(id => id !== inId)
  side.played.push(inId)
  side.subsLeft--
  side.on[inId] = m.minute
  side.off[outId] = m.minute
  const pin = players.get(inId)!, pout = players.get(outId)!
  m.events.push({ min: Math.max(1, clockOf(m)), side: s, kind: 'sub', player: outId, other: inId, text: `Entra ${surname(pin)}, esce ${surname(pout)}` })
  return true
}

export function setMentality(m: MatchState, s: 0 | 1, mentality: Mentality) {
  const side = m.sides[s]
  if (side.mentality === mentality || m.done) return
  side.mentality = mentality
  m.events.push({ min: Math.max(1, clockOf(m)), side: s, kind: 'tactic', player: -1, text: `Atteggiamento ${mentality}` })
}

/** Move a player to a slot of the formation, trading places with whoever is there. */
export function moveTo(m: MatchState, s: 0 | 1, id: number, slot: number): boolean {
  const side = m.sides[s]
  if (m.done || !side.onPitch.includes(id) || !SLOTS[side.formation][slot] || side.slot[id] === slot) return false
  const there = side.onPitch.find(x => side.slot[x] === slot)
  if (there !== undefined) side.slot[there] = side.slot[id]
  side.slot[id] = slot
  return true
}

/** Change formation during the match with the players on the pitch. */
export function setFormation(m: MatchState, s: 0 | 1, f: Formation, players: Lookup) {
  const side = m.sides[s]
  if (side.formation === f || m.done) return
  const ids = pickEleven(side.onPitch.map(id => players.get(id)!), f)
  side.formation = f
  ids.forEach((id, i) => { side.slot[id] = i })
  m.events.push({ min: Math.max(1, clockOf(m)), side: s, kind: 'tactic', player: -1, text: `Si passa al ${f}` })
}

export function setPressing(m: MatchState, s: 0 | 1, pressing: Pressing) {
  const side = m.sides[s]
  if (side.pressing === pressing || m.done) return
  side.pressing = pressing
  m.events.push({ min: Math.max(1, clockOf(m)), side: s, kind: 'tactic', player: -1, text: `Pressing ${pressing}` })
}

/** Best bench player for a slot; a goalkeeper goes outfield only if nobody else is left. */
function benchFor(side: Side, role: string, players: Lookup): number | undefined {
  const outfield = side.bench.filter(id => players.get(id)!.pos !== 'P')
  const pool = role === 'POR' || !outfield.length ? side.bench : outfield
  if (!pool.length) return undefined
  const worth = (id: number) => { const p = players.get(id)!; return p.skill * roleFit(p.role, role) * (side.cond[id] ?? 100) }
  return pool.reduce((a, b) => worth(a) >= worth(b) ? a : b)
}

/** Bring on the closest replacement for a player who cannot go on. */
function autoReplace(m: MatchState, s: 0 | 1, outId: number, players: Lookup) {
  const side = m.sides[s]
  const inId = side.subsLeft > 0 ? benchFor(side, slotOf(side, outId).role, players) : undefined
  if (inId === undefined) {
    side.onPitch = side.onPitch.filter(id => id !== outId)
    side.off[outId] = m.minute
    return
  }
  substitute(m, s, outId, inId, players)
}

/** The bench decides: fresh legs for the most tired, a bolder approach when chasing the game. */
function coach(m: MatchState, s: 0 | 1, rng: Rng, players: Lookup) {
  const side = m.sides[s], opp = m.sides[1 - s]
  const diff = side.goals - opp.goals
  if (m.minute >= 65) {
    const want: Mentality = diff < 0 ? 'offensiva' : diff > 0 && m.minute >= 75 ? 'difensiva' : 'equilibrata'
    if (want !== side.mentality && rng() < 0.15) setMentality(m, s, want)
  }
  if (m.minute < 55 || side.subsLeft <= 0 || rng() > 0.09) return
  const outfield = side.onPitch.map(id => players.get(id)!).filter(p => lineOf(side, p) !== 'P')
  if (!outfield.length) return
  const tired = outfield.reduce((a, b) => (side.cond[a.id] ?? 100) <= (side.cond[b.id] ?? 100) ? a : b)
  const late = m.minute >= 70 && side.subsLeft > 2
  if ((side.cond[tired.id] ?? 100) > 74 && !late) return
  const inId = benchFor(side, slotOf(side, tired.id).role, players)
  if (inId !== undefined) substitute(m, s, tired.id, inId, players)
}

const MISS = ['Fuori di poco', 'Alto sopra la traversa', 'Palo', 'Murato dalla difesa', 'Traversa', 'Conclusione debole, fuori']

/** Play one minute. Returns the events of that minute. */
export function stepMinute(m: MatchState, rng: Rng, players: Lookup, assistant = true): MatchEvent[] {
  if (m.done) return []
  m.minute++
  if (m.minute === 90) m.stoppage = 1 + Math.floor(rng() * 5)
  const before = m.events.length
  const [h, a] = m.sides

  // legs get heavier; attacking sides run more
  for (const side of m.sides) {
    const extra = side.mentality === 'offensiva' ? 0.03 : side.mentality === 'difensiva' ? -0.02 : 0
    for (const id of side.onPitch) {
      const p = players.get(id)!
      const drain = 0.17 + extra + PRESSING[side.pressing].drain + (p.age >= 31 ? 0.04 : 0) + (lineOf(side, p) === 'P' ? -0.12 : 0)
      side.cond[id] = Math.max(20, (side.cond[id] ?? p.fitness) - drain)
    }
  }

  const ph = powers(h, players, m.morale[0]), pa = powers(a, players, m.morale[1])
  if (!m.neutral) { ph.mid *= 1.05; ph.atk *= 1.04 }
  const homeShare = ph.mid ** 5 / (ph.mid ** 5 + pa.mid ** 5)
  h.stats.poss += homeShare
  a.stats.poss += 1 - homeShare
  let swing = (homeShare - 0.5) * 0.8

  const s: 0 | 1 = rng() < homeShare ? 0 : 1
  const side = m.sides[s], opp = m.sides[1 - s as 0 | 1]
  const att = s === 0 ? ph : pa, dfn = s === 0 ? pa : ph
  const ratio = att.atk / Math.max(1, dfn.def)
  const pAttack = ATTACK_PER_MIN * MENTALITY[side.mentality].freq * Math.min(1.7, Math.max(0.6, ratio ** 1.4))
  if (rng() < pAttack) {
    const shooters = side.onPitch.map(id => players.get(id)!).filter(p => lineOf(side, p) !== 'P')
    if (shooters.length) {
      side.stats.shots++
      let shooter = weighted(rng, shooters, p => ({ P: 0, D: 0.7, C: 2.2, A: 5 })[lineOf(side, p)] * (p.skill / 50) ** 2)
      const r = rng()
      const penalty = r < 0.018
      if (penalty) shooter = shooters.find(p => p.id === side.taker) ?? shooter
      const quality = Math.min(1.8, Math.max(0.55, ratio ** 1.6))
      const xg = penalty ? 0.76 : r < 0.08 ? (0.24 + rng() * 0.28) * Math.sqrt(quality) : (0.018 + rng() ** 2 * 0.13) * quality
      side.stats.xg += xg
      const keeper = opp.onPitch.map(id => players.get(id)!).find(p => lineOf(opp, p) === 'P')
      const finish = keeper
        ? Math.min(1.3, Math.max(0.75, (effective(shooter, side.cond[shooter.id], 60) / Math.max(30, effective(keeper, opp.cond[keeper.id], 60) * roleFit(keeper.role, 'POR'))) ** 0.6))
        : 1.6
      swing += (s === 0 ? 1 : -1) * (0.35 + xg * 1.5)
      if (rng() < Math.min(0.95, xg * finish)) {
        side.goals++
        side.stats.onTarget++
        let assist: Player | undefined
        if (!penalty && rng() < 0.72) {
          const mates = shooters.filter(p => p !== shooter)
          if (mates.length) assist = weighted(rng, mates, p => ({ P: 0, D: 1, C: 3, A: 2 })[lineOf(side, p)] * (p.skill / 50) ** 2)
        }
        rate(side, shooter.id, 1.0)
        if (assist) rate(side, assist.id, 0.6)
        if (keeper) rate(opp, keeper.id, -0.3)
        for (const id of opp.onPitch) if (slotOf(opp, id).pos === 'D') rate(opp, id, -0.12)
        const how = penalty ? ' su rigore' : assist ? `, assist di ${surname(assist)}` : ''
        m.events.push({ min: clockOf(m), side: s, kind: 'goal', player: shooter.id, other: assist?.id, text: `GOL di ${surname(shooter)}${how}` })
      } else if (keeper && rng() < (penalty ? 0.75 : 0.3)) {
        side.stats.onTarget++
        rate(opp, keeper.id, 0.15 + xg * 0.5)
        if (rng() < 0.4) side.stats.corners++
        m.events.push({ min: clockOf(m), side: s, kind: 'save', player: keeper.id, other: shooter.id, text: penalty ? `Rigore parato da ${surname(keeper)} su ${surname(shooter)}!` : `${surname(keeper)} para il tiro di ${surname(shooter)}` })
      } else {
        if (xg > 0.25) rate(side, shooter.id, -0.25)
        if (rng() < 0.3) side.stats.corners++
        m.events.push({ min: clockOf(m), side: s, kind: 'miss', player: shooter.id, text: (penalty ? 'Rigore sbagliato' : pick(rng, MISS)) + `: ${surname(shooter)}` })
      }
    }
  } else if (rng() < 0.035) side.stats.corners++

  // fouls and cards: the side without the ball commits more
  if (rng() < 0.25) {
    const fs: 0 | 1 = rng() < 0.62 ? (1 - s) as 0 | 1 : s
    const fside = m.sides[fs]
    const outfield = fside.onPitch.map(id => players.get(id)!).filter(p => lineOf(fside, p) !== 'P')
    if (outfield.length) {
      fside.stats.fouls++
      // a booked player goes into tackles more carefully
      const p = weighted(rng, outfield, x => ({ P: 0.2, D: 2, C: 1.4, A: 0.8 })[lineOf(fside, x)] * (fside.booked.includes(x.id) ? 0.5 : 1))
      const r = rng()
      if (r < 0.002 || (r < 0.1 && fside.booked.includes(p.id))) {
        const straight = !fside.booked.includes(p.id)
        fside.onPitch = fside.onPitch.filter(id => id !== p.id)
        fside.off[p.id] = m.minute
        fside.sentOff.push(p.id)
        fside.stats.reds++
        if (!straight) fside.stats.yellows++
        rate(fside, p.id, -1.5)
        m.events.push({ min: clockOf(m), side: fs, kind: 'red', player: p.id, text: straight ? `Rosso diretto a ${surname(p)}` : `Secondo giallo, espulso ${surname(p)}` })
      } else if (r < 0.15) {
        fside.booked.push(p.id)
        fside.stats.yellows++
        rate(fside, p.id, -0.3)
        m.events.push({ min: clockOf(m), side: fs, kind: 'yellow', player: p.id, text: `Ammonito ${surname(p)}` })
      }
    }
  }

  // injuries, likelier on tired legs
  for (const is of [0, 1] as const) {
    const iside = m.sides[is]
    if (!iside.onPitch.length) continue
    const id = pick(rng, iside.onPitch)
    const risk = 0.0011 * (1 + Math.max(0, 75 - (iside.cond[id] ?? 100)) / 15)
    if (rng() < risk) {
      const p = players.get(id)!
      iside.injuredNow.push(id)
      m.events.push({ min: clockOf(m), side: is, kind: 'injury', player: id, text: `Infortunio per ${surname(p)}` })
      if (!iside.human || assistant) autoReplace(m, is, id, players)
    }
  }

  for (const is of [0, 1] as const) if (!m.sides[is].human || assistant) coach(m, is, rng, players)

  const prev = m.momentum.length ? m.momentum[m.momentum.length - 1] : 0
  m.momentum.push(Math.max(-1, Math.min(1, prev * 0.65 + swing * 0.35)))

  if (m.minute === 45) m.events.push({ min: 45, side: 0, kind: 'half', player: -1, text: `Fine primo tempo: ${h.goals}-${a.goals}` })
  finishCheck(m, rng, players)
  return m.events.slice(before)
}

/** Full time: over, unless a cup tie is level and goes to extra time, then to penalties. */
function finishCheck(m: MatchState, rng: Rng, players: Lookup) {
  const level = () => m.agg !== undefined && m.sides[0].goals + m.agg[0] === m.sides[1].goals + m.agg[1]
  if (m.extraFrom === undefined) {
    if (m.minute < 90 + m.stoppage) return
    if (!level()) { m.done = true; return }
    m.extraFrom = m.minute
    // one more change is allowed in extra time
    for (const s of m.sides) s.subsLeft++
    m.events.push({ min: 90, side: 0, kind: 'half', player: -1, text: `Si va ai supplementari: ${m.sides[0].goals}-${m.sides[1].goals}` })
  } else if (m.minute >= m.extraFrom + 30) {
    if (level()) shootOut(m, rng, players)
    m.done = true
  }
}

function shootOut(m: MatchState, rng: Rng, players: Lookup) {
  const pens: [number, number] = [0, 0]
  const nerve = (s: Side, p: Player) => p.skill + (p.id === s.taker ? 100 : { P: -40, D: 0, C: 6, A: 10 }[p.pos])
  const takers = m.sides.map(s => s.onPitch.map(id => players.get(id)!).sort((a, b) => nerve(s, b) - nerve(s, a)))
  const keeper = m.sides.map(s => s.onPitch.map(id => players.get(id)!).find(p => lineOf(s, p) === 'P'))
  const first: 0 | 1 = rng() < 0.5 ? 0 : 1
  const shot = [0, 0]
  const decided = () => {
    const left = [Math.max(0, 5 - shot[0]), Math.max(0, 5 - shot[1])]
    if (shot[0] <= 5 && shot[1] <= 5) return pens[0] > pens[1] + left[1] || pens[1] > pens[0] + left[0]
    return shot[0] === shot[1] && pens[0] !== pens[1]
  }
  for (let k = 0; k < 60 && !decided(); k++) {
    const s = (k % 2 === 0 ? first : 1 - first) as 0 | 1
    const p = takers[s].length ? takers[s][shot[s] % takers[s].length] : undefined
    const gk = keeper[1 - s]
    shot[s]++
    const in_ = p !== undefined && rng() < Math.max(0.5, Math.min(0.92, 0.76 + (p.skill - (gk?.skill ?? 40)) * 0.004))
    if (in_) pens[s]++
    m.events.push({ min: 120, side: s, kind: 'pen', player: p?.id ?? -1, text: `Rigori ${pens[0]}-${pens[1]}: ${p ? surname(p) : 'nessuno'} ${in_ ? 'segna' : 'sbaglia'}` })
  }
  // sixty kicks without a winner: the drawing of lots of the old days
  if (pens[0] === pens[1]) pens[first]++
  m.pens = pens
}

export function playToEnd(m: MatchState, rng: Rng, players: Lookup): MatchState {
  while (!m.done) stepMinute(m, rng, players, true)
  return m
}

/** Final ratings (voti) of everyone who played, rounded to the half point like a newspaper's. */
export function finalRatings(m: MatchState, players: Lookup): [number, number, 0 | 1][] {
  const out: [number, number, 0 | 1][] = []
  const end = Math.max(90, m.minute)
  for (const s of [0, 1] as const) {
    const side = m.sides[s], opp = m.sides[1 - s]
    const res = Math.sign(side.goals - opp.goals)
    for (const id of side.played) {
      const p = players.get(id)!
      let r = side.rt[id] ?? 6
      r += res * 0.3
      if (opp.goals === 0 && (p.pos === 'P' || p.pos === 'D')) r += p.pos === 'P' ? 0.5 : 0.3
      // a stable per-player nudge, so equal performances still differ a little
      r += ((id * 2654435761 + m.fixture * 97 + m.minute) % 100) / 100 * 0.6 - 0.3
      const mins = (side.off[id] ?? end) - (side.on[id] ?? 0)
      if (mins < 25) r = 6 + (r - 6) * (mins / 25)
      out.push([id, Math.max(3.5, Math.min(10, Math.round(r * 2) / 2)), s])
    }
  }
  return out
}

/** Possession in percent, home first. */
export function possession(m: MatchState): [number, number] {
  const t = m.sides[0].stats.poss + m.sides[1].stats.poss
  if (!t) return [50, 50]
  const h = Math.round((m.sides[0].stats.poss / t) * 100)
  return [h, 100 - h]
}
