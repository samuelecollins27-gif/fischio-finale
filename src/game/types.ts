import type { LeagueId } from './leagues'

/** P portiere, D difensore, C centrocampista, A attaccante */
export type Pos = 'P' | 'D' | 'C' | 'A'

export interface Player {
  id: number
  name: string
  pos: Pos
  /** detailed role, e.g. DC, TS, COC, ATT */
  role: string
  age: number
  /** 1–99 */
  skill: number
  teamId: number
  /** k€ per week */
  salary: number
  /** k€ */
  value: number
  forSale: boolean
  /** matches still out */
  injured: number
  /** matches still banned */
  suspended: number
  /** yellow cards since last ban */
  yellows: number
  goals: number
  apps: number
}

export interface Team {
  id: number
  name: string
  short: string
  league: LeagueId
  /** 1 top flight (plays), 2 second tier (only a pool for promotion and the market) */
  tier: 1 | 2
  /** 1–99, drives squad level, crowd and money */
  rep: number
  colors: [string, string]
  /** k€ */
  budget: number
  /** average home crowd */
  fans: number
  formation: Formation
  /** 11 player ids when the manager picked them; empty means automatic */
  lineup: number[]
}

export type Formation = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '4-5-1' | '3-4-3'

export interface Fixture {
  league: LeagueId
  tier: 1 | 2
  round: number
  home: number
  away: number
  hg?: number
  ag?: number
}

export interface SeasonRecord {
  season: number
  /** champion of each division, keyed like 'ITA1', 'ENG2' */
  champions: Record<string, string>
  myTeam: string
  myLeague: LeagueId
  myTier: 1 | 2
  myPos: number
}

export interface Finance {
  gate: number
  wages: number
  transfers: number
  prizes: number
}

export interface Game {
  version: 2
  manager: string
  season: number
  /** next round to play, 0-based */
  round: number
  rounds: number
  myTeam: number
  teams: Team[]
  players: Player[]
  fixtures: Fixture[]
  news: { season: number; round: number; text: string }[]
  history: SeasonRecord[]
  finance: Finance
  offers: { playerId: number; teamId: number; amount: number }[]
  nextPlayerId: number
}
