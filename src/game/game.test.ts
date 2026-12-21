import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { endSeason, finishRound, lookup, makeFixtures, seasonOver, standings, startRound } from './season'
import { createMatch, playToEnd, substitute } from './engine'
import { seeded } from './rng'
import { buy, quickSell, squadOf } from './market'
import { autoLineup } from './players'

describe('fixtures', () => {
  it('every pair meets twice, once at each ground, one match per team per round', () => {
    const g = newGame(1)
    const fx = makeFixtures(g.teams, seeded(2))
    for (const div of [1, 2] as const) {
      const ids = g.teams.filter(t => t.div === div).map(t => t.id)
      const own = fx.filter(f => f.div === div)
      expect(own.length).toBe(ids.length * (ids.length - 1))
      for (const a of ids) for (const b of ids) if (a !== b) expect(own.filter(f => f.home === a && f.away === b).length).toBe(1)
      for (let r = 0; r < 22; r++) {
        const playing = own.filter(f => f.round === r).flatMap(f => [f.home, f.away])
        expect(new Set(playing).size).toBe(ids.length)
      }
      for (const id of ids) {
        const homes = own.filter(f => f.home === id).length
        expect(homes).toBe(11)
      }
    }
  })
})

describe('match engine', () => {
  it('scores like real football on average', () => {
    const g = newGame(3)
    const players = lookup(g)
    const rng = seeded(4)
    let goals = 0, homeWins = 0, awayWins = 0
    const N = 600
    for (let i = 0; i < N; i++) {
      const [a, b] = [i % 12, (i * 5 + 1) % 12]
      if (a === b) continue
      const m = playToEnd(createMatch(0, g.teams[a], g.teams[b], g.players), rng, players)
      goals += m.sides[0].goals + m.sides[1].goals
      if (m.sides[0].goals > m.sides[1].goals) homeWins++
      else if (m.sides[0].goals < m.sides[1].goals) awayWins++
      expect(m.minute).toBeGreaterThanOrEqual(91)
    }
    const avg = goals / N
    expect(avg).toBeGreaterThan(2.1)
    expect(avg).toBeLessThan(3.3)
    expect(homeWins).toBeGreaterThan(awayWins)
  })

  it('stronger side wins more often', () => {
    const g = newGame(5)
    const players = lookup(g)
    const rng = seeded(6)
    let strong = 0, weak = 0
    for (let i = 0; i < 300; i++) {
      // a first-division side away against a second-division one
      const m = playToEnd(createMatch(0, g.teams[20], g.teams[0], g.players), rng, players)
      if (m.sides[1].goals > m.sides[0].goals) strong++
      if (m.sides[1].goals < m.sides[0].goals) weak++
    }
    expect(strong).toBeGreaterThan(weak * 2)
  })

  it('allows at most five substitutions', () => {
    const g = newGame(7)
    const players = lookup(g)
    const m = createMatch(0, g.teams[0], g.teams[1], g.players)
    let made = 0
    for (let i = 0; i < 8; i++) {
      const out = m.sides[0].onPitch[10], inn = m.sides[0].bench[m.sides[0].bench.length - 1]
      if (inn !== undefined && substitute(m, 0, out, inn, players)) made++
    }
    expect(made).toBe(5)
    expect(m.sides[0].onPitch.length).toBe(11)
  })
})

describe('season', () => {
  it('plays a whole season and rolls over with promotions', () => {
    const g = newGame(8)
    g.myTeam = 15
    const rng = seeded(9)
    while (!seasonOver(g)) finishRound(g, startRound(g), rng)
    const t1 = standings(g, 1), t2 = standings(g, 2)
    expect(t1.every(r => r.p === 22)).toBe(true)
    const relegated = t1.slice(-2).map(r => r.team), promoted = t2.slice(0, 2).map(r => r.team)
    endSeason(g, rng)
    expect(g.season).toBe(2)
    expect(g.round).toBe(0)
    for (const id of relegated) expect(g.teams[id].div).toBe(2)
    for (const id of promoted) expect(g.teams[id].div).toBe(1)
    expect(g.teams.filter(t => t.div === 1).length).toBe(12)
    for (const t of g.teams) expect(autoLineup(squadOf(g, t.id), t.formation).length).toBe(11)
    // several seasons keep the world healthy
    for (let s = 0; s < 4; s++) {
      while (!seasonOver(g)) finishRound(g, startRound(g), rng)
      endSeason(g, rng)
    }
    for (const t of g.teams) expect(squadOf(g, t.id).length).toBeGreaterThanOrEqual(15)
  })
})

describe('market', () => {
  it('buys a listed player and sells one', () => {
    const g = newGame(10)
    g.myTeam = 0
    g.teams[0].budget = 100000
    const target = g.players.find(p => p.forSale && p.teamId !== 0)!
    const seller = target.teamId
    const before = g.teams[seller].budget
    expect(buy(g, target.id)).toMatchObject({ ok: true })
    expect(target.teamId).toBe(0)
    expect(g.teams[0].budget).toBe(100000 - target.value)
    expect(g.teams[seller].budget).toBe(before + target.value)
    const r = quickSell(g, target.id, seeded(1))
    expect(r.ok).toBe(true)
    expect(target.teamId).not.toBe(0)
  })

  it('refuses when the budget is short', () => {
    const g = newGame(11)
    g.myTeam = 0
    g.teams[0].budget = 0
    const target = g.players.find(p => p.teamId !== 0)!
    expect(buy(g, target.id).ok).toBe(false)
  })
})
