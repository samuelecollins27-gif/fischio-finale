import type { Game, NewsKind } from './types'

export function news(g: Game, text: string, kind: NewsKind = 'lega') {
  g.news.unshift({ season: g.season, round: g.round, text, kind })
  if (g.news.length > 120) g.news.length = 120
}
