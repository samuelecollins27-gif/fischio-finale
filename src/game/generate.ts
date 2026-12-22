import type { Game, Player, Pos, Team } from './types'
import { int, seeded } from './rng'
import type { LeagueId } from './leagues'
import { bestFormation, budgetFor, fansFor, marketValue, wageFor } from './players'
import { fillSquad, makeFixtures, ROUNDS } from './season'
import { ensureMarket } from './market'
import data from '../data/fc27.json'

interface ClubData { ea: number; name: string; short: string; league: LeagueId; tier: 1 | 2; colors: [string, string]; players: [string, number, string, number, number?][] }
export const CLUBS = (data as unknown as { clubs: ClubData[] }).clubs
export const DATA_SOURCE = (data as { source: string }).source

/** EA position -> game role and the Italian abbreviation shown in the squad */
export const ROLE: Record<string, [Pos, string]> = {
  GK: ['P', 'POR'], CB: ['D', 'DC'], RB: ['D', 'TD'], LB: ['D', 'TS'],
  CDM: ['C', 'CDC'], CM: ['C', 'CC'], CAM: ['C', 'COC'], RM: ['C', 'ED'], LM: ['C', 'ES'],
  RW: ['A', 'AD'], LW: ['A', 'AS'], ST: ['A', 'ATT'],
}

export const FIRST_SEASON_YEAR = 2026

/** Club strength: average of its best sixteen. */
export function repOf(skills: number[]): number {
  const top = [...skills].sort((a, b) => b - a).slice(0, 16)
  return top.length ? Math.round(top.reduce((s, x) => s + x, 0) / top.length) : 50
}

export function newGame(seed: number, manager = 'Mister'): Game {
  const rng = seeded(seed)
  const teams: Team[] = []
  const players: Player[] = []
  let pid = 1
  for (const c of CLUBS) {
    const rep = repOf(c.players.map(p => p[1]))
    const team: Team = {
      id: teams.length, ea: c.ea, name: c.name, short: c.short, league: c.league, tier: c.tier, rep, colors: c.colors,
      budget: budgetFor(rep), fans: fansFor(rep, c.tier),
      formation: '4-4-2', mentality: 'equilibrata', morale: 60,
      lineup: [], bench: [],
    }
    teams.push(team)
    for (const [name, skill, eaPos, born, ea] of c.players) {
      const [pos, role] = ROLE[eaPos] ?? ['C', 'CC']
      const age = FIRST_SEASON_YEAR - born
      const value = marketValue(skill, age)
      players.push({
        id: pid++, ea: ea ?? 0, name, pos, role, age, skill, teamId: team.id, value, salary: wageFor(value),
        forSale: false, injured: 0, suspended: 0, yellows: 0, goals: 0, apps: 0,
        assists: 0, fitness: 100, rSum: 0, rN: 0, last: [], until: 0,
      })
    }
  }
  // a few players on the transfer list from day one
  for (const p of players) if (rng() < 0.08) p.forSale = true
  const g: Game = {
    version: 3, id: `c${seed.toString(36)}${Date.now().toString(36)}`, created: Date.now(), manager, season: FIRST_SEASON_YEAR, round: 0, rounds: ROUNDS,
    myTeam: -1, teams, players, fixtures: makeFixtures(teams, rng), news: [], history: [],
    finance: { gate: 0, wages: 0, transfers: 0, prizes: 0 }, offers: [], talks: [], watch: [], nextPlayerId: pid,
    objective: { label: '', target: 99 }, board: 60, lastReport: null,
  }
  // some second-tier squads are short in the ratings database: youngsters fill them up
  for (const t of teams) {
    fillSquad(g, t, rng)
    t.formation = bestFormation(players.filter(p => p.teamId === t.id))
  }
  ensureMarket(g)
  return g
}

export const randomSeed = () => int(Math.random, 1, 2 ** 31)
