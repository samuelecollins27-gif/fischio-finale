import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { createMatch, moveTo, powers, setFormation, substitute } from './engine'
import { lookup } from './season'
import { squadOf } from './market'
import { migrate } from './migrate'
import { FORMATIONS, shape } from './players'
import { otherRoles } from './roles'
import { changeFormation, currentBench, currentLineup, fitBand, fitOf, roleFit, SLOTS, swapPlayers } from './tactics'

const setup = () => {
  const g = newGame(21)
  const team = g.teams.find(t => t.name === 'Inter')!
  return { g, team, squad: squadOf(g, team.id) }
}

describe('slots', () => {
  it('match the shape of every formation', () => {
    for (const f of FORMATIONS) {
      const n = { P: 0, D: 0, C: 0, A: 0 }
      for (const s of SLOTS[f]) n[s.pos]++
      expect(n).toEqual(shape(f))
    }
  })

  it('a player is worth most in his role and least far from it', () => {
    expect(roleFit('TS', 'TS')).toBe(1)
    expect(roleFit('ES', 'AS')).toBeGreaterThan(0.93)
    expect(roleFit('ATT', 'DC')).toBeLessThan(0.7)
    expect(roleFit('DC', 'POR')).toBeLessThan(0.5)
  })
})

describe('swaps', () => {
  it('two starters trade places', () => {
    const { team, squad } = setup()
    const xi = currentLineup(team, squad)
    expect(swapPlayers(team, squad, xi[2], xi[9])).toBe(true)
    const now = currentLineup(team, squad)
    expect([now[2], now[9]]).toEqual([xi[9], xi[2]])
    expect(new Set(now)).toEqual(new Set(xi))
  })

  it('starter with reserve, and bench with stands', () => {
    const { team, squad } = setup()
    const xi = currentLineup(team, squad), bench = currentBench(team, squad, xi)
    swapPlayers(team, squad, xi[5], bench[3])
    expect(currentLineup(team, squad)[5]).toBe(bench[3])
    const xi2 = currentLineup(team, squad), b2 = currentBench(team, squad, xi2)
    const stands = squad.find(p => !xi2.includes(p.id) && !b2.includes(p.id))!
    expect(swapPlayers(team, squad, b2[4], stands.id)).toBe(true)
    const b3 = currentBench(team, squad, xi2)
    expect(b3).toContain(stands.id)
    expect(b3).not.toContain(b2[4])
  })

  it('refuses injured players', () => {
    const { team, squad } = setup()
    const xi = currentLineup(team, squad)
    const out = squad.find(p => !xi.includes(p.id))!
    out.injured = 2
    expect(swapPlayers(team, squad, xi[5], out.id)).toBe(false)
  })

  it('an injury costs only that place, and he gets it back', () => {
    const { team, squad } = setup()
    const xi = currentLineup(team, squad)
    swapPlayers(team, squad, xi[1], xi[2])
    const mine = [...team.lineup]
    const hurt = squad.find(p => p.id === mine[4])!
    hurt.injured = 1
    const now = currentLineup(team, squad)
    expect(now.filter((id, i) => id !== mine[i]).length).toBe(1)
    expect(new Set(now).size).toBe(11)
    hurt.injured = 0
    expect(currentLineup(team, squad)).toEqual(mine)
  })

  it('a new formation keeps the chosen eleven', () => {
    const { team, squad } = setup()
    const xi = currentLineup(team, squad)
    swapPlayers(team, squad, xi[8], currentBench(team, squad, xi)[2])
    const chosen = new Set(team.lineup)
    for (const f of FORMATIONS) {
      changeFormation(team, squad, f)
      expect(new Set(currentLineup(team, squad))).toEqual(chosen)
    }
  })

  it('old saves get their eleven sorted into slots', () => {
    const { g, team, squad } = setup()
    const xi = currentLineup(team, squad)
    team.lineup = [...xi].reverse()
    delete team.bench
    migrate(g)
    expect(squad.find(p => p.id === team.lineup[0])!.pos).toBe('P')
    expect(new Set(team.lineup)).toEqual(new Set(xi))
  })
})

describe('during the match', () => {
  it('positions matter, move with substitutions and survive a formation change', () => {
    const { g, team } = setup()
    const players = lookup(g)
    const m = createMatch(0, team, g.teams.find(t => t.name === 'Milan')!, g.players)
    const side = m.sides[0]
    const before = powers(side, players)
    const at = (slot: number) => side.onPitch.find(id => side.slot[id] === slot)!
    const [back, striker] = [at(2), at(10)]
    moveTo(m, 0, back, 10)
    expect([at(2), at(10)]).toEqual([striker, back])
    const after = powers(side, players)
    expect(after.atk + after.def).toBeLessThan(before.atk + before.def)
    substitute(m, 0, back, side.bench[1], players)
    expect(side.slot[side.onPitch.find(id => side.slot[id] === 10)!]).toBe(10)
    // down to ten men: still one man per slot
    side.onPitch.pop()
    setFormation(m, 0, side.formation === '4-4-2' ? '4-5-1' : '4-4-2', players)
    expect(new Set(side.onPitch.map(id => side.slot[id])).size).toBe(10)
  })
})

describe('second roles', () => {
  it('come from the ratings and count on the pitch', () => {
    const { g } = setup()
    const p = g.players.find(x => x.name === 'Joshua Kimmich')!
    expect(p.role).toBe('CDC')
    expect(otherRoles(p)).toEqual(expect.arrayContaining(['TD', 'CC']))
    expect(fitBand(fitOf(p, 'TD'))).toBe('ok')
    expect(fitOf(p, 'TD')).toBeGreaterThan(roleFit('CDC', 'TD'))
    expect(fitOf(p, 'CDC')).toBe(1)
    expect(otherRoles({ ea: 0, role: 'ATT' })).toEqual([])
  })
})
