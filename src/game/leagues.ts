export type LeagueId = 'ITA' | 'ENG' | 'ESP' | 'GER' | 'FRA'

export interface League {
  id: LeagueId
  name: string
  country: string
  /** second tier, where relegated clubs go and promoted ones come from */
  lower: string
  relegated: number
  /** k€ of TV money per club per round, top flight */
  tv: number
}

export const LEAGUES: League[] = [
  { id: 'ITA', name: 'Serie A', country: 'Italia', lower: 'Serie B', relegated: 3, tv: 400 },
  { id: 'ENG', name: 'Premier League', country: 'Inghilterra', lower: 'Championship', relegated: 3, tv: 1200 },
  { id: 'ESP', name: 'LaLiga', country: 'Spagna', lower: 'LaLiga Hypermotion', relegated: 3, tv: 450 },
  { id: 'GER', name: 'Bundesliga', country: 'Germania', lower: '2. Bundesliga', relegated: 2, tv: 400 },
  { id: 'FRA', name: 'Ligue 1', country: 'Francia', lower: 'Ligue 2', relegated: 2, tv: 250 },
]

export const leagueOf = (id: LeagueId) => LEAGUES.find(l => l.id === id)!
