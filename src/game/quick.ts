import type { Fixture, Game, Player, Pos } from './types'
import { weighted, type Rng } from './rng'
import { autoLineup } from './players'

/** Players by club, built once instead of filtering every player for every club. */
export function squads(g: Game): Player[][] {
  const out: Player[][] = g.teams.map(() => [])
  for (const p of g.players) out[p.teamId]?.push(p)
  return out
}

function poisson(rng: Rng, mean: number) {
  const limit = Math.exp(-mean)
  let k = 0, p = rng()
  while (p > limit) { k++; p *= rng() }
  return k
}

/** Expected goals from the strength gap, fitted on 9,000 matches of the full engine. */
function means(d: number, neutral: boolean): [number, number] {
  const h = 1.41 * Math.exp((d > 0 ? 0.07 : 0.074) * d), a = 1.02 * Math.exp((d < 0 ? -0.08 : -0.085) * d)
  const k = neutral ? 1.2 / 1.41 : 1, j = neutral ? 1.2 / 1.02 : 1
  return [Math.min(4.8, h * k), Math.min(4.8, a * j)]
}

const SCORE: Record<Pos, number> = { P: 0, D: 0.7, C: 2.2, A: 5 }
const ASSIST: Record<Pos, number> = { P: 0, D: 1, C: 3, A: 2 }

/**
 * Result of a match far from the manager's eyes: score, scorers, assists, appearances and ratings, without the
 * minute-by-minute simulation. `agg` is given when the match must produce a winner.
 */
export function quickPlay(g: Game, f: Fixture, bySquad: Player[][], rng: Rng, agg?: [number, number]) {
  const xi = [f.home, f.away].map(id => {
    const squad = bySquad[id]
    const ids = new Set(autoLineup(squad, g.teams[id].formation))
    return squad.filter(p => ids.has(p.id))
  })
  const [rh, ra] = xi.map(x => x.length ? x.reduce((s, p) => s + p.skill, 0) / x.length * (x.length / 11) ** 0.7 : 20)
  const [mh, ma] = means(rh - ra, !!f.neutral)
  const goals: [number, number] = [poisson(rng, mh), poisson(rng, ma)]
  if (agg && goals[0] + agg[0] === goals[1] + agg[1]) {
    f.aet = true
    goals[0] += poisson(rng, mh / 3)
    goals[1] += poisson(rng, ma / 3)
    if (goals[0] + agg[0] === goals[1] + agg[1]) {
      const win = rng() < 0.5 ? 0 : 1, lose = 2 + Math.floor(rng() * 3)
      f.pens = win === 0 ? [lose + 1, lose] : [lose, lose + 1]
    }
  }
  ;[f.hg, f.ag] = goals
  for (const s of [0, 1] as const) {
    const res = Math.sign(goals[s] - goals[1 - s])
    const extra = new Map<number, number>()
    for (let i = 0; i < goals[s] && xi[s].length > 1; i++) {
      const scorer = weighted(rng, xi[s], p => SCORE[p.pos] * (p.skill / 50) ** 2 + 0.001)
      scorer.goals++
      extra.set(scorer.id, (extra.get(scorer.id) ?? 0) + 1)
      if (rng() < 0.72) {
        const mate = weighted(rng, xi[s].filter(p => p !== scorer), p => ASSIST[p.pos] * (p.skill / 50) ** 2 + 0.001)
        mate.assists++
        extra.set(mate.id, (extra.get(mate.id) ?? 0) + 0.6)
      }
    }
    for (const p of xi[s]) {
      const back = p.pos === 'P' || p.pos === 'D' ? (goals[1 - s] === 0 ? 0.4 : -0.12 * goals[1 - s]) : 0
      const r = Math.max(3.5, Math.min(10, Math.round((6 + res * 0.3 + back + (extra.get(p.id) ?? 0) + (rng() - 0.5) * 1.2) * 2) / 2))
      p.apps++; p.rSum += r; p.rN++
      p.last.push(r)
      if (p.last.length > 5) p.last.shift()
    }
  }
}
