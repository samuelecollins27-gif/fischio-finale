import type { LeagueId } from './leagues'

/** P portiere, D difensore, C centrocampista, A attaccante */
export type Pos = 'P' | 'D' | 'C' | 'A'

export interface Player {
  id: number
  /** EA SPORTS FC player id, or minus the FotMob id for who is not in EA's database; names the portrait; 0 for players the game invents */
  ea?: number
  name: string
  pos: Pos
  /** detailed role, e.g. DC, TS, COC, ATT */
  role: string
  age: number
  /** 1–99 */
  skill: number
  /** the overall he can reach; never below skill */
  pot: number
  /** his value over the career, flat: month, k€, month, k€… Replaced as a whole, never changed in place */
  hist?: number[]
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
  /** year the contract runs out, in June */
  until: number
  /** price I ask for a listed player, k€; empty means his value */
  ask?: number
  /** I am looking for a club to take him on loan */
  loanListed?: boolean
  /** playing here on loan: teamId is the host, `from` the owner */
  loan?: Loan
  /** season he joined the club by transfer: clubs don't resell a new signing straight away */
  joined?: number
}

export interface Loan {
  from: number
  /** share of the wages paid by the host club, 0–100 */
  wagePct: number
  /** agreed price to keep him, k€ */
  option?: number
}

/** A bid from another club for one of my players. */
export interface Offer {
  kind: 'buy' | 'loan'
  playerId: number
  teamId: number
  /** transfer fee, or 0 for a loan */
  amount: number
  /** the most the club would pay (never shown) */
  max: number
  /** last round it stands */
  expires: number
  /** they won't go any higher */
  final?: boolean
  wagePct?: number
  option?: number
}

/** A negotiation I opened: first with the club, then with the player. */
export interface Talk {
  playerId: number
  kind: 'buy' | 'loan' | 'free' | 'renew'
  stage: 'club' | 'player' | 'broken'
  /** patience left before they walk away */
  tries: number
  /** last thing they asked for: a fee, a wage share or a weekly wage, by stage */
  counter?: number
  /** fee agreed with the club */
  fee?: number
  /** what they told me last */
  said: string
  /** when broken: season * 100 + round from which I can try again */
  again?: number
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

/** 'UCL', 'UEL', 'UECL', 'USC' (UEFA Super Cup), or a country code with '-CUP', '-LC' (league cup), '-SC' (super cup) */
export type CompId = string

export interface Fixture {
  /** 'EUR' for European cups */
  league: LeagueId | 'EUR'
  /** 0 for cup matches */
  tier: 0 | 1 | 2
  /** calendar slot, see calendar.ts */
  round: number
  home: number
  away: number
  hg?: number
  ag?: number
  /** cup matches only */
  comp?: CompId
  stage?: string
  /** 2 when the tie is decided here and the first leg's goals count: [home side's, away side's] */
  leg?: 1 | 2
  /** single match that needs a winner */
  ko?: boolean
  neutral?: boolean
  /** decided after extra time */
  aet?: boolean
  pens?: [number, number]
}

export interface Tie {
  /** a hosts the first leg (or the only match) */
  a: number
  b: number
  /** indexes into game.fixtures */
  fx: number[]
  winner?: number
}

export interface CupRound { stage: string; ties: Tie[]; /** qualifying path */ path?: string }

export interface Cup {
  id: CompId
  /** everyone who took part, strongest first */
  teams: number[]
  /** still in, waiting for the next draw */
  alive: number[]
  rounds: CupRound[]
  winner?: number
  runnerUp?: number
}

export interface SeasonRecord {
  season: number
  /** champion of each division, keyed like 'ITA1', 'ENG2', and of each cup, keyed by its id */
  champions: Record<string, string>
  myTeam: string
  myLeague: LeagueId
  myTier: 1 | 2
  myPos: number
  /** cups won by the manager, by id */
  myCups?: string[]
}

export interface Finance {
  gate: number
  wages: number
  transfers: number
  prizes: number
}

export type NewsKind = 'club' | 'medico' | 'mercato' | 'lega' | 'staff'

export interface NewsItem {
  season: number
  round: number
  text: string
  kind?: NewsKind
  /** my league matches played when it came out, 0 in preseason; missing in older saves */
  day?: number
  /** about my club and not seen yet: lights the badge */
  unread?: boolean
}

/** A preseason match of my club. Kept out of `fixtures`: it counts for no table and takes no round. */
export interface Friendly { home: number; away: number; hg?: number; ag?: number }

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
  comp?: CompId
  aet?: boolean
  pens?: [number, number]
  friendly?: boolean
  events: { min: number; side: 0 | 1; kind: string; player: number; other?: number; text: string }[]
  stats: [SideStats, SideStats]
  /** player id, rating, side */
  ratings: [number, number, 0 | 1][]
  momentum: number[]
}

export interface Game {
  version: 4
  /** career id */
  id: string
  created: number
  manager: string
  season: number
  /** next calendar slot to play, 0-based (see calendar.ts) */
  round: number
  rounds: number
  myTeam: number
  teams: Team[]
  players: Player[]
  fixtures: Fixture[]
  /** this season's preseason matches, in order */
  friendlies?: Friendly[]
  news: NewsItem[]
  history: SeasonRecord[]
  finance: Finance
  offers: Offer[]
  /** my open and broken negotiations */
  talks: Talk[]
  /** last round the market ran, to notice windows opening and closing in between */
  marketRound?: number
  /** player ids I keep an eye on */
  watch: number[]
  nextPlayerId: number
  objective: Objective
  /** board confidence 0–100 */
  board: number
  lastReport: MatchReport | null
  cups: Cup[]
  /** clubs waiting in each European qualifying path */
  euroPools: Record<string, number[]>
  /** association coefficients; a fifth of the old value makes way for each new season */
  coeff: Record<string, number>
  /** points earned in Europe this season, per association */
  euroPoints: Record<string, number>
}
