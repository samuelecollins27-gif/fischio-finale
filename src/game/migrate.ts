import type { Game } from './types'
import { addClub, CLUBS, startCoefficients } from './generate'
import { fillSquad, makeFixtures, objectiveFor } from './season'
import { advanceCups, aggregate, startCups } from './cups'
import { LEAGUE_ROUNDS, leagueSlot, ROUNDS, SLOTS } from './calendar'
import { isMajor } from './leagues'
import { bestFormation } from './players'
import { quickPlay, squads } from './quick'
import { ensureMarket } from './market'
import { linkFaces } from './faces'
import { pickEleven } from './tactics'
import { planFriendlies } from './friendlies'
import { seasonStarted } from './news'
import { seeded } from './rng'

/** Bring a save from an older version up to date, or null if it can't be read. */
export function migrate(raw: unknown): Game | null {
  const g = raw as Game & { version: number }
  if (!g || typeof g !== 'object' || !Array.isArray(g.teams) || !Array.isArray(g.players)) return null
  if (g.version === 4) return linkFaces(slotted(g))
  if (g.version === 3) return linkFaces(widened(slotted(g)))
  if (g.version !== 2) return null
  // version 2: clubs were created in the data file's order, so the index names the crest
  for (const t of g.teams) {
    t.ea = CLUBS[t.id]?.ea ?? 0
    t.mentality = 'equilibrata'
    t.morale = 60
  }
  for (const p of g.players) {
    Object.assign(p, { assists: 0, fitness: 100, rSum: 0, rN: 0, last: [] })
    // the first import added 1900 to birth years that already had four digits
    if (p.age < 0) p.age += 1900
  }
  const v3 = g as Game
  ;(v3 as { version: number }).version = 3
  v3.id = `c${Date.now().toString(36)}`
  v3.created = Date.now()
  v3.objective = v3.myTeam >= 0 ? objectiveFor(v3, v3.myTeam) : { label: '', target: 99 }
  v3.board = 60
  v3.lastReport = null
  return linkFaces(widened(slotted(v3)))
}

/** Lineups used to be a plain list of eleven, and there were no contracts: put each player in the slot that suits him. */
function slotted(g: Game): Game {
  for (const t of g.teams) {
    if (t.bench) continue
    t.bench = []
    if (t.lineup.length) t.lineup = pickEleven(g.players.filter(p => t.lineup.includes(p.id) && p.teamId === t.id), t.formation)
  }
  ensureMarket(g)
  if (!g.friendlies && g.myTeam >= 0 && g.round === 0 && !seasonStarted(g)) planFriendlies(g, seeded(g.season + g.myTeam))
  return g
}

/**
 * Version 3 knew ten divisions and no cups. The other European leagues join, and what they and the cups would have
 * played so far this season gets a quick result, so the career goes on from where it was.
 */
function widened(old: Game): Game {
  const g = old
  const rng = Math.random
  const seen = g.round
  g.version = 4
  for (const f of g.fixtures) f.round = leagueSlot(f.round)
  for (const n of g.news) if (n.season === g.season && n.round < LEAGUE_ROUNDS) n.round = leagueSlot(n.round)
  if (g.lastReport && g.lastReport.round < LEAGUE_ROUNDS) g.lastReport.round = leagueSlot(g.lastReport.round)
  g.rounds = ROUNDS
  g.coeff = startCoefficients()
  g.euroPoints = {}
  const known = new Set(g.teams.map(t => t.ea))
  const added = CLUBS.filter(c => !isMajor(c.league) && !known.has(c.ea)).map(c => addClub(g, c, g.season))
  const bySquad = squads(g)
  for (const t of added) { fillSquad(g, t, rng, bySquad[t.id]); t.formation = bestFormation(bySquad[t.id]) }
  ensureMarket(g)
  g.fixtures.push(...makeFixtures(added, rng))
  g.fixtures.sort((a, b) => a.round - b.round)
  const news = g.news
  g.news = []
  startCups(g, rng)
  // catch up quietly: nobody's season totals change for matches invented after the fact
  const target = seen >= LEAGUE_ROUNDS ? ROUNDS : seen === 0 ? 0 : leagueSlot(seen)
  const totals = g.players.map(p => [p.goals, p.assists, p.apps, p.rSum, p.rN, p.last.slice()] as const)
  const budgets = g.teams.map(t => t.budget), prizes = g.finance.prizes, board = g.board
  const isNew = new Set(added.map(t => t.id))
  for (g.round = 0; g.round < target; g.round++) {
    for (const f of [...g.fixtures]) if (f.round === g.round && f.hg === undefined) quickPlay(g, f, bySquad, rng, aggregate(g, f))
    if (SLOTS[g.round].kind !== 'league') advanceCups(g, rng)
  }
  g.players.forEach((p, i) => { if (!isNew.has(p.teamId)) [p.goals, p.assists, p.apps, p.rSum, p.rN] = totals[i] })
  g.players.forEach((p, i) => { if (!isNew.has(p.teamId)) p.last = totals[i][5] })
  g.teams.forEach((t, i) => { t.budget = budgets[i] })
  g.finance.prizes = prizes
  g.board = board
  g.news = [{ season: g.season, round: g.round, kind: 'lega', unread: true, text: `Novità: arrivano le coppe nazionali, Champions, Europa e Conference League e le prime divisioni di tutta Europa.${target ? ' I turni di coppa già passati sono stati giocati in automatico.' : ''}` }, ...news].slice(0, 120) as Game['news']
  return g
}
