import type { Formation, Player, Pos, Team } from './types'
import { int, pick, type Rng } from './rng'
import { NAMES } from './names'
import type { LeagueId } from './leagues'

/** Market value in k€: steep in skill (a 90 is worth ~80 M€, a 65 ~2 M€), best at 23–28. */
export function marketValue(skill: number, age: number): number {
  const base = 50 * Math.pow(1.16, skill - 40)
  const ageF = age <= 20 ? 1.3 : age <= 22 ? 1.2 : age <= 28 ? 1 : age <= 30 ? 0.75 : age <= 32 ? 0.5 : 0.3
  return roundMoney(base * ageF)
}

/** Weekly wage in k€. */
export const wageFor = (value: number) => Math.max(1, Math.round(value * WAGE_RATE))
export const WAGE_RATE = 0.0055

export function roundMoney(k: number): number {
  if (k < 100) return Math.max(5, Math.round(k / 5) * 5)
  if (k < 1000) return Math.round(k / 25) * 25
  if (k < 10000) return Math.round(k / 100) * 100
  return Math.round(k / 500) * 500
}

export function playerName(rng: Rng, league: LeagueId): string {
  const pool = rng() < 0.35 ? NAMES.INT : NAMES[league]
  return `${pick(rng, pool.first)[0]}. ${pick(rng, pool.last)}`
}

export function makePlayer(rng: Rng, id: number, team: Team, pos: Pos, level: number, age = int(rng, 18, 34)): Player {
  const skill = Math.max(25, Math.min(95, Math.round(level + (rng() - 0.5) * 18 + (age >= 24 && age <= 30 ? 2 : 0) - (age < 20 ? 6 : 0))))
  const value = marketValue(skill, age)
  return {
    id, name: playerName(rng, team.league), pos, role: DEFAULT_ROLE[pos], age, skill, teamId: team.id,
    value, salary: wageFor(value), forSale: false, injured: 0, suspended: 0, yellows: 0, goals: 0, apps: 0,
    assists: 0, fitness: 100, rSum: 0, rN: 0, last: [], until: 0,
  }
}

export const DEFAULT_ROLE: Record<Pos, string> = { P: 'POR', D: 'DC', C: 'CC', A: 'ATT' }
export const SQUAD_SHAPE: Record<Pos, number> = { P: 3, D: 8, C: 8, A: 5 }
export const MIN_AT: Record<Pos, number> = { P: 1, D: 4, C: 4, A: 2 }
export const MIN_SQUAD = 16
export const MAX_SQUAD = 40

export function shape(f: Formation): Record<Pos, number> {
  const parts = f.split('-').map(Number)
  // 4-2-3-1: the last number is the strikers, everything between is midfield
  const d = parts[0], a = parts[parts.length - 1], c = 10 - d - a
  return { P: 1, D: d, C: c, A: a }
}

export const available = (p: Player) => p.injured === 0 && p.suspended === 0

/** Selection score: skill, with tired players rested (below 85% condition they lose ground fast). */
export const pickScore = (p: Player) => p.skill * (p.fitness >= 85 ? 1 : Math.pow(p.fitness / 85, 2))

/** Best eleven for a formation; fills a hole with the best player left from another role. */
export function autoLineup(squad: Player[], f: Formation): number[] {
  const need = shape(f)
  const pool = squad.filter(available).sort((a, b) => pickScore(b) - pickScore(a))
  const chosen: Player[] = []
  for (const pos of ['P', 'D', 'C', 'A'] as Pos[]) {
    chosen.push(...pool.filter(p => p.pos === pos).slice(0, need[pos]))
  }
  for (const p of pool) {
    if (chosen.length >= 11) break
    if (!chosen.includes(p)) chosen.push(p)
  }
  return chosen.map(p => p.id)
}

/** The team's lineup if still valid (11 available players), else the automatic one. */
export function currentLineup(team: Team, squad: Player[]): number[] {
  const byId = new Map(squad.map(p => [p.id, p]))
  const ok = team.lineup.length === 11 && team.lineup.every(id => { const p = byId.get(id); return p && available(p) })
  return ok ? team.lineup : autoLineup(squad, team.formation)
}

export const FORMATIONS: Formation[] = ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-5-1', '3-4-3']

/** The formation whose best eleven has the highest average skill. */
export function bestFormation(squad: Player[]): Formation {
  let best: Formation = '4-4-2', score = -1
  for (const f of FORMATIONS) {
    const s = teamRating(squad, f) + (f === '4-3-3' || f === '4-2-3-1' || f === '4-4-2' ? 0.3 : 0)
    if (s > score) { score = s; best = f }
  }
  return best
}

export function teamRating(squad: Player[], f: Formation): number {
  const need = shape(f)
  const pool = squad.filter(available).sort((a, b) => b.skill - a.skill)
  const chosen: Player[] = []
  for (const pos of ['P', 'D', 'C', 'A'] as Pos[]) chosen.push(...pool.filter(p => p.pos === pos).slice(0, need[pos]))
  for (const p of pool) { if (chosen.length >= 11) break; if (!chosen.includes(p)) chosen.push(p) }
  const ids = new Set(chosen.map(p => p.id))
  const xi = squad.filter(p => ids.has(p.id))
  return xi.length ? Math.round(xi.reduce((s, p) => s + p.skill, 0) / xi.length) : 0
}

/** Average crowd from reputation. */
export const fansFor = (rep: number, tier: 1 | 2) => Math.round(Math.min(75000, Math.max(8000, 16000 + (rep - 62) * 1700)) * (tier === 1 ? 1 : 0.6) / 100) * 100
/** Starting transfer budget in k€. */
export const budgetFor = (rep: number) => roundMoney(6000 * Math.pow(1.15, rep - 65))
