import type { Formation, Player, Pos, Team } from './types'
import { int, pick, type Rng } from './rng'
import { FIRST, LAST } from './names'

/** Market value in k€: grows steeply with skill, peaks at 24–28. */
export function marketValue(skill: number, age: number): number {
  const base = 30 * Math.pow(1.11, skill - 40)
  const ageF = age <= 21 ? 1.25 : age <= 28 ? 1 : age <= 31 ? 0.7 : 0.4
  return roundMoney(base * ageF)
}

/** Weekly wage in k€. */
export const wageFor = (value: number) => Math.max(1, Math.round(value * 0.01))

export function roundMoney(k: number): number {
  if (k < 100) return Math.max(5, Math.round(k / 5) * 5)
  if (k < 1000) return Math.round(k / 25) * 25
  return Math.round(k / 100) * 100
}

export function makePlayer(rng: Rng, id: number, teamId: number, pos: Pos, level: number, age = int(rng, 18, 34)): Player {
  const skill = Math.max(20, Math.min(95, Math.round(level + (rng() - 0.5) * 18 + (age >= 24 && age <= 30 ? 2 : 0) - (age < 20 ? 6 : 0))))
  const value = marketValue(skill, age)
  return {
    id, name: `${pick(rng, FIRST)[0]}. ${pick(rng, LAST)}`, pos, age, skill, teamId,
    value, salary: wageFor(value), forSale: false, injured: 0, suspended: 0, yellows: 0, goals: 0, apps: 0,
  }
}

export const SQUAD_SHAPE: Record<Pos, number> = { P: 2, D: 6, C: 7, A: 5 }
export const MIN_AT: Record<Pos, number> = { P: 1, D: 4, C: 4, A: 2 }
export const MIN_SQUAD = 16
export const MAX_SQUAD = 28

export function shape(f: Formation): Record<Pos, number> {
  const [d, c, a] = f.split('-').map(Number)
  return { P: 1, D: d, C: c, A: a }
}

export const available = (p: Player) => p.injured === 0 && p.suspended === 0

/** Best eleven for a formation; fills a hole with the best player left from another role. */
export function autoLineup(squad: Player[], f: Formation): number[] {
  const need = shape(f)
  const pool = squad.filter(available).sort((a, b) => b.skill - a.skill)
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

export function teamRating(squad: Player[], f: Formation): number {
  const ids = new Set(autoLineup(squad, f))
  const xi = squad.filter(p => ids.has(p.id))
  return xi.length ? Math.round(xi.reduce((s, p) => s + p.skill, 0) / xi.length) : 0
}
