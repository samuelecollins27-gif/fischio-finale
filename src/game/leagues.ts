/** The five leagues with a second tier in the game: promotions, relegations and full match simulation. */
export type MajorId = 'ITA' | 'ENG' | 'ESP' | 'GER' | 'FRA'
export type LeagueId = MajorId
  | 'POR' | 'BEL' | 'NED' | 'TUR' | 'GRE' | 'CZE' | 'POL' | 'DEN' | 'NOR' | 'CYP' | 'SUI' | 'AUT' | 'HUN' | 'SCO' | 'CRO' | 'SWE'
  | 'ROU' | 'UKR' | 'AZE' | 'ISR' | 'SVN' | 'BUL' | 'SVK' | 'SRB' | 'ISL' | 'IRL' | 'ARM' | 'LVA' | 'BIH' | 'KOS' | 'FIN' | 'KAZ'
  | 'ALB' | 'MDA' | 'FRO' | 'MKD' | 'BLR' | 'LTU' | 'AND' | 'GIB' | 'MLT' | 'GEO' | 'EST' | 'NIR' | 'LUX' | 'MNE' | 'WAL' | 'SMR'

export interface League {
  id: LeagueId
  name: string
  country: string
  /** second tier, where relegated clubs go and promoted ones come from; null where only the top flight is in the game */
  lower: string | null
  relegated: number
  /** k€ of TV money per club per round, top flight */
  tv: number
  /** national cup */
  cup: string
  /** UEFA association coefficient, 10 December 2026: decides places in the European cups */
  coeff: number
}

const minor = (id: LeagueId, country: string, name: string, cup: string, coeff: number, tv: number): League =>
  ({ id, name, country, lower: null, relegated: 0, tv, cup, coeff })

export const LEAGUES: League[] = [
  { id: 'ITA', name: 'Serie A', country: 'Italia', lower: 'Serie B', relegated: 3, tv: 400, cup: 'Coppa Italia', coeff: 94.874 },
  { id: 'ENG', name: 'Premier League', country: 'Inghilterra', lower: 'Championship', relegated: 3, tv: 1200, cup: 'FA Cup', coeff: 109.463 },
  { id: 'ESP', name: 'LaLiga', country: 'Spagna', lower: 'LaLiga Hypermotion', relegated: 3, tv: 450, cup: 'Copa del Rey', coeff: 89.368 },
  { id: 'GER', name: 'Bundesliga', country: 'Germania', lower: '2. Bundesliga', relegated: 2, tv: 400, cup: 'DFB-Pokal', coeff: 87.545 },
  { id: 'FRA', name: 'Ligue 1', country: 'Francia', lower: 'Ligue 2', relegated: 2, tv: 250, cup: 'Coppa di Francia', coeff: 74.867 },
  minor('POR', 'Portogallo', 'Liga Portugal', 'Taça de Portugal', 71.15, 150),
  minor('BEL', 'Belgio', 'Pro League', 'Coppa del Belgio', 66.25, 130),
  minor('NED', 'Olanda', 'Eredivisie', 'KNVB Beker', 58.229, 140),
  minor('TUR', 'Turchia', 'Süper Lig', 'Coppa di Turchia', 55.475, 170),
  minor('GRE', 'Grecia', 'Super League', 'Coppa di Grecia', 48.012, 70),
  minor('CZE', 'Cechia', 'Chance Liga', 'Coppa di Cechia', 47.925, 60),
  minor('POL', 'Polonia', 'Ekstraklasa', 'Coppa di Polonia', 46.725, 70),
  minor('DEN', 'Danimarca', 'Superliga', 'Coppa di Danimarca', 44.056, 70),
  minor('NOR', 'Norvegia', 'Eliteserien', 'Coppa di Norvegia', 42.612, 55),
  minor('CYP', 'Cipro', 'Prima Divisione', 'Coppa di Cipro', 35.943, 45),
  minor('SUI', 'Svizzera', 'Super League', 'Coppa Svizzera', 32.45, 60),
  minor('AUT', 'Austria', 'Bundesliga', 'ÖFB-Cup', 30.65, 60),
  minor('HUN', 'Ungheria', 'Nemzeti Bajnokság I', 'Coppa d\'Ungheria', 29.562, 45),
  minor('SCO', 'Scozia', 'Premiership', 'Scottish Cup', 28.05, 60),
  minor('CRO', 'Croazia', 'HNL', 'Coppa di Croazia', 27.906, 45),
  minor('SWE', 'Svezia', 'Allsvenskan', 'Svenska Cupen', 27, 50),
  minor('ROU', 'Romania', 'SuperLiga', 'Coppa di Romania', 26.625, 45),
  minor('UKR', 'Ucraina', 'Premier League', 'Coppa d\'Ucraina', 25.337, 45),
  minor('AZE', 'Azerbaigian', 'Premier League', 'Coppa d\'Azerbaigian', 24.187, 35),
  minor('ISR', 'Israele', 'Ligat ha\'Al', 'Coppa di Stato d\'Israele', 24.125, 40),
  minor('SVN', 'Slovenia', 'PrvaLiga', 'Coppa di Slovenia', 24.093, 30),
  minor('BUL', 'Bulgaria', 'Prima Lega', 'Coppa di Bulgaria', 22.812, 35),
  minor('SVK', 'Slovacchia', 'Niké liga', 'Coppa di Slovacchia', 22.375, 35),
  minor('SRB', 'Serbia', 'SuperLiga', 'Coppa di Serbia', 19.75, 40),
  minor('ISL', 'Islanda', 'Besta deild', 'Coppa d\'Islanda', 17.02, 20),
  minor('IRL', 'Irlanda', 'Premier Division', 'FAI Cup', 16.343, 20),
  minor('ARM', 'Armenia', 'Premier League', 'Coppa d\'Armenia', 15.812, 22),
  minor('LVA', 'Lettonia', 'Virslīga', 'Coppa di Lettonia', 14.625, 20),
  minor('BIH', 'Bosnia ed Erzegovina', 'Premijer Liga', 'Coppa di Bosnia', 14.468, 25),
  minor('KOS', 'Kosovo', 'Superliga', 'Coppa del Kosovo', 14.031, 20),
  minor('FIN', 'Finlandia', 'Veikkausliiga', 'Coppa di Finlandia', 13.875, 22),
  minor('KAZ', 'Kazakistan', 'Premier League', 'Coppa del Kazakistan', 13.375, 25),
  minor('ALB', 'Albania', 'Superiore', 'Coppa d\'Albania', 10.5, 20),
  minor('MDA', 'Moldavia', 'Super Liga', 'Coppa di Moldavia', 10.25, 18),
  minor('FRO', 'Isole Fær Øer', 'Meistaradeildin', 'Coppa delle Fær Øer', 9.875, 12),
  minor('MKD', 'Macedonia del Nord', 'Prima Lega', 'Coppa di Macedonia', 8.967, 18),
  minor('BLR', 'Bielorussia', 'Vyšėjšaja Liha', 'Coppa di Bielorussia', 8.708, 20),
  minor('LTU', 'Lituania', 'A Lyga', 'Coppa di Lituania', 8.625, 18),
  minor('AND', 'Andorra', 'Primera Divisió', 'Copa Constitució', 8.498, 10),
  minor('GIB', 'Gibilterra', 'Football League', 'Rock Cup', 7.874, 10),
  minor('MLT', 'Malta', 'Premier League', 'FA Trophy', 7.625, 14),
  minor('GEO', 'Georgia', 'Erovnuli Liga', 'Coppa di Georgia', 7.25, 18),
  minor('EST', 'Estonia', 'Meistriliiga', 'Coppa d\'Estonia', 7.041, 12),
  minor('NIR', 'Irlanda del Nord', 'Premiership', 'Irish Cup', 6.625, 14),
  minor('LUX', 'Lussemburgo', 'Division Nationale', 'Coppa di Lussemburgo', 6.25, 14),
  minor('MNE', 'Montenegro', 'Prva Liga', 'Coppa di Montenegro', 5.833, 14),
  minor('WAL', 'Galles', 'Cymru Premier', 'Welsh Cup', 4.499, 12),
  minor('SMR', 'San Marino', 'Campionato Sammarinese', 'Coppa Titano', 2.998, 8),
]

const byId = new Map(LEAGUES.map(l => [l.id, l]))
export const leagueOf = (id: LeagueId) => byId.get(id)!
export const MAJORS = LEAGUES.filter(l => l.lower !== null)
export const isMajor = (id: string) => MAJORS.some(l => l.id === id)
