import type { Game } from './types'

/** Copy of the game to change and save. With 19,000 players this is several times faster than structuredClone. */
export function cloneGame(g: Game): Game {
  const { players, fixtures, ...rest } = g
  return {
    ...structuredClone(rest),
    players: players.map(p => ({ ...p, last: p.last.slice() })),
    fixtures: fixtures.map(f => ({ ...f })),
  }
}
