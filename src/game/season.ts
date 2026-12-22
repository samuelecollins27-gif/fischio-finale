import type { Fixture, Game, MatchReport, Objective, Player, Pos, Team } from './types'
import { int, shuffle, type Rng } from './rng'
import { createMatch, finalRatings, playToEnd, possession, type Lookup, type MatchState } from './engine'
import { fansFor, makePlayer, marketValue, MIN_AT, teamRating, wageFor } from './players'
import { closeContracts, ensureMarket, FREE, wageBill } from './market'
import { aiMarket } from './aimarket'
import { news } from './news'
import { planFriendlies } from './friendlies'
import { LEAGUES, leagueOf, type LeagueId } from './leagues'

/** Matchdays in a season: the 24-club Championship needs 46, smaller divisions rest on some. */
export const ROUNDS = 46

export interface Division { league: LeagueId; tier: 1 | 2 }
export const DIVISIONS: Division[] = LEAGUES.flatMap(l => [{ league: l.id, tier: 1 as const }, { league: l.id, tier: 2 as const }])
export const divName = (d: Division) => d.tier === 1 ? leagueOf(d.league).name : leagueOf(d.league).lower
export const divKey = (d: Division) => `${d.league}${d.tier}`

export const seasonLabel = (year: number) => `${year}-${String((year + 1) % 100).padStart(2, '0')}`

/** Double round robin (circle method) per league, spread over the season's matchdays. */
export function makeFixtures(teams: Team[], rng: Rng): Fixture[] {
  const out: Fixture[] = []
  for (const d of DIVISIONS) {
    const ids = shuffle(rng, teams.filter(t => t.league === d.league && t.tier === d.tier).map(t => t.id))
    if (ids.length % 2) ids.push(-1)
    const n = ids.length
    const half = n - 1
    const total = half * 2
    const slot = (r: number) => Math.floor((r * ROUNDS) / total)
    for (let r = 0; r < half; r++) {
      for (let i = 0; i < n / 2; i++) {
        let home = ids[i], away = ids[n - 1 - i]
        if ((i === 0 && r % 2 === 1) || (i > 0 && i % 2 === 1)) [home, away] = [away, home]
        if (home < 0 || away < 0) continue
        out.push({ league: d.league, tier: d.tier, round: slot(r), home, away })
        out.push({ league: d.league, tier: d.tier, round: slot(r + half), home: away, away: home })
      }
      ids.splice(1, 0, ids.pop()!)
    }
  }
  return out.sort((a, b) => a.round - b.round || a.league.localeCompare(b.league) || a.tier - b.tier)
}

export interface Row {
  team: number
  p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number
  form: ('V' | 'N' | 'P')[]
}

export function standings(g: Game, league: LeagueId, tier: 1 | 2 = 1): Row[] {
  const rows = new Map<number, Row>()
  for (const t of g.teams) if (t.league === league && t.tier === tier) rows.set(t.id, { team: t.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] })
  for (const f of g.fixtures) {
    if (f.league !== league || f.tier !== tier || f.hg === undefined || f.ag === undefined) continue
    const h = rows.get(f.home), a = rows.get(f.away)
    if (!h || !a) continue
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

/** Fixture indexes of a matchday. */
export const roundFixtures = (g: Game, round = g.round) =>
  g.fixtures.map((f, i) => [f, i] as const).filter(([f]) => f.round === round).map(([, i]) => i)

export function startRound(g: Game): MatchState[] {
  return roundFixtures(g).map(i => {
    const f = g.fixtures[i]
    return createMatch(i, g.teams[f.home], g.teams[f.away], g.players, g.myTeam)
  })
}

/** Strength of a club's best eleven. */
export const strength = (g: Game, teamId: number) => teamRating(g.players.filter(p => p.teamId === teamId), g.teams[teamId].formation)

/** What the board expects, from where the squad ranks in its division. */
export function objectiveFor(g: Game, teamId: number): Objective {
  const t = g.teams[teamId]
  const l = leagueOf(t.league)
  const div = g.teams.filter(x => x.league === t.league && x.tier === t.tier)
    .map(x => ({ x, s: strength(g, x.id) + x.rep / 100 }))
    .sort((a, b) => b.s - a.s).map(e => e.x)
  const rank = div.indexOf(t) + 1, n = div.length
  if (t.tier === 1) {
    if (rank === 1) return { label: t.league === 'ITA' ? 'Vincere lo scudetto' : `Vincere la ${l.name}`, target: 1 }
    if (rank <= 4) return { label: 'Qualificarsi alla Champions League', target: 4 }
    if (rank <= 7) return { label: 'Andare in Europa', target: 7 }
    if (rank <= n - 6) { const target = Math.min(n - l.relegated - 2, rank + 3); return { label: `Chiudere entro il ${target}° posto`, target } }
    return { label: 'Salvarsi', target: n - l.relegated }
  }
  if (rank <= l.relegated) return { label: 'Tornare subito su: promozione', target: l.relegated }
  if (rank <= 8) return { label: 'Giocarsi la promozione', target: 8 }
  return { label: 'Salvarsi con tranquillità', target: n - 5 }
}

/** Points a club is expected to take from a match, from the strength gap. */
function expectedPoints(g: Game, me: number, opp: number, home: boolean) {
  const d = strength(g, me) - strength(g, opp)
  return Math.max(0.3, Math.min(2.6, 1.35 + d * 0.12 + (home ? 0.2 : -0.2)))
}

/** Does my club play on this matchday? (18-club leagues rest on some.) */
export const myFixture = (g: Game, round = g.round) =>
  g.fixtures.find(f => f.round === round && (f.home === g.myTeam || f.away === g.myTeam))

export const TICKET = 0.04 // k€ per spectator
/** Sponsors and other income per matchday, k€, grows with the club's stature. */
export const commercial = (t: Team) => Math.round((t.tier === 1 ? 1 : 0.5) * 60 * Math.pow(1.2, t.rep - 65))

/** What the post-match page needs to remember of a match. */
export function reportOf(g: Game, m: MatchState, home: number, away: number, ratings: MatchReport['ratings']): MatchReport {
  const [ph, pa] = possession(m)
  const stats = (s: 0 | 1, poss: number) => ({ ...m.sides[s].stats, poss, xg: Math.round(m.sides[s].stats.xg * 100) / 100 })
  return {
    season: g.season, round: g.round, home, away, hg: m.sides[0].goals, ag: m.sides[1].goals,
    events: m.events.map(e => ({ ...e })),
    stats: [stats(0, ph), stats(1, pa)],
    ratings, momentum: m.momentum.map(x => Math.round(x * 100) / 100),
  }
}

/** Write the results of a played matchday into the game, then run the week: money, market, recovery. */
export function finishRound(g: Game, matches: MatchState[], rng: Rng): void {
  const players = lookup(g)
  for (const m of matches) {
    if (!m.done) playToEnd(m, rng, players)
    const f = g.fixtures[m.fixture]
    f.hg = m.sides[0].goals
    f.ag = m.sides[1].goals
    // morale moves with the result
    for (const s of [0, 1] as const) {
      const t = g.teams[m.sides[s].teamId]
      const d = Math.sign(m.sides[s].goals - m.sides[1 - s].goals)
      t.morale = Math.max(20, Math.min(95, Math.round(t.morale + (d > 0 ? 7 : d < 0 ? -7 : 1) + (60 - t.morale) * 0.1)))
      // AI clubs go back to their usual approach
      if (t.id !== g.myTeam) t.mentality = 'equilibrata'
    }
    const ratings = finalRatings(m, players)
    for (const [id, r] of ratings) {
      const p = players.get(id)!
      p.rSum += r; p.rN++
      p.last.push(r)
      if (p.last.length > 5) p.last.shift()
    }
    for (const side of m.sides) for (const id of Object.keys(side.cond)) {
      const p = players.get(Number(id))
      if (p && side.played.includes(p.id)) p.fitness = Math.round(side.cond[p.id])
    }
    if (f.home === g.myTeam || f.away === g.myTeam) {
      const mine = f.home === g.myTeam ? 0 : 1
      const pts = Math.sign(m.sides[mine].goals - m.sides[1 - mine].goals)
      const got = pts > 0 ? 3 : pts === 0 ? 1 : 0
      const exp = expectedPoints(g, g.myTeam, m.sides[1 - mine].teamId, mine === 0)
      g.board = Math.max(0, Math.min(100, Math.round(g.board + (got - exp) * 3.5)))
      g.lastReport = reportOf(g, m, f.home, f.away, ratings)
    }
  }
  // a week of rest: tired legs recover most of the way
  for (const p of g.players) p.fitness = Math.min(100, Math.round(p.fitness + (100 - p.fitness) * 0.45 + 4))
  const playing = new Set(matches.flatMap(m => m.sides.map(s => s.teamId)))
  // recovery first, so this round's bans and injuries count from the next match;
  // bans are served only by clubs that played
  for (const p of g.players) {
    if (p.injured > 0) p.injured--
    if (p.suspended > 0 && playing.has(p.teamId)) p.suspended--
  }
  for (const m of matches) {
    for (const side of m.sides) {
      for (const id of side.played) players.get(id)!.apps++
      for (const id of side.booked) {
        const p = players.get(id)!
        if (side.sentOff.includes(id)) continue
        p.yellows++
        if (p.yellows >= 5) { p.yellows = 0; p.suspended = 1; if (p.teamId === g.myTeam) news(g, `${p.name} era diffidato: salta la prossima partita`, 'staff') }
      }
      for (const id of side.sentOff) {
        const p = players.get(id)!
        p.suspended = Math.max(p.suspended, 1 + (rng() < 0.4 ? 1 : 0))
        if (p.teamId === g.myTeam) news(g, `Espulso ${p.name}: il giudice sportivo lo ferma per ${p.suspended} ${p.suspended === 1 ? 'giornata' : 'giornate'}`, 'staff')
      }
      for (const id of side.injuredNow) {
        const p = players.get(id)!
        p.injured = rng() < 0.15 ? int(rng, 5, 10) : int(rng, 1, 4)
        if (p.teamId === g.myTeam) news(g, `${p.name}: ${p.injured >= 5 ? 'lesione muscolare' : p.injured >= 3 ? 'stiramento' : 'affaticamento'}, resterà fuori ${p.injured} ${p.injured === 1 ? 'giornata' : 'giornate'}`, 'medico')
      }
    }
    for (const e of m.events) if (e.kind === 'goal') {
      players.get(e.player)!.goals++
      if (e.other !== undefined) players.get(e.other)!.assists++
    }
  }

  // money: gate for home sides, TV and sponsors for everyone, wages for everyone
  for (const m of matches) {
    const home = g.teams[g.fixtures[m.fixture].home]
    const gate = Math.round(home.fans * TICKET * (0.85 + rng() * 0.3))
    home.budget += gate
    if (home.id === g.myTeam) g.finance.gate += gate
  }
  const wages = wageBill(g)
  for (const t of g.teams) {
    const income = (t.tier === 1 ? leagueOf(t.league).tv : 200) + commercial(t)
    const w = wages.get(t.id) ?? 0
    t.budget += income - w
    if (t.id === g.myTeam) { g.finance.wages += w; g.finance.gate += income }
  }

  aiMarket(g, rng)
  g.round++
}

export const seasonOver = (g: Game) => g.round >= g.rounds

/** Prizes, promotions, ageing, retirements and the new calendar. */
export function endSeason(g: Game, rng: Rng): void {
  const me = g.teams[g.myTeam]
  const tables = new Map(DIVISIONS.map(d => [divKey(d), standings(g, d.league, d.tier)]))
  const myTable = tables.get(divKey(me))!
  g.history.push({
    season: g.season,
    champions: Object.fromEntries(DIVISIONS.map(d => [divKey(d), g.teams[tables.get(divKey(d))![0].team].name])),
    myTeam: me.name, myLeague: me.league, myTier: me.tier,
    myPos: myTable.findIndex(r => r.team === me.id) + 1,
  })
  const myPos = myTable.findIndex(r => r.team === me.id) + 1
  const met = myPos <= g.objective.target
  g.board = Math.max(5, Math.min(100, g.board + (met ? 20 : -25)))
  news(g, met ? `La società è soddisfatta: obiettivo "${g.objective.label}" raggiunto (${myPos}° posto).` : `Obiettivo "${g.objective.label}" mancato: ${myPos}° posto. La società si aspetta di più.`, 'club')

  for (const l of LEAGUES) {
    const top = tables.get(`${l.id}1`)!, low = tables.get(`${l.id}2`)!
    // prize money: the champions get the TV money of a dozen matchdays
    for (const [t, tv] of [[top, l.tv], [low, 150]] as const) {
      t.forEach((r, i) => {
        const prize = Math.round(tv * 12 * (t.length - i) / t.length)
        g.teams[r.team].budget += prize
        if (r.team === g.myTeam) g.finance.prizes += prize
      })
    }
    const down = top.slice(-l.relegated).map(r => g.teams[r.team])
    const up = low.slice(0, l.relegated).map(r => g.teams[r.team])
    for (const x of down) { x.tier = 2; x.fans = fansFor(x.rep, 2) }
    for (const x of up) { x.tier = 1; x.fans = fansFor(x.rep, 1) }
    if (top[0].team === g.myTeam) news(g, `Campioni di ${l.name}!`, 'club')
    if (low[0].team === g.myTeam) news(g, `Campioni di ${l.lower}!`, 'club')
    if (down.includes(me)) news(g, `Retrocessi in ${l.lower}.`, 'club')
    if (up.includes(me)) news(g, `Promossi in ${l.name}!`, 'club')
    news(g, `${l.name}: campione ${g.teams[top[0].team].name}. Salgono ${up.map(x => x.name).join(', ')}; scendono ${down.map(x => x.name).join(', ')}.`, 'lega', l.id === me.league)
  }

  // loans end and contracts run out before the summer window opens
  closeContracts(g, rng)

  // ageing and development
  const retired: Player[] = []
  for (const p of g.players) {
    p.age++
    const delta = p.age <= 21 ? int(rng, 0, 5) : p.age <= 24 ? int(rng, -1, 3) : p.age <= 29 ? int(rng, -2, 1) : p.age <= 32 ? int(rng, -3, 0) : int(rng, -5, -1)
    p.skill = Math.max(30, Math.min(95, p.skill + delta))
    p.value = marketValue(p.skill, p.age)
    // elsewhere wages follow value slowly, as contracts get renewed; mine change only when I renew them
    if (p.teamId !== g.myTeam) p.salary = Math.max(1, Math.round(p.salary * 0.8 + wageFor(p.value) * 0.2))
    p.goals = 0; p.assists = 0; p.apps = 0; p.yellows = 0; p.injured = 0; p.suspended = 0
    p.fitness = 100; p.rSum = 0; p.rN = 0; p.last = []
    if (p.age >= 34 && rng() < 0.3 + (p.age - 34) * 0.2 + (p.teamId === FREE ? 0.4 : 0)) retired.push(p)
  }
  const gone = new Set(retired.map(p => p.id))
  g.players = g.players.filter(p => !gone.has(p.id))
  const mine = retired.filter(p => p.teamId === g.myTeam)
  if (mine.length) news(g, `Si ritirano: ${mine.map(p => p.name).join(', ')}`, 'club')

  for (const t of g.teams) {
    t.rep = Math.round((t.rep * 2 + squadRep(g, t)) / 3)
    fillSquad(g, t, rng)
  }

  g.fixtures = makeFixtures(g.teams, rng)
  g.season++
  g.round = 0
  g.finance = { gate: 0, wages: 0, transfers: 0, prizes: 0 }
  g.offers = []
  g.talks = []
  ensureMarket(g)
  for (const t of g.teams) { t.lineup = []; t.bench = []; t.morale = 60 }
  g.objective = objectiveFor(g, g.myTeam)
  g.lastReport = null
  news(g, `Inizia la stagione ${seasonLabel(g.season)}. Obiettivo della società: ${g.objective.label.toLowerCase()}.`, 'club')
  planFriendlies(g, rng)
}

function squadRep(g: Game, t: Team) {
  const s = g.players.filter(p => p.teamId === t.id).map(p => p.skill).sort((a, b) => b - a).slice(0, 16)
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : t.rep
}

/** Top a squad up with youngsters so every role keeps its minimum and there are at least 20 players. */
export function fillSquad(g: Game, t: Team, rng: Rng) {
  const squad = g.players.filter(p => p.teamId === t.id)
  const level = t.rep - 10
  const want: Record<Pos, number> = { P: 2, D: MIN_AT.D + 2, C: MIN_AT.C + 2, A: MIN_AT.A + 1 }
  const have = (pos: Pos) => squad.filter(p => p.pos === pos).length
  let total = squad.length
  for (const pos of ['P', 'D', 'C', 'A', 'D', 'C', 'A', 'C', 'D', 'C'] as Pos[]) {
    let n = have(pos)
    const target = Math.max(want[pos], total < 20 ? n + 1 : 0)
    while (n < target) {
      total++
      const p = makePlayer(rng, g.nextPlayerId++, t, pos, level, int(rng, 17, 19))
      g.players.push(p)
      squad.push(p)
      n++
      if (t.id === g.myTeam) news(g, `Dal vivaio arriva ${p.name} (${p.role}, ${p.skill})`, 'staff')
    }
  }
}

