import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { endSeason, finishRound, seasonOver, standings, startRound } from './season'
import { aggregate, EURO, nationRank, phaseTable, placesFor } from './cups'
import { createMatch, playToEnd } from './engine'
import { leagueSlot, ROUNDS, SLOTS, slotAt, slotDate } from './calendar'
import { LEAGUES } from './leagues'
import { lookup } from './season'
import { migrate } from './migrate'
import { seeded } from './rng'
import type { Game } from './types'

const cup = (g: Game, id: string) => g.cups.find(c => c.id === id)!
const team = (g: Game, name: string) => g.teams.find(t => t.name === name)!.id

function checkPhase(g: Game, id: 'UCL' | 'UEL' | 'UECL') {
  const fx = g.fixtures.filter(f => f.comp === id && f.stage === 'LP')
  const games = id === 'UECL' ? 6 : 8
  const teams = [...new Set(fx.flatMap(f => [f.home, f.away]))]
  expect(teams.length).toBe(36)
  expect(fx.length).toBe(18 * games)
  for (const t of teams) {
    const mine = fx.filter(f => f.home === t || f.away === t)
    expect(mine.length).toBe(games)
    expect(mine.filter(f => f.home === t).length).toBe(games / 2)
    expect(new Set(mine.map(f => f.home === t ? f.away : f.home)).size).toBe(games)
    expect(new Set(mine.map(f => f.round)).size).toBe(games)
  }
  return fx
}

/** No club has two matches in the same slot. */
function checkClashes(g: Game) {
  const seen = new Set<string>()
  for (const f of g.fixtures) for (const t of [f.home, f.away]) {
    const k = `${f.round}:${t}`
    expect(seen.has(k), `${g.teams[t].name} twice on ${SLOTS[f.round].key}`).toBe(false)
    seen.add(k)
  }
}

describe('calendar', () => {
  it('runs from July to June in date order and keeps weekdays in later seasons', () => {
    for (let r = 1; r < ROUNDS; r++) expect(slotDate(r, 2026).getTime()).toBeGreaterThan(slotDate(r - 1, 2026).getTime())
    expect(slotDate(slotAt('F'), 2029).getUTCDay()).toBe(6)
    expect(slotDate(slotAt('F'), 2029).getUTCFullYear()).toBe(2030)
  })
})

describe('cup ties', () => {
  it('always gives a winner, after extra time and penalties when level', () => {
    const g = newGame(21), players = lookup(g), rng = seeded(22)
    let extra = 0, pens = 0
    for (let i = 0; i < 150; i++) {
      const m = createMatch(0, g.teams[i % 20], g.teams[(i * 7 + 3) % 20 === i % 20 ? 21 : (i * 7 + 3) % 20], g.players)
      m.agg = [0, 0]
      playToEnd(m, rng, players)
      if (m.extraFrom !== undefined) { extra++; expect(m.minute).toBe(m.extraFrom + 30) }
      if (m.pens) { pens++; expect(m.pens[0]).not.toBe(m.pens[1]); expect(m.sides[0].goals).toBe(m.sides[1].goals) } else expect(m.sides[0].goals).not.toBe(m.sides[1].goals)
    }
    expect(extra).toBeGreaterThan(15)
    expect(pens).toBeGreaterThan(5)
    expect(pens).toBeLessThan(extra)
  })
})

describe('European places', () => {
  it('add up to the real numbers of clubs', () => {
    const ranks = Array.from({ length: LEAGUES.length }, (_, i) => placesFor(i + 1))
    expect(ranks.reduce((s, p) => s + p.ucl, 0)).toBe(25)
    expect(ranks.reduce((s, p) => s + p.uel, 0)).toBe(12)
  })
})

describe('a career with cups', () => {
  it('plays two seasons: real league phases first, qualifying from the second', { timeout: 240000 }, () => {
    const g = newGame(31)
    g.myTeam = team(g, 'Inter')
    const rng = seeded(32)
    for (const id of EURO) checkPhase(g, id)
    expect(cup(g, 'UCL').teams).toContain(g.myTeam)
    while (!seasonOver(g)) finishRound(g, startRound(g), rng)
    checkClashes(g)
    for (const c of g.cups) {
      expect(c.winner, c.id).toBeDefined()
      expect(c.rounds.at(-1)!.ties.length).toBe(1)
      for (const r of c.rounds) for (const t of r.ties) expect([t.a, t.b]).toContain(t.winner)
    }
    for (const id of EURO) {
      expect(cup(g, id).rounds.map(r => r.ties.length)).toEqual([8, 8, 4, 2, 1])
      expect(phaseTable(g, id).every(r => r.p === (id === 'UECL' ? 6 : 8))).toBe(true)
    }
    expect(cup(g, 'ITA-CUP').rounds.map(r => r.ties.length)).toEqual([16, 8, 8, 4, 2, 1])
    for (const f of g.fixtures) {
      expect(f.hg).toBeDefined()
      if (f.leg === 2 && f.pens) { const a = aggregate(g, f)!; expect(f.hg! + a[0]).toBe(f.ag! + a[1]) }
    }
    const winners = { ucl: cup(g, 'UCL').winner!, uel: cup(g, 'UEL').winner! }
    const cupIta = cup(g, 'ITA-CUP').winner!
    const champions = nationRank(g).map(l => standings(g, l)[0].team)
    endSeason(g, rng)
    expect(g.history[0].champions.UCL).toBe(g.teams[winners.ucl].name)
    const euro = (id: string) => [...cup(g, id).teams, ...Object.entries(g.euroPools).filter(([k]) => k.startsWith(id + '-')).flatMap(([, v]) => v)]
    expect(euro('UCL')).toEqual(expect.arrayContaining([winners.ucl, winners.uel, ...champions]))
    expect(EURO.some(id => euro(id).includes(cupIta))).toBe(true)
    const all = EURO.flatMap(euro)
    expect(new Set(all).size).toBe(all.length)
    while (g.round <= slotAt('POb')) finishRound(g, startRound(g), rng)
    for (const id of EURO) checkPhase(g, id)
    const inside = EURO.flatMap(id => cup(g, id).alive)
    expect(new Set(inside).size).toBe(108)
    while (!seasonOver(g)) finishRound(g, startRound(g), rng)
    checkClashes(g)
    expect(g.cups.every(c => c.winner !== undefined)).toBe(true)
  })

  it('brings an old save up to date in mid-season', { timeout: 60000 }, () => {
    const g = newGame(41)
    const old = structuredClone(g) as unknown as Record<string, unknown> & Game
    // what version 3 looked like: ten divisions, no cups, rounds counted in matchdays
    const top = new Set(['ITA', 'ENG', 'ESP', 'GER', 'FRA'])
    old.teams = old.teams.filter(t => top.has(t.league))
    const ids = new Set(old.teams.map(t => t.id))
    old.players = old.players.filter(p => ids.has(p.teamId))
    const matchday = new Map(Array.from({ length: 46 }, (_, i) => [leagueSlot(i), i]))
    old.fixtures = old.fixtures.filter(f => !f.comp && ids.has(f.home)).map(f => ({ ...f, round: matchday.get(f.round)! }))
    for (const f of old.fixtures) if (f.round < 20) { f.hg = 1; f.ag = 0 }
    ;(old as unknown as { version: number }).version = 3
    old.round = 20
    old.rounds = 46
    old.myTeam = old.teams.find(t => t.name === 'Inter')!.id
    for (const k of ['cups', 'coeff', 'euroPools', 'euroPoints']) delete old[k]
    const back = migrate(old)!
    expect(back.version).toBe(4)
    expect(back.teams.length).toBe(g.teams.length)
    expect(back.round).toBe(leagueSlot(20))
    expect(back.fixtures.filter(f => f.round < back.round).every(f => f.hg !== undefined)).toBe(true)
    expect(phaseTable(back, 'UCL').every(r => r.p >= 6)).toBe(true)
    const rng = seeded(42)
    while (!seasonOver(back)) finishRound(back, startRound(back), rng)
    expect(back.cups.every(c => c.winner !== undefined)).toBe(true)
    endSeason(back, rng)
    expect(back.season).toBe(2027)
  })
})
