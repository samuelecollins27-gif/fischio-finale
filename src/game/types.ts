import type { LeagueId } from './leagues'

/** P portiere, D difensore, C centrocampista, A attaccante */
export type Pos = 'P' | 'D' | 'C' | 'A'

export interface Player {
  id: number
  /** EA SPORTS FC player id, names the portrait; 0 for players the game invents */
  ea?: number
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
  assists: number
  apps: number
  /** 0–100, drains in matches and recovers during the week */
  fitness: number
  /** season match ratings: sum and count, and the last five (newest last) */
  rSum: number
  rN: number
  last: number[]
}

export type Mentality = 'difensiva' | 'equilibrata' | 'offensiva'

/** How high the side hunts the ball. */
export type Pressing = 'basso' | 'medio' | 'alto'

export interface Team {
  id: number
  /** EA SPORTS FC team id, names the crest in public/crests */
  ea: number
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
  mentality: Mentality
  /** 0–100, moves with results, worth a few percent on the pitch */
  morale: number
  /** 11 player ids in slot order (see tactics.ts) when the manager picked them; empty means automatic */
  lineup: number[]
  /** reserves the manager picked; the rest of the bench is automatic */
  bench?: number[]
  /** missing means medio */
  pressing?: Pressing
  /** penalty taker, when he is on the pitch */
  penalty?: number
}

export type Formation = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '4-5-1' | '3-4-3'
  | '4-3-1-2' | '4-1-4-1' | '3-4-2-1'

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

export type NewsKind = 'club' | 'medico' | 'mercato' | 'lega' | 'staff'

export interface NewsItem { season: number; round: number; text: string; kind?: NewsKind }

/** What the board expects this season: finish at `target` or better. */
export interface Objective { label: string; target: number }

export interface SideStats {
  poss: number
  shots: number
  onTarget: number
  xg: number
  corners: number
  fouls: number
  yellows: number
  reds: number
}

/** My last match, kept for the post-match report. */
export interface MatchReport {
  season: number
  round: number
  home: number
  away: number
  hg: number
  ag: number
  events: { min: number; side: 0 | 1; kind: string; player: number; other?: number; text: string }[]
  stats: [SideStats, SideStats]
  /** player id, rating, side */
  ratings: [number, number, 0 | 1][]
  momentum: number[]
}

export interface Game {
  version: 3
  /** career id */
  id: string
  created: number
  manager: string
  season: number
  /** next round to play, 0-based */
  round: number
  rounds: number
  myTeam: number
  teams: Team[]
  players: Player[]
  fixtures: Fixture[]
  news: NewsItem[]
  history: SeasonRecord[]
  finance: Finance
  offers: { playerId: number; teamId: number; amount: number }[]
  nextPlayerId: number
  objective: Objective
  /** board confidence 0–100 */
  board: number
  lastReport: MatchReport | null
}
