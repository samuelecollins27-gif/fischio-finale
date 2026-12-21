import type { Game, Player, Pos, Team } from './types'
import { int, pick, seeded, shuffle } from './rng'
import { COLORS, PREFIX, SUFFIX, TOWNS } from './names'
import { makePlayer, SQUAD_SHAPE } from './players'
import { makeFixtures } from './season'

export const TEAMS_PER_DIV = 12

export function newGame(seed: number, manager = 'Mister'): Game {
  const rng = seeded(seed)
  const towns = shuffle(rng, [...TOWNS])
  const teams: Team[] = []
  const players: Player[] = []
  let pid = 1
  for (let i = 0; i < TEAMS_PER_DIV * 2; i++) {
    const div = i < TEAMS_PER_DIV ? 1 : 2
    const town = towns[i]
    const pre = pick(rng, PREFIX)
    const suf = pre ? '' : pick(rng, SUFFIX)
    const name = [pre, town, suf].filter(Boolean).join(' ')
    // strength spread inside each division
    const rankInDiv = i % TEAMS_PER_DIV
    const level = (div === 1 ? 71 : 63) - rankInDiv * 0.8 + (rng() - 0.5) * 4
    const team: Team = {
      id: i, name, short: town.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), div,
      colors: COLORS[i % COLORS.length],
      budget: Math.round((div === 1 ? 6000 : 1800) * (1 + (TEAMS_PER_DIV - rankInDiv) / TEAMS_PER_DIV) / 100) * 100,
      fans: Math.round((div === 1 ? 18000 : 6000) * (0.7 + rng() * 0.8) / 100) * 100,
      formation: pick(rng, ['4-4-2', '4-3-3', '4-4-2', '3-5-2', '4-5-1'] as const),
      lineup: [],
    }
    teams.push(team)
    for (const pos of ['P', 'D', 'C', 'A'] as Pos[]) {
      for (let k = 0; k < SQUAD_SHAPE[pos]; k++) players.push(makePlayer(rng, pid++, team.id, pos, level))
    }
  }
  // a few players on the transfer list from day one
  for (const p of players) if (rng() < 0.12) p.forSale = true
  const fixtures = makeFixtures(teams, rng)
  return {
    version: 1, manager, season: 1, round: 0, rounds: (TEAMS_PER_DIV - 1) * 2,
    myTeam: -1, teams, players, fixtures, news: [], history: [],
    finance: { gate: 0, wages: 0, transfers: 0, prizes: 0 }, offers: [], nextPlayerId: pid,
  }
}

export const randomSeed = () => int(Math.random, 1, 2 ** 31)
