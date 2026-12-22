import type { Game } from './types'
import { CLUBS } from './generate'
import { ensureMarket } from './market'
import { objectiveFor } from './season'

/** Bring a save from an older version up to date, or null if it can't be read. */
export function migrate(raw: unknown): Game | null {
  const g = raw as Game & { version: number }
  if (!g || typeof g !== 'object' || !Array.isArray(g.teams) || !Array.isArray(g.players)) return null
  if (g.version === 3) { ensureMarket(g); return g }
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
  v3.version = 3
  v3.id = `c${Date.now().toString(36)}`
  v3.created = Date.now()
  v3.objective = v3.myTeam >= 0 ? objectiveFor(v3, v3.myTeam) : { label: '', target: 99 }
  v3.board = 60
  v3.lastReport = null
  ensureMarket(v3)
  return v3
}
