import type { Friendly, Game } from './types'
import { int, pick, type Rng } from './rng'
import { createMatch, finalRatings, playToEnd, type MatchState } from './engine'
import { lookup, reportOf, TICKET } from './season'
import { news, seasonStarted } from './news'

/** Opponents by strength compared with my club: an easy start, one tough test, then a peer before the opener. */
const LEVELS = [-10, -4, 4, -1]

/** Arrange this summer's friendlies, against clubs from other divisions. */
export function planFriendlies(g: Game, rng: Rng): void {
  const me = g.teams[g.myTeam]
  const taken = new Set<number>()
  g.friendlies = LEVELS.map((gap, i) => {
    const near = g.teams
      .filter(t => t.id !== me.id && !taken.has(t.id) && !(t.league === me.league && t.tier === me.tier))
      .sort((a, b) => Math.abs(a.rep - me.rep - gap) - Math.abs(b.rep - me.rep - gap))
      .slice(0, 12)
    const opp = pick(rng, near).id
    taken.add(opp)
    return i % 2 ? { home: me.id, away: opp } : { home: opp, away: me.id }
  })
}

/** The friendly to play now; none once the season has kicked off. */
export const nextFriendly = (g: Game): Friendly | undefined =>
  g.round > 0 || seasonStarted(g) ? undefined : g.friendlies?.find(f => f.hg === undefined)

/** Call off the friendlies still to play and go straight to the season. */
export function skipFriendlies(g: Game): void {
  g.friendlies = g.friendlies?.filter(f => f.hg !== undefined)
}

export function startFriendly(g: Game): MatchState {
  const f = nextFriendly(g)!
  const m = createMatch(g.friendlies!.indexOf(f), g.teams[f.home], g.teams[f.away], g.players, g.myTeam)
  // everyone on the bench can come on
  for (const s of m.sides) s.subsLeft = s.bench.length
  return m
}

/**
 * Write the result. A friendly moves morale, legs and a little gate money; goals, cards, ratings
 * and the board's confidence are left alone, and so is the other club, whose summer isn't simulated.
 */
export function finishFriendly(g: Game, m: MatchState, rng: Rng): void {
  const players = lookup(g)
  if (!m.done) playToEnd(m, rng, players)
  const f = g.friendlies![m.fixture]
  f.hg = m.sides[0].goals
  f.ag = m.sides[1].goals
  const me = g.teams[g.myTeam]
  const side = m.sides[f.home === me.id ? 0 : 1], opp = m.sides[f.home === me.id ? 1 : 0]
  const res = Math.sign(side.goals - opp.goals)
  me.morale = Math.max(20, Math.min(95, me.morale + (res > 0 ? 3 : res < 0 ? -2 : 1)))
  g.lastReport = { ...reportOf(g, m, f.home, f.away, finalRatings(m, players)), friendly: true }

  // a light week follows: legs come back almost fresh
  for (const p of g.players) {
    if (p.teamId !== me.id) continue
    if (side.played.includes(p.id)) p.fitness = Math.round(side.cond[p.id])
    p.fitness = Math.min(100, Math.round(p.fitness + (100 - p.fitness) * 0.7 + 4))
    if (p.injured > 0) p.injured--
  }
  news(g, `Amichevole: ${g.teams[f.home].name}-${g.teams[f.away].name} ${f.hg}-${f.ag}`, 'staff', false)
  for (const id of side.injuredNow) {
    const p = players.get(id)!
    p.injured = int(rng, 1, 3)
    news(g, `${p.name} si fa male in amichevole: resterà fuori ${p.injured} ${p.injured === 1 ? 'partita' : 'partite'}`, 'medico')
  }
  if (f.home === me.id) {
    const gate = Math.round(me.fans * TICKET * 0.4)
    me.budget += gate
    g.finance.gate += gate
  }
}
