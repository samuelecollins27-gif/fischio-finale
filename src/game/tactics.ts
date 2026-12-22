import type { Formation, Player, Pos, Pressing, Team } from './types'
import { otherRoles } from './roles'

/** One place on the pitch. x: 0 left, 100 right. y: 0 own goal line, 100 the opponent's. */
export interface Slot { role: string; pos: Pos; x: number; y: number }

const s = (role: string, pos: Pos, x: number, y: number): Slot => ({ role, pos, x, y })
const GK = s('POR', 'P', 50, 6)
const BACK4 = [s('TS', 'D', 13, 27), s('DC', 'D', 37, 23), s('DC', 'D', 63, 23), s('TD', 'D', 87, 27)]
const BACK3 = [s('DC', 'D', 25, 24), s('DC', 'D', 50, 22), s('DC', 'D', 75, 24)]
const BACK5 = [s('TS', 'D', 10, 32), ...BACK3, s('TD', 'D', 90, 32)]
const TWO_UP = [s('ATT', 'A', 36, 84), s('ATT', 'A', 64, 84)]
const FRONT3 = [s('AS', 'A', 17, 77), s('ATT', 'A', 50, 85), s('AD', 'A', 83, 77)]

/** Goalkeeper first, then line by line from the back, left to right. A lineup's nth player plays in the nth slot. */
export const SLOTS: Record<Formation, Slot[]> = {
  '4-4-2': [GK, ...BACK4, s('ES', 'C', 13, 56), s('CC', 'C', 37, 51), s('CC', 'C', 63, 51), s('ED', 'C', 87, 56), ...TWO_UP],
  '4-3-3': [GK, ...BACK4, s('CC', 'C', 25, 54), s('CDC', 'C', 50, 46), s('CC', 'C', 75, 54), ...FRONT3],
  '4-2-3-1': [GK, ...BACK4, s('CDC', 'C', 36, 45), s('CDC', 'C', 64, 45), s('ES', 'C', 15, 66), s('COC', 'C', 50, 66), s('ED', 'C', 85, 66), s('ATT', 'A', 50, 86)],
  '3-5-2': [GK, ...BACK3, s('ES', 'C', 10, 55), s('CC', 'C', 30, 55), s('CDC', 'C', 50, 46), s('CC', 'C', 70, 55), s('ED', 'C', 90, 55), ...TWO_UP],
  '5-3-2': [GK, ...BACK5, s('CC', 'C', 26, 56), s('CDC', 'C', 50, 49), s('CC', 'C', 74, 56), ...TWO_UP],
  '4-5-1': [GK, ...BACK4, s('ES', 'C', 10, 60), s('CC', 'C', 30, 55), s('CDC', 'C', 50, 46), s('CC', 'C', 70, 55), s('ED', 'C', 90, 60), s('ATT', 'A', 50, 84)],
  '3-4-3': [GK, ...BACK3, s('ES', 'C', 11, 54), s('CC', 'C', 37, 50), s('CC', 'C', 63, 50), s('ED', 'C', 89, 54), ...FRONT3],
  '4-3-1-2': [GK, ...BACK4, s('CC', 'C', 23, 50), s('CDC', 'C', 50, 43), s('CC', 'C', 77, 50), s('COC', 'C', 50, 65), ...TWO_UP],
  '4-1-4-1': [GK, ...BACK4, s('CDC', 'C', 50, 42), s('ES', 'C', 11, 63), s('CC', 'C', 36, 60), s('CC', 'C', 64, 60), s('ED', 'C', 89, 63), s('ATT', 'A', 50, 85)],
  '3-4-2-1': [GK, ...BACK3, s('ES', 'C', 11, 52), s('CC', 'C', 37, 46), s('CC', 'C', 63, 46), s('ED', 'C', 89, 52), s('COC', 'C', 33, 67), s('COC', 'C', 67, 67), s('ATT', 'A', 50, 86)],
}

export const PRESSING: Record<Pressing, { mid: number; def: number; drain: number }> = {
  basso: { mid: 0.97, def: 1.01, drain: -0.03 },
  medio: { mid: 1, def: 1, drain: 0 },
  alto: { mid: 1.03, def: 1, drain: 0.04 },
}

/** How far up the pitch each role plays, and on which side. */
const WHERE: Record<string, [depth: number, side: number]> = {
  DC: [0, 0], TS: [0.8, -1], TD: [0.8, 1], CDC: [1, 0], CC: [2, 0], ES: [2.6, -1], ED: [2.6, 1], COC: [3, 0],
  AS: [3.4, -1], AD: [3.4, 1], ATT: [4.2, 0],
}

const DEFENDERS = new Set(['DC', 'TS', 'TD'])

function computeFit(role: string, slot: string): number {
  if (role === slot) return 1
  const a = WHERE[role], b = WHERE[slot]
  if (!a || !b) return 0.35 // a goalkeeper outfield, or the other way round
  const d = Math.abs(a[0] - b[0])
  const side = a[1] === b[1] ? 0 : a[1] && b[1] ? 0.04 : 0.06
  // defending is a trade of its own
  const line = DEFENDERS.has(role) !== DEFENDERS.has(slot) ? 0.04 : 0
  return 1 - 0.04 * d - 0.012 * d * d - side - line
}
const FIT: Record<string, Record<string, number>> = {}
for (const a of ['POR', ...Object.keys(WHERE)]) {
  FIT[a] = {}
  for (const b of ['POR', ...Object.keys(WHERE)]) FIT[a][b] = computeFit(a, b)
}

/** Share of his value a player keeps in a role: 1 in his own, ~0.95 next door, ~0.55 at the other end, 0.35 in goal. */
export const roleFit = (role: string, slot: string): number => FIT[role]?.[slot] ?? 0.35

const SECOND_ROLE = 0.98
/** The same for a player, who may know more than one role: a second role costs him next to nothing. */
export function fitOf(p: Pick<Player, 'ea' | 'role'>, slot: string): number {
  let best = roleFit(p.role, slot)
  if (best === 1) return 1
  for (const r of otherRoles(p)) best = Math.max(best, roleFit(r, slot) * SECOND_ROLE)
  return best
}
export type FitBand = 'ok' | 'mid' | 'low'
export const fitBand = (fit: number): FitBand => fit >= SECOND_ROLE ? 'ok' : fit >= 0.89 ? 'mid' : 'low'
/** Valutazione in a given role. */
export const valueIn = (p: Player, slot: string) => Math.round(p.skill * fitOf(p, slot))

export const available = (p: Player) => p.injured === 0 && p.suspended === 0

/** Selection score: skill, with tired players rested (below 85% condition they lose ground fast). */
export const pickScore = (p: Player) => p.skill * (p.fitness >= 85 ? 1 : Math.pow(p.fitness / 85, 2))
/** The same for a given role, leaning towards players who are at home in it. */
export const scoreIn = (p: Player, slot: string) => pickScore(p) * fitOf(p, slot) ** 1.5

/**
 * The best eleven for a formation, in slot order. Players in `keep` are in whatever happens.
 * With fewer than eleven players the last slots stay empty.
 */
export function pickEleven(pool: Player[], f: Formation, keep?: Set<number>): number[] {
  const slots = SLOTS[f]
  const score = (p: Player, i: number) => scoreIn(p, slots[i].role) + (keep?.has(p.id) ? 1000 : 0)
  const rest = [...pool]
  const xi: Player[] = []
  for (let i = 0; i < slots.length && rest.length; i++) {
    let best = 0
    for (let k = 1; k < rest.length; k++) if (score(rest[k], i) > score(rest[best], i)) best = k
    xi.push(rest.splice(best, 1)[0])
  }
  // trade places, and bring in players left out, for as long as the eleven gets better
  for (let better = true, n = 0; better && n < 20; n++) {
    better = false
    for (let i = 0; i < xi.length; i++) {
      for (let j = i + 1; j < xi.length; j++) {
        if (score(xi[j], i) + score(xi[i], j) > score(xi[i], i) + score(xi[j], j) + 1e-6) { [xi[i], xi[j]] = [xi[j], xi[i]]; better = true }
      }
      for (let k = 0; k < rest.length; k++) {
        if (score(rest[k], i) > score(xi[i], i) + 1e-6) { [xi[i], rest[k]] = [rest[k], xi[i]]; better = true }
      }
    }
  }
  return xi.map(p => p.id)
}

export const autoLineup = (squad: Player[], f: Formation) => pickEleven(squad.filter(available), f)

/**
 * Who starts, in slot order. The manager's eleven stands: only a starter who is injured, banned or sold
 * is replaced, by the best man for that slot, and he gets his place back when he returns.
 */
export function currentLineup(team: Team, squad: Player[]): number[] {
  if (!team.lineup.length) return autoLineup(squad, team.formation)
  const ready = new Map(squad.filter(available).map(p => [p.id, p]))
  if (team.lineup.length !== 11) return pickEleven([...ready.values()], team.formation, new Set(team.lineup))
  const slots = SLOTS[team.formation]
  const used = new Set(team.lineup)
  const xi = team.lineup.map((id, i) => {
    if (ready.has(id)) return id
    let best: Player | undefined
    for (const p of ready.values()) if (!used.has(p.id) && (!best || scoreIn(p, slots[i].role) > scoreIn(best, slots[i].role))) best = p
    if (best) used.add(best.id)
    return best?.id
  })
  return xi.includes(undefined) ? autoLineup(squad, team.formation) : xi as number[]
}

export const BENCH_SIZE = 9

/** The bench: the manager's choices first, then the best of the others, always with a goalkeeper if there is one. */
export function currentBench(team: Team, squad: Player[], xi: number[]): number[] {
  const free = squad.filter(p => available(p) && !xi.includes(p.id)).sort((a, b) => pickScore(b) - pickScore(a))
  const chosen = (team.bench ?? []).filter(id => free.some(p => p.id === id)).slice(0, BENCH_SIZE)
  const rest = free.filter(p => !chosen.includes(p.id))
  const out = [...chosen]
  if (!out.some(id => free.find(p => p.id === id)!.pos === 'P')) {
    const gk = rest.find(p => p.pos === 'P')
    if (gk && out.length < BENCH_SIZE) out.unshift(gk.id)
  }
  for (const p of rest) if (out.length < BENCH_SIZE && !out.includes(p.id)) out.push(p.id)
  return out
}

/** Swap any two players of the squad: two starters trade places, a starter and a reserve change, bench and stands too. */
export function swapPlayers(team: Team, squad: Player[], a: number, b: number): boolean {
  const pa = squad.find(p => p.id === a), pb = squad.find(p => p.id === b)
  if (a === b || !pa || !pb || !available(pa) || !available(pb)) return false
  const xi = currentLineup(team, squad)
  const bench = currentBench(team, squad, xi)
  const trade = (list: number[]) => list.map(id => id === a ? b : id === b ? a : id)
  const has = (list: number[]) => list.includes(a) || list.includes(b)
  if (!has(xi) && !has(bench)) return false
  if (has(xi)) team.lineup = trade(xi)
  // an automatic bench stays automatic until the manager touches it
  if (team.bench?.length || !has(xi)) team.bench = trade(bench)
  return true
}

/** A new formation with the same eleven, each in the slot that suits the side best. */
export function changeFormation(team: Team, squad: Player[], f: Formation) {
  if (team.lineup.length) {
    const xi = new Set(currentLineup(team, squad))
    team.lineup = pickEleven(squad.filter(p => xi.has(p.id)), f)
  }
  team.formation = f
}
