import type { Game } from './types'
import { CLUBS } from './generate'

/** EA portraits, best guess first; Face tries them in order. */
export const faceUrls = (ea: number): string[] => [
  `https://ratings-images-prod.pulse.ea.com/FC25/full/player-portraits/p${ea}.png`,
]

/** Careers saved before players had an EA id get it back from name and year of birth. */
export function linkFaces(g: Game): Game {
  if (g.players.some(p => p.ea !== undefined)) return g
  const ids = new Map<string, number>()
  for (const c of CLUBS) {
    for (const [name, , , born, ea] of c.players) {
      const key = `${name}|${born}`
      // two different people behind one key: better no face than the wrong one
      ids.set(key, ids.has(key) && ids.get(key) !== ea ? 0 : ea ?? 0)
    }
  }
  for (const p of g.players) p.ea = ids.get(`${p.name}|${g.season - p.age}`) ?? 0
  return g
}
