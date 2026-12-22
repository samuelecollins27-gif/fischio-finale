import type { Game } from './types'
import { CLUBS } from './generate'
import { isMajor } from './leagues'
import ids from '../data/faces.json'

const withFace = new Set(ids as number[])

/** The player's portrait in public/faces, if there is one. */
export const faceUrl = (ea?: number): string | undefined => ea && withFace.has(ea) ? `./faces/${ea}.webp` : undefined

/** Careers saved before players had an EA id get it back from name and year of birth. */
export function linkFaces(g: Game): Game {
  const old = g.players.filter(p => p.ea === undefined)
  if (!old.length) return g
  const byKey = new Map<string, number>()
  // those careers only had the big five: players elsewhere would just add namesakes
  for (const c of CLUBS.filter(c => isMajor(c.league))) {
    for (const [name, , , born, ea] of c.players) {
      const key = `${name}|${born}`
      // two different people behind one key: better no face than the wrong one
      byKey.set(key, byKey.has(key) && byKey.get(key) !== ea ? 0 : ea ?? 0)
    }
  }
  for (const p of old) p.ea = byKey.get(`${p.name}|${g.season - p.age}`) ?? 0
  return g
}
