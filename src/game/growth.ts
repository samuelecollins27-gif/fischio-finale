import type { Game, Player } from './types'
import { int, seeded, type Rng } from './rng'
import { SLOTS } from './calendar'
import { marketValue } from './players'

/** Nobody goes past this overall. */
export const TOP = 95

type Grower = Pick<Player, 'id' | 'ea' | 'age' | 'skill'>

/** Share of the way to the top that is still open at each age, on average. */
const OPEN: Record<number, number> = { 17: 0.39, 18: 0.34, 19: 0.3, 20: 0.26, 21: 0.22, 22: 0.17, 23: 0.12, 24: 0.08, 25: 0.05, 26: 0.03 }

/**
 * The overall he can reach. Nobody publishes it, so it is estimated from age and overall, and for real youngsters from
 * what the market pays: `worth` is his real value in k€. The rest is luck, the same in every career.
 */
export function potentialFor(p: Grower, worth?: number): number {
  const open = OPEN[Math.max(17, p.age)] ?? 0
  if (!open || p.skill >= TOP) return p.skill
  const luck = seeded((p.ea || p.id) * 6151 + 17)()
  const k = worth ? Math.max(0.35, Math.min(1.6, 1 + Math.log(worth / expectedWorth(p.skill, p.age)) * 0.45)) * (0.85 + luck * 0.3) : 0.35 + luck * 1.1
  return Math.min(TOP, Math.round(p.skill + (108 - p.skill) * open * 0.8 * k))
}

/** Real market value, in k€, of an average youngster with this overall. Fitted on src/data/talent.json; among the very best it stops growing. */
const expectedWorth = (skill: number, age: number) => 6000 * Math.exp((Math.min(skill, 82) - 70) * 0.244 - (age - 21) * 0.294)

const rating = (p: Player) => p.rN ? p.rSum / p.rN : null

/** A year older: the young move towards their potential, faster if they play; after thirty they decline. Call it before the season's numbers are cleared. */
export function grow(p: Player, rng: Rng) {
  p.age++
  const avg = rating(p)
  if (p.age <= 24 && p.pot > p.skill) {
    // a great season opens new doors, one on the bench closes some
    if (avg !== null && p.rN >= 15 && avg >= 6.8) p.pot += rng() < 0.6 ? 1 : 0
    else if (p.apps < 8 && p.age >= 20) p.pot -= rng() < 0.35 ? 1 : 0
  }
  const room = p.pot - p.skill
  let delta: number
  if (p.age <= 28 && room > 0) {
    const pace = 0.55 + 0.9 * Math.min(1, p.apps / 25)
    delta = rng() < 0.08 ? -1 : Math.min(room, Math.round(room / Math.max(1.5, 26 - p.age) * pace * (0.6 + rng() * 0.8)))
  } else delta = p.age <= 28 ? int(rng, -1, 1) : p.age <= 30 ? int(rng, -2, 1) : p.age <= 32 ? int(rng, -3, 0) : int(rng, -5, -1)
  p.skill = Math.max(30, Math.min(TOP, p.skill + delta))
  // past his best years what he is now is all there is
  p.pot = p.age >= 29 ? p.skill : Math.min(TOP, Math.max(p.pot, p.skill))
}

/** Value from overall, age and potential, up or down with the season he is having. */
export function revalue(p: Player) {
  const avg = rating(p)
  const form = avg === null || p.rN < 8 ? 1 : 1 + Math.max(-0.15, Math.min(0.25, (avg - 6.2) * 0.25))
  p.value = marketValue(p.skill, p.age, p.pot, form)
}

// ---------- the value over the years ----------

/** Months are counted from year 0, January is 0. */
export const monthIndex = (year: number, month: number) => year * 12 + month

export function monthNow(g: Pick<Game, 'season' | 'round'>): number {
  const m = Number(SLOTS[Math.min(g.round, SLOTS.length - 1)].date.slice(0, 2)) - 1
  return monthIndex(m >= 6 ? g.season : g.season + 1, m)
}

/** Slots after which everybody's value is looked at again: before the winter window and in spring. The third time is in June. */
const isWinter = SLOTS.findIndex(s => s.date.startsWith('01-'))
const isSpring = SLOTS.findIndex(s => s.date.startsWith('04-'))
export const VALUE_UPDATES = [isWinter, isSpring]

/** Write today's value in his history. The list is replaced, never changed: copies of the game share it. */
export function record(p: Player, month: number) {
  const h = p.hist ?? []
  p.hist = h.length && h[h.length - 2] === month ? [...h.slice(0, -1), p.value] : [...h, month, p.value]
}

export function updateValues(g: Game) {
  const month = monthNow(g)
  for (const p of g.players) { revalue(p); record(p, month) }
}

export interface ValuePoint { month: number; value: number; /** before the career began */ real?: boolean }

/**
 * His whole history. `past` holds the real values up to the summer the game starts in: they are scaled so that they
 * end where the game's value begins, because the two are not on the same scale.
 */
export function valueHistory(p: Player, past: number[] = []): ValuePoint[] {
  const own: ValuePoint[] = []
  for (let i = 0; i < (p.hist?.length ?? 0); i += 2) own.push({ month: p.hist![i], value: p.hist![i + 1] })
  const old: ValuePoint[] = []
  if (own.length && past.length) {
    const scale = own[0].value / past[past.length - 1]
    for (let i = 0; i < past.length; i += 2) if (past[i] < own[0].month) old.push({ month: past[i], value: past[i + 1] * scale, real: true })
  }
  return [...old, ...own]
}

// ---------- what I know about it ----------

/** My own players and those past 25 are known; for the others the scouts give a range. */
export function scouted(p: Player, mine: boolean): [number, number] {
  if (mine || p.age > 25) return [p.pot, p.pot]
  const low = Math.max(p.skill, p.pot - Math.floor(seeded(p.id * 3571 + 5)() * 5))
  return [low, Math.min(TOP, Math.max(p.pot, low + 4))]
}

export const potText = ([low, high]: [number, number]) => low === high ? String(low) : `${low}–${high}`
