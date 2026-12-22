import { describe, expect, it } from 'vitest'
import { CLUBS, newGame } from './generate'
import { DIVISIONS, endSeason, finishRound, lookup, makeFixtures, objectiveFor, ROUNDS, seasonOver, standings, startRound } from './season'
import { createMatch, finalRatings, playToEnd, possession, stepMinute, substitute } from './engine'
import { seeded } from './rng'
import { buy, quickSell, squadOf } from './market'
import { autoLineup, shape } from './players'
import { LEAGUES } from './leagues'
import { migrate } from './migrate'

const byName = (g: ReturnType<typeof newGame>, name: string) => g.teams.find(t => t.name === name)!

describe('data', () => {
  it('has the 2026-27 top flights with real squads', () => {
    const g = newGame(1)
    const top = (l: string) => g.teams.filter(t => t.league === l && t.tier === 1).length
    expect([top('ITA'), top('ENG'), top('ESP'), top('GER'), top('FRA')]).toEqual([20, 20, 20, 18, 18])
    expect(byName(g, 'Frosinone').tier).toBe(1)
    expect(byName(g, 'Hellas Verona').tier).toBe(2)
    for (const t of g.teams) expect(squadOf(g, t.id).length).toBeGreaterThanOrEqual(18)
    expect(CLUBS.length).toBe(g.teams.length)
    const rm = squadOf(g, byName(g, 'Real Madrid').id)
    expect(rm.some(p => p.name === 'Kylian Mbappé' && p.skill >= 85 && p.age === 28)).toBe(true)
    // squads completed from Wikipedia: Bayern's academy players are there, with no duplicate of an EA card
    const fcb = squadOf(g, byName(g, 'Bayern Monaco').id)
    expect(fcb.length).toBeGreaterThan(30)
    expect(new Set(fcb.map(p => p.name)).size).toBe(fcb.length)
    expect(rm.filter(p => /Vin[ií]cius J/.test(p.name) || p.name === 'Vini Jr.').length).toBe(1)
    expect(g.players.length).toBeGreaterThan(5900)
    for (const p of g.players) { expect(p.age).toBeGreaterThanOrEqual(15); expect(p.age).toBeLessThanOrEqual(45) }
  })

  it('reads 4-2-3-1 as four defenders, five midfielders, one striker', () => {
    expect(shape('4-2-3-1')).toEqual({ P: 1, D: 4, C: 5, A: 1 })
  })
})

describe('faces', () => {
  it('real players carry their EA id, invented ones do not', () => {
    const g = newGame(1)
    expect(g.players.find(p => p.name === 'Lautaro Martínez')!.ea).toBe(231478)
    expect(g.players.filter(p => p.ea).length).toBe(CLUBS.flatMap(c => c.players).filter(p => p[4]).length)
  })

  it('careers saved before the faces get the same ids back, also seasons later', () => {
    const g = newGame(1)
    const want = new Map(g.players.map(p => [p.id, p.ea]))
    g.season += 2
    for (const p of g.players) { delete p.ea; p.age += 2 }
    const back = migrate(g)!.players
    // never a wrong face, and only a handful of namesakes left without
    expect(back.filter(p => p.ea && p.ea !== want.get(p.id))).toEqual([])
    expect(back.filter(p => want.get(p.id) && !p.ea).length).toBeLessThan(20)
  })
})

describe('fixtures', () => {
  it('every pair meets twice, once at each ground, at most one match per club per matchday', () => {
    const g = newGame(1)
    const fx = makeFixtures(g.teams, seeded(2))
    for (const d of DIVISIONS) {
      const ids = g.teams.filter(t => t.league === d.league && t.tier === d.tier).map(t => t.id)
      const own = fx.filter(f => f.league === d.league && f.tier === d.tier)
      expect(own.length).toBe(ids.length * (ids.length - 1))
      for (const a of ids) for (const b of ids) if (a !== b) expect(own.filter(f => f.home === a && f.away === b).length).toBe(1)
      for (let r = 0; r < ROUNDS; r++) {
        const playing = own.filter(f => f.round === r).flatMap(f => [f.home, f.away])
        expect(new Set(playing).size).toBe(playing.length)
      }
    }
  })
})

describe('match engine', () => {
  it('scores like real football on average, home sides win more', () => {
    const g = newGame(3)
    const players = lookup(g)
    const rng = seeded(4)
    const serieA = g.teams.filter(t => t.league === 'ITA' && t.tier === 1)
    let goals = 0, homeWins = 0, awayWins = 0, n = 0
    for (let i = 0; i < 400; i++) {
      const a = serieA[i % 20], b = serieA[(i * 7 + 3) % 20]
      if (a === b) continue
      const m = playToEnd(createMatch(0, a, b, g.players), rng, players)
      goals += m.sides[0].goals + m.sides[1].goals
      n++
      if (m.sides[0].goals > m.sides[1].goals) homeWins++
      else if (m.sides[0].goals < m.sides[1].goals) awayWins++
    }
    expect(goals / n).toBeGreaterThan(2.1)
    expect(goals / n).toBeLessThan(3.3)
    expect(homeWins).toBeGreaterThan(awayWins)
  })

  it('Real Madrid beat Racing Santander far more often than not', () => {
    const g = newGame(5)
    const players = lookup(g)
    const rng = seeded(6)
    let strong = 0, weak = 0
    for (let i = 0; i < 300; i++) {
      const m = playToEnd(createMatch(0, byName(g, 'Racing Santander'), byName(g, 'Real Madrid'), g.players), rng, players)
      if (m.sides[1].goals > m.sides[0].goals) strong++
      if (m.sides[1].goals < m.sides[0].goals) weak++
    }
    expect(strong).toBeGreaterThan(weak * 3)
  })

  it('keeps realistic match statistics', () => {
    const g = newGame(12)
    const players = lookup(g)
    const rng = seeded(13)
    const teams = g.teams.filter(t => t.league === 'ENG' && t.tier === 1)
    let shots = 0, onTarget = 0, corners = 0, yellows = 0, n = 0
    for (let i = 0; i < 200; i++) {
      const m = playToEnd(createMatch(0, teams[i % 20], teams[(i * 3 + 1) % 20], g.players), rng, players)
      if (m.sides[0].teamId === m.sides[1].teamId) continue
      n++
      for (const s of m.sides) { shots += s.stats.shots; onTarget += s.stats.onTarget; corners += s.stats.corners; yellows += s.stats.yellows }
      const [ph, pa] = possession(m)
      expect(ph + pa).toBe(100)
      expect(m.momentum.length).toBe(m.minute)
      for (const [, r] of finalRatings(m, players)) { expect(r).toBeGreaterThanOrEqual(3.5); expect(r).toBeLessThanOrEqual(10) }
    }
    expect(shots / n).toBeGreaterThan(18)
    expect(shots / n).toBeLessThan(32)
    expect(onTarget / shots).toBeGreaterThan(0.25)
    expect(onTarget / shots).toBeLessThan(0.5)
    expect(corners / n).toBeGreaterThan(6)
    expect(yellows / n).toBeGreaterThan(2)
  })

  it('tires players during a match and the week restores them', () => {
    const g = newGame(14)
    g.myTeam = g.teams.find(t => t.name === 'Inter')!.id
    const players = lookup(g)
    const ms = startRound(g)
    const mine = ms.find(m => m.sides.some(s => s.teamId === g.myTeam))
    if (!mine) return
    const s = mine.sides[0].teamId === g.myTeam ? 0 : 1
    const starter = mine.sides[s].onPitch.find(id => players.get(id)!.pos === 'C')!
    for (let i = 0; i < 60; i++) stepMinute(mine, seeded(15), players, false)
    expect(mine.sides[s].cond[starter]).toBeLessThan(92)
    finishRound(g, ms, seeded(16))
    const p = g.players.find(x => x.id === starter)!
    expect(p.fitness).toBeLessThan(100)
    expect(p.fitness).toBeGreaterThan(75)
    expect(p.rN).toBe(1)
    expect(g.lastReport).not.toBeNull()
  })

  it('sets sensible board objectives', () => {
    const g = newGame(17)
    expect(objectiveFor(g, byName(g, 'Inter').id).target).toBeLessThanOrEqual(4)
    expect(objectiveFor(g, byName(g, 'Frosinone').id).target).toBeGreaterThan(10)
    expect(objectiveFor(g, byName(g, 'Real Madrid').id).target).toBeLessThanOrEqual(4)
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
  })
})

describe('season', () => {
  it('plays a whole season and swaps promoted and relegated clubs', { timeout: 60000 }, () => {
    const g = newGame(8)
    g.myTeam = byName(g, 'Como').id
    const rng = seeded(9)
    while (!seasonOver(g)) finishRound(g, startRound(g), rng)
    expect(standings(g, 'ITA').every(r => r.p === 38)).toBe(true)
    expect(standings(g, 'GER').every(r => r.p === 34)).toBe(true)
    expect(standings(g, 'ENG', 2).every(r => r.p === 46)).toBe(true)
    const moves = LEAGUES.map(l => ({ l, down: standings(g, l.id).slice(-l.relegated).map(r => r.team), up: standings(g, l.id, 2).slice(0, l.relegated).map(r => r.team) }))
    endSeason(g, rng)
    expect(g.season).toBe(2027)
    for (const { down, up } of moves) {
      for (const id of down) expect(g.teams[id].tier).toBe(2)
      for (const id of up) expect(g.teams[id].tier).toBe(1)
    }
    expect(g.teams.filter(t => t.league === 'ITA' && t.tier === 1).length).toBe(20)
    for (const t of g.teams) expect(autoLineup(squadOf(g, t.id), t.formation).length).toBe(11)
  })
})

describe('market', () => {
  it('buys a listed player and sells him on', () => {
    const g = newGame(10)
    g.myTeam = 0
    g.teams[0].budget = 10_000_000
    const target = g.players.find(p => p.forSale && p.teamId !== 0)!
    const seller = target.teamId
    const before = g.teams[seller].budget
    expect(buy(g, target.id)).toMatchObject({ ok: true })
    expect(target.teamId).toBe(0)
    expect(g.teams[seller].budget).toBe(before + target.value)
    expect(quickSell(g, target.id, seeded(1)).ok).toBe(true)
    expect(target.teamId).not.toBe(0)
  })

  it('refuses when the budget is short', () => {
    const g = newGame(11)
    g.myTeam = 0
    g.teams[0].budget = 0
    expect(buy(g, g.players.find(p => p.teamId !== 0)!.id).ok).toBe(false)
  })
})
