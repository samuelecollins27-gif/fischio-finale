import type { Fixture, Game, Player, Pos, Team } from './types'
import { int, shuffle, type Rng } from './rng'
import { createMatch, playToEnd, type Lookup, type MatchState } from './engine'
import { makePlayer, marketValue, MIN_AT, wageFor } from './players'
import { aiMarket } from './market'
import { news } from './news'

/** Double round robin (circle method) for each division, home/away alternating. */
export function makeFixtures(teams: Team[], rng: Rng): Fixture[] {
  const out: Fixture[] = []
  for (const div of [1, 2] as const) {
    const ids = shuffle(rng, teams.filter(t => t.div === div).map(t => t.id))
    const n = ids.length
    const half = n - 1
    for (let r = 0; r < half; r++) {
      for (let i = 0; i < n / 2; i++) {
        let home = ids[i], away = ids[n - 1 - i]
        if ((i === 0 && r % 2 === 1) || (i > 0 && i % 2 === 1)) [home, away] = [away, home]
        out.push({ div, round: r, home, away })
        out.push({ div, round: r + half, home: away, away: home })
      }
      ids.splice(1, 0, ids.pop()!)
    }
  }
  return out.sort((a, b) => a.round - b.round || a.div - b.div)
}

export interface Row {
  team: number
  p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number
  form: ('V' | 'N' | 'P')[]
}

export function standings(g: Game, div: 1 | 2): Row[] {
  const rows = new Map<number, Row>()
  for (const t of g.teams) if (t.div === div) rows.set(t.id, { team: t.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] })
  for (const f of g.fixtures) {
    if (f.div !== div || f.hg === undefined || f.ag === undefined) continue
    const h = rows.get(f.home)!, a = rows.get(f.away)!
    h.p++; a.p++
    h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg
    if (f.hg > f.ag) { h.w++; h.pts += 3; a.l++; h.form.push('V'); a.form.push('P') }
    else if (f.hg < f.ag) { a.w++; a.pts += 3; h.l++; h.form.push('P'); a.form.push('V') }
    else { h.d++; a.d++; h.pts++; a.pts++; h.form.push('N'); a.form.push('N') }
  }
  const name = (id: number) => g.teams[id].name
  return [...rows.values()].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || name(x.team).localeCompare(name(y.team)))
}

export const lookup = (g: Game): Lookup => new Map(g.players.map(p => [p.id, p]))

/** Fixture indexes of the round about to be played. */
export const roundFixtures = (g: Game, round = g.round) =>
  g.fixtures.map((f, i) => [f, i] as const).filter(([f]) => f.round === round).map(([, i]) => i)

export function startRound(g: Game): MatchState[] {
  return roundFixtures(g).map(i => {
    const f = g.fixtures[i]
    return createMatch(i, g.teams[f.home], g.teams[f.away], g.players)
  })
}

const TICKET = 0.012 // k€ per spectator
const TV: Record<1 | 2, number> = { 1: 60, 2: 20 }

/** Write the results of a finished round into the game, then run the week: money, market, recovery. */
export function finishRound(g: Game, matches: MatchState[], rng: Rng): void {
  const players = lookup(g)
  for (const m of matches) {
    if (!m.done) playToEnd(m, rng, players)
    const f = g.fixtures[m.fixture]
    f.hg = m.sides[0].goals
    f.ag = m.sides[1].goals
  }
  // recovery first, so this round's bans and injuries count from the next match
  for (const p of g.players) {
    if (p.injured > 0) p.injured--
    if (p.suspended > 0) p.suspended--
  }
  for (const m of matches) {
    for (const side of m.sides) {
      for (const id of side.played) players.get(id)!.apps++
      for (const id of side.booked) {
        const p = players.get(id)!
        if (side.sentOff.includes(id)) continue
        p.yellows++
        if (p.yellows >= 5) { p.yellows = 0; p.suspended = 1; if (p.teamId === g.myTeam) news(g, `${p.name} (${g.teams[p.teamId].short}) squalificato per diffida`) }
      }
      for (const id of side.sentOff) {
        const p = players.get(id)!
        p.suspended = Math.max(p.suspended, 1 + (rng() < 0.4 ? 1 : 0))
      }
      for (const id of side.injuredNow) {
        const p = players.get(id)!
        p.injured = int(rng, 1, 5)
        if (p.teamId === g.myTeam) news(g, `${p.name} si è infortunato: fuori ${p.injured} ${p.injured === 1 ? 'giornata' : 'giornate'}`)
      }
    }
    for (const e of m.events) if (e.kind === 'goal') players.get(e.player)!.goals++
  }

  // money
  for (const m of matches) {
    const f = g.fixtures[m.fixture]
    const home = g.teams[f.home]
    const gate = Math.round(home.fans * TICKET * (0.8 + rng() * 0.4))
    home.budget += gate
    if (home.id === g.myTeam) g.finance.gate += gate
  }
  for (const t of g.teams) {
    const wages = g.players.filter(p => p.teamId === t.id).reduce((s, p) => s + p.salary, 0)
    t.budget += TV[t.div] - wages
    if (t.id === g.myTeam) { g.finance.wages += wages; g.finance.gate += TV[t.div] }
  }

  aiMarket(g, rng)
  g.round++
}

export const seasonOver = (g: Game) => g.round >= g.rounds

/** Prizes, promotions, ageing, retirements and the new calendar. */
export function endSeason(g: Game, rng: Rng): void {
  const t1 = standings(g, 1), t2 = standings(g, 2)
  const me = g.teams[g.myTeam]
  const myTable = me.div === 1 ? t1 : t2
  g.history.push({
    season: g.season, champion1: g.teams[t1[0].team].name, champion2: g.teams[t2[0].team].name,
    myTeam: me.name, myDiv: me.div, myPos: myTable.findIndex(r => r.team === me.id) + 1,
  })
  const n = t1.length
  t1.forEach((r, i) => { const prize = 300 + (n - 1 - i) * 130; g.teams[r.team].budget += prize; if (r.team === g.myTeam) g.finance.prizes += prize })
  t2.forEach((r, i) => { const prize = 100 + (n - 1 - i) * 50; g.teams[r.team].budget += prize; if (r.team === g.myTeam) g.finance.prizes += prize })

  const down = t1.slice(-2).map(r => r.team), up = t2.slice(0, 2).map(r => r.team)
  for (const id of down) g.teams[id].div = 2
  for (const id of up) g.teams[id].div = 1
  if (up.includes(g.myTeam)) news(g, `Promossi in Prima Divisione!`)
  if (down.includes(g.myTeam)) news(g, `Retrocessi in Seconda Divisione.`)
  if (t1[0].team === g.myTeam) news(g, `Campioni di Prima Divisione!`)
  // crowds follow the division
  for (const id of up) g.teams[id].fans = Math.round(g.teams[id].fans * 1.6 / 100) * 100
  for (const id of down) g.teams[id].fans = Math.round(g.teams[id].fans * 0.65 / 100) * 100

  // ageing and development
  const retired: Player[] = []
  for (const p of g.players) {
    p.age++
    const delta = p.age <= 21 ? int(rng, 1, 6) : p.age <= 25 ? int(rng, 0, 4) : p.age <= 29 ? int(rng, -2, 2) : p.age <= 32 ? int(rng, -4, 0) : int(rng, -6, -1)
    p.skill = Math.max(20, Math.min(97, p.skill + delta))
    p.value = marketValue(p.skill, p.age)
    p.salary = Math.max(p.salary, wageFor(p.value))
    p.goals = 0; p.apps = 0; p.yellows = 0; p.injured = 0; p.suspended = 0
    if (p.age >= 34 && rng() < 0.35 + (p.age - 34) * 0.25) retired.push(p)
  }
  const gone = new Set(retired.map(p => p.id))
  g.players = g.players.filter(p => !gone.has(p.id))
  const mine = retired.filter(p => p.teamId === g.myTeam)
  if (mine.length) news(g, `Si ritirano: ${mine.map(p => p.name).join(', ')}`)

  // youth fill squads back up
  for (const t of g.teams) fillSquad(g, t, rng)

  g.fixtures = makeFixtures(g.teams, rng)
  g.season++
  g.round = 0
  g.finance = { gate: 0, wages: 0, transfers: 0, prizes: 0 }
  for (const t of g.teams) t.lineup = []
  news(g, `Inizia la stagione ${g.season}`)
}

/** Top a squad up with youngsters so every role keeps its minimum. */
export function fillSquad(g: Game, t: Team, rng: Rng) {
  const squad = g.players.filter(p => p.teamId === t.id)
  const level = squad.length ? squad.reduce((s, p) => s + p.skill, 0) / squad.length - 8 : (t.div === 1 ? 62 : 48)
  for (const pos of ['P', 'D', 'C', 'A'] as Pos[]) {
    let have = squad.filter(p => p.pos === pos).length
    const want = Math.max(MIN_AT[pos], pos === 'P' ? 2 : MIN_AT[pos] + 1)
    while (have < want) {
      const p = makePlayer(rng, g.nextPlayerId++, t.id, pos, level, int(rng, 17, 19))
      g.players.push(p)
      have++
      if (t.id === g.myTeam) news(g, `Dal vivaio arriva ${p.name} (${pos}, ${p.skill})`)
    }
  }
}
