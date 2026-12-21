import type { Game } from './types'

export function news(g: Game, text: string) {
  g.news.unshift({ season: g.season, round: g.round, text })
  if (g.news.length > 80) g.news.length = 80
}
