import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { endSeason, finishRound, objectiveFor, startRound } from './season'
import { grow, monthNow, potentialFor, scouted, TOP, valueHistory, VALUE_UPDATES } from './growth'
import { marketValue } from './players'
import { cloneGame } from './clone'
import { migrate } from './migrate'
import { seeded } from './rng'
import type { Player } from './types'

const base = newGame(1)
base.myTeam = base.teams.find(t => t.name === 'Inter')!.id
base.objective = objectiveFor(base, base.myTeam)

/** A thousand years of growth for the same youngster. */
function summers(change: Partial<Player>) {
  const rng = seeded(4)
  const all = Array.from({ length: 1000 }, () => {
    const p: Player = { ...base.players[0], age: 18, skill: 65, pot: 82, apps: 0, rN: 0, rSum: 0, ...change }
    grow(p, rng)
    return p
  })
  return { skill: all.reduce((s, p) => s + p.skill, 0) / 1000, pot: all.reduce((s, p) => s + p.pot, 0) / 1000 }
}

describe('potential', () => {
  it('is never below the overall nor above the top, and past his growth it is what he is', () => {
    for (const p of base.players) {
      expect(p.pot).toBeGreaterThanOrEqual(p.skill)
      expect(p.pot).toBeLessThanOrEqual(Math.max(TOP, p.skill))
      if (p.age > 26) expect(p.pot).toBe(p.skill)
    }
  })

  it('is higher for the youngsters the market pays more', () => {
    const p = { id: 1, ea: 9, age: 19, skill: 70 }
    expect(potentialFor(p, 60000)).toBeGreaterThan(potentialFor(p, 500))
  })

  it('is reached sooner by those who play, and moves with the season', () => {
    const star = summers({ apps: 30, rN: 30, rSum: 30 * 7 }), bench = summers({ age: 21 })
    expect(summers({ apps: 30 }).skill).toBeGreaterThan(summers({}).skill + 0.5)
    expect(star.pot).toBeGreaterThan(82)
    expect(bench.pot).toBeLessThan(82)
  })

  it('makes a youngster worth more, never less', () => {
    expect(marketValue(75, 19, 90)).toBeGreaterThan(marketValue(75, 19) * 1.5)
    expect(marketValue(75, 27, 75)).toBe(marketValue(75, 27))
  })

  it('is exact for my players, a range that holds it for the others', () => {
    for (const p of base.players.slice(0, 500)) {
      expect(scouted(p, true)).toEqual([p.pot, p.pot])
      const [low, high] = scouted(p, false)
      expect(low >= p.skill && low <= p.pot && high >= p.pot).toBe(true)
    }
  })
})

describe('value over the years', () => {
  it('starts with the career and is updated twice in the season and in June', () => {
    const g = cloneGame(base), rng = seeded(2)
    const id = g.players.find(p => p.teamId === g.myTeam && p.age === 24)?.id ?? g.players.find(p => p.age === 24)!.id
    const me = () => g.players.find(p => p.id === id)!
    expect(me().hist).toEqual([2026 * 12 + 6, me().value])
    for (const r of VALUE_UPDATES) {
      g.round = r - 1
      finishRound(g, startRound(g), rng)
      expect(me().hist!.slice(-2)).toEqual([monthNow(g), me().value])
    }
    g.round = g.rounds
    endSeason(g, rng)
    expect(me().hist!.filter((_, i) => i % 2 === 0)).toEqual([2026 * 12 + 6, 2027 * 12, 2027 * 12 + 3, 2027 * 12 + 5])
    // the copy it came from is untouched
    expect(base.players.find(p => p.id === id)!.hist!.length).toBe(2)
  })

  it('joins the real past to the value in the game', () => {
    const p = { ...base.players[0], hist: [2026 * 12 + 6, 50000, 2027 * 12, 60000] }
    const h = valueHistory(p, [2025 * 12, 10000, 2026 * 12, 80000, 2026 * 12 + 6, 100000])
    expect(h.map(q => q.value)).toEqual([5000, 40000, 50000, 60000])
    expect(h.map(q => !!q.real)).toEqual([true, true, false, false])
  })

  it('is added to careers saved before it existed', () => {
    const old = cloneGame(base) as unknown as { players: Partial<Player>[] }
    for (const p of old.players) { delete p.pot; delete p.hist }
    const g = migrate(old)!
    expect(g.players.every(p => p.pot >= p.skill && p.hist!.length === 2)).toBe(true)
  })
})
