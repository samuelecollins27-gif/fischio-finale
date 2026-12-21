/** P portiere, D difensore, C centrocampista, A attaccante */
export type Pos = 'P' | 'D' | 'C' | 'A'

export interface Player {
  id: number
  name: string
  pos: Pos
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
  div: 1 | 2
  colors: [string, string]
  /** k€ */
  budget: number
  /** average home crowd */
  fans: number
  formation: Formation
  /** 11 player ids when the manager picked them; empty means automatic */
  lineup: number[]
}

export type Formation = '4-4-2' | '4-3-3' | '3-5-2' | '5-3-2' | '4-5-1' | '3-4-3'

export interface Fixture {
  div: 1 | 2
  round: number
  home: number
  away: number
  hg?: number
  ag?: number
}

export interface SeasonRecord {
  season: number
  champion1: string
  champion2: string
  myTeam: string
  myDiv: 1 | 2
  myPos: number
}

export interface Finance {
  gate: number
  wages: number
  transfers: number
  prizes: number
}

export interface Game {
  version: 1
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
