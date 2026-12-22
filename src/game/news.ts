import type { Game, NewsItem, NewsKind } from './types'

/** Has any league match of this season been played? */
export const seasonStarted = (g: Game) => g.fixtures.some(f => !f.comp && f.hg !== undefined)

/** League matches my club has played, 0 only until the season kicks off. */
function matchday(g: Game): number {
  const me = g.teams[g.myTeam]
  if (!me || !seasonStarted(g)) return 0
  return Math.max(1, g.fixtures.filter(f => !f.comp && f.hg !== undefined && f.league === me.league && f.tier === me.tier && (f.home === me.id || f.away === me.id)).length)
}

/** Add a message to the inbox. Pass `mine` false when it isn't about my club, so it doesn't light the badge. */
export function news(g: Game, text: string, kind: NewsKind = 'lega', mine = true) {
  const item: NewsItem = { season: g.season, round: g.round, day: matchday(g), text, kind }
  if (mine) item.unread = true
  g.news.unshift(item)
  if (g.news.length > 120) g.news.length = 120
}

export const unreadNews = (g: Game) => g.news.filter(n => n.unread).length

export function markNewsRead(g: Game) {
  for (const n of g.news) delete n.unread
}

/** When a message came out, in words. */
export function newsWhen(g: Game, n: NewsItem): string {
  if (n.day !== undefined) return n.day === 0 ? 'precampionato' : `${n.day}ª giornata`
  // older saves only have the round, which was still 0 while the first matchday was being played
  const before = n.season === g.season && !seasonStarted(g)
  if (n.round === 0 && (before || n.kind === 'club')) return 'precampionato'
  return `turno ${Math.min(g.rounds, n.round + 1)}`
}
