/**
 * The season's calendar. `game.round` counts these slots: league matchdays (weekends, plus a few midweeks) and the
 * midweeks of the national and European cups.
 */
export type SlotKind = 'league' | 'euro' | 'cup' | 'super'
export interface Slot { key: string; kind: SlotKind; /** date in the 2026-27 season */ date: string }

const LEAGUE_DAYS = [
  '08-08', '08-15', '08-22', '08-29', '09-12', '09-19', '09-26', '10-03', '10-06', '10-17', '10-24', '10-31',
  '11-07', '11-10', '11-17', '11-21', '11-28', '12-05', '12-12', '12-19', '12-26', '12-29', '01-02', '01-05',
  '01-09', '01-16', '01-23', '01-30', '02-06', '02-13', '02-20', '02-27', '03-06', '03-13', '03-20', '03-30',
  '04-03', '04-10', '04-17', '04-24', '05-01', '05-08', '05-12', '05-15', '05-22', '05-29',
]
/** League matchdays in a season: the 24-club Championship needs all 46, smaller divisions rest on some. */
export const LEAGUE_ROUNDS = LEAGUE_DAYS.length

const CUP_DAYS: [string, SlotKind, string][] = [
  // European qualifying, two legs each
  ['Q1a', 'euro', '07-07'], ['Q1b', 'euro', '07-14'], ['Q2a', 'euro', '07-21'], ['Q2b', 'euro', '07-28'],
  ['Q3a', 'euro', '08-04'], ['Q3b', 'euro', '08-11'], ['POa', 'euro', '08-18'], ['POb', 'euro', '08-25'],
  ['SUP', 'super', '08-01'], ['USC', 'super', '08-12'],
  // league phase
  ['LP1', 'euro', '09-15'], ['LP2', 'euro', '09-29'], ['LP3', 'euro', '10-20'], ['LP4', 'euro', '11-03'],
  ['LP5', 'euro', '11-24'], ['LP6', 'euro', '12-08'], ['LP7', 'euro', '01-19'], ['LP8', 'euro', '01-26'],
  // knockouts
  ['KPOa', 'euro', '02-16'], ['KPOb', 'euro', '02-23'], ['R16a', 'euro', '03-09'], ['R16b', 'euro', '03-16'],
  ['QFa', 'euro', '04-13'], ['QFb', 'euro', '04-20'], ['SFa', 'euro', '04-27'], ['SFb', 'euro', '05-04'], ['F', 'euro', '06-05'],
  // national cups, by the number of clubs left in the round
  ['N64', 'cup', '09-01'], ['N32', 'cup', '10-13'], ['N16', 'cup', '12-01'], ['N8', 'cup', '02-02'],
  ['N4a', 'cup', '03-02'], ['N4b', 'cup', '04-07'], ['N2', 'cup', '05-19'],
  // the English League Cup
  ['L64', 'cup', '09-08'], ['L32', 'cup', '09-22'], ['L16', 'cup', '10-27'], ['L8', 'cup', '12-15'],
  ['L4a', 'cup', '01-12'], ['L4b', 'cup', '02-09'], ['L2', 'cup', '03-24'],
]

const order = (d: string) => (Number(d.slice(0, 2)) >= 7 ? '0' : '1') + d
export const SLOTS: Slot[] = [
  ...LEAGUE_DAYS.map((date, i): Slot => ({ key: `G${i}`, kind: 'league', date })),
  ...CUP_DAYS.map(([key, kind, date]): Slot => ({ key, kind, date })),
].sort((a, b) => order(a.date) < order(b.date) ? -1 : 1)

/** Slots in a season. */
export const ROUNDS = SLOTS.length
const index = new Map(SLOTS.map((s, i) => [s.key, i]))
export const slotAt = (key: string) => index.get(key)!
/** Slot of the i-th league matchday. */
export const leagueSlot = (i: number) => slotAt(`G${i}`)

/** Slot of the n-th league matchday from `round` on, that round included. */
export function matchdayFrom(round: number, n: number): number {
  for (let r = round; r < ROUNDS; r++) if (SLOTS[r].kind === 'league' && --n <= 0) return r
  return ROUNDS - 1
}

/** Real date of a slot; later seasons keep the same weekday. */
export function slotDate(round: number, season: number): Date {
  const d = SLOTS[Math.max(0, Math.min(ROUNDS - 1, round))].date
  const [m, day] = d.split('-').map(Number)
  const base = Date.UTC(m >= 7 ? 2026 : 2027, m - 1, day)
  const weeks = Math.round(((season - 2026) * 365.25) / 7)
  return new Date(base + weeks * 7 * 86400000)
}

const fmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const slotLabel = (round: number, season: number) => fmt.format(slotDate(round, season))
