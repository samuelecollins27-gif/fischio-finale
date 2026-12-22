import type { Game } from './types'
import { CLUBS } from './generate'
import { isMajor } from './leagues'
import ids from '../data/faces.json'

const withFace = new Set(ids as number[])

/** The player's portrait in public/faces, if there is one. */
export const faceUrl = (ea?: number): string | undefined => ea && withFace.has(ea) ? `./faces/${ea}.webp` : undefined

/** Careers saved before players had an id for the portrait get it from name and year of birth. */
export function linkFaces(g: Game): Game {
  const old = g.players.filter(p => !p.ea)
  if (!old.length) return g
  // the big five and the other leagues apart: together they would just add namesakes
  const keys = (major: boolean) => {
    const byKey = new Map<string, number>()
    for (const c of CLUBS.filter(c => isMajor(c.league) === major)) {
      for (const [name, , , born, ea] of c.players) {
        const key = `${name}|${born}`
        // two different people behind one key: better no face than the wrong one
        byKey.set(key, byKey.has(key) && byKey.get(key) !== ea ? 0 : ea ?? 0)
      }
    }
    return byKey
  }
  const big = keys(true), rest = keys(false)
  for (const p of old) {
    const key = `${p.name}|${g.season - p.age}`
    const team = g.teams[p.teamId]
    p.ea = (!team || isMajor(team.league) ? big.get(key) ?? rest.get(key) : rest.get(key) ?? big.get(key)) ?? 0
  }
  return g
}
