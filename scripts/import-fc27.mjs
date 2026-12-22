// Turns the EA SPORTS FC 27 ratings export (data/fc27-rose.json) into the game's club and player data.
// Usage: node scripts/import-fc27.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const complete = new URL('../data/rose-complete.json', import.meta.url)
// rose-complete.json (EA + Wikipedia, from scripts/merge-wiki.mjs) when present, else the EA export alone
const raw = JSON.parse(readFileSync(existsSync(complete) ? complete : new URL('../data/fc27-rose.json', import.meta.url), 'utf8'))

// FotMob ids of the players EA has no portrait of, from scripts/match-fotmob.py
const fotmob = JSON.parse(readFileSync(new URL('../data/fotmob-ids.json', import.meta.url), 'utf8'))

const LEAGUE = {
  'Serie A Enilive': ['ITA', 1], 'Serie BKT': ['ITA', 2],
  'Premier League': ['ENG', 1], 'EFL Championship': ['ENG', 2],
  'LALIGA EA SPORTS': ['ESP', 1], 'LALIGA HYPERMOTION': ['ESP', 2],
  'Bundesliga': ['GER', 1], 'Bundesliga 2': ['GER', 2],
  "Ligue 1 McDonald's": ['FRA', 1], 'Ligue 2 BKT': ['FRA', 2],
}

// EA id -> [name shown in the game, short code, kit colour, second colour]; clubs not listed keep EA's name
const CLUBS = {
  // Serie A
  131682: ['Inter', 'INT', '#0b3a8c', '#111111'], 48: ['Napoli', 'NAP', '#3a9ad9', '#ffffff'], 131681: ['Milan', 'MIL', '#c8102e', '#111111'],
  45: ['Juventus', 'JUV', '#ffffff', '#111111'], 115845: ['Atalanta', 'ATA', '#1e4fa3', '#111111'], 52: ['Roma', 'ROM', '#8e1f2f', '#f0bc42'],
  1745: ['Como', 'COM', '#1f4e9c', '#ffffff'], 115841: ['Lazio', 'LAZ', '#87c6ee', '#ffffff'], 189: ['Bologna', 'BOL', '#a2172d', '#1a2b5e'],
  110374: ['Fiorentina', 'FIO', '#5b2a86', '#ffffff'], 54: ['Torino', 'TOR', '#8a1c22', '#ffffff'], 55: ['Udinese', 'UDI', '#111111', '#ffffff'],
  110556: ['Genoa', 'GEN', '#a6192e', '#1c2b5a'], 111974: ['Sassuolo', 'SAS', '#00a651', '#111111'], 50: ['Parma', 'PAR', '#ffd200', '#1a3a8a'],
  1842: ['Cagliari', 'CAG', '#a6192e', '#1c2b5a'], 347: ['Lecce', 'LEC', '#ffd200', '#c8102e'], 111811: ['Monza', 'MON', '#c8102e', '#ffffff'],
  205: ['Venezia', 'VEN', '#111111', '#f37021'], 111657: ['Frosinone', 'FRO', '#ffd200', '#1a3a8a'],
  206: ['Hellas Verona', 'VER', '#ffd200', '#1a3a8a'], 111434: ['Cremonese', 'CRE', '#c8102e', '#9a9a9a'], 110738: ['Pisa', 'PIS', '#111111', '#1a3a8a'],
  1843: ['Palermo', 'PAL', '#f6a7c1', '#111111'], 1837: ['Sampdoria', 'SAM', '#1a3a8a', '#ffffff'], 1746: ['Empoli', 'EMP', '#1a5fb4', '#ffffff'],
  1744: ['Modena', 'MOD', '#ffd200', '#1a3a8a'], 112954: ['Vicenza', 'VIC', '#c8102e', '#ffffff'], 112124: ['Juve Stabia', 'JST', '#ffd200', '#1a3a8a'],
  // Premier League
  10: ['Manchester City', 'MCI', '#6cabdd', '#ffffff'], 1: ['Arsenal', 'ARS', '#ef0107', '#ffffff'], 9: ['Liverpool', 'LIV', '#c8102e', '#ffffff'],
  5: ['Chelsea', 'CHE', '#034694', '#ffffff'], 13: ['Newcastle', 'NEW', '#111111', '#ffffff'], 11: ['Manchester United', 'MUN', '#da291c', '#111111'],
  18: ['Tottenham', 'TOT', '#ffffff', '#132257'], 2: ['Aston Villa', 'AVL', '#670e36', '#95bfe5'], 1808: ['Brighton', 'BHA', '#0057b8', '#ffffff'],
  14: ['Nottingham Forest', 'NFO', '#dd0000', '#ffffff'], 1799: ['Crystal Palace', 'CRY', '#1b458f', '#c4122e'], 1943: ['Bournemouth', 'BOU', '#da291c', '#111111'],
  1925: ['Brentford', 'BRE', '#e30613', '#ffffff'], 144: ['Fulham', 'FUL', '#ffffff', '#111111'], 7: ['Everton', 'EVE', '#003399', '#ffffff'],
  8: ['Leeds United', 'LEE', '#ffffff', '#1d428a'], 106: ['Sunderland', 'SUN', '#eb172b', '#ffffff'], 1800: ['Coventry City', 'COV', '#6cace4', '#ffffff'],
  94: ['Ipswich Town', 'IPS', '#0044a9', '#ffffff'], 1952: ['Hull City', 'HUL', '#f5a12d', '#111111'],
  19: ['West Ham', 'WHU', '#7a263a', '#1bb1e7'], 110: ['Wolves', 'WOL', '#fdb913', '#111111'], 1796: ['Burnley', 'BUR', '#6c1d45', '#99d6ea'],
  17: ['Southampton', 'SOU', '#d71920', '#ffffff'], 1794: ['Sheffield United', 'SHU', '#ee2737', '#ffffff'], 12: ['Middlesbrough', 'MID', '#e11b22', '#ffffff'],
  1792: ['Norwich City', 'NOR', '#fff200', '#00a650'], 109: ['West Bromwich', 'WBA', '#122f67', '#ffffff'], 1947: ['Wrexham', 'WRE', '#d71920', '#ffffff'],
  // LaLiga
  243: ['Real Madrid', 'RMA', '#ffffff', '#febe10'], 241: ['Barcellona', 'BAR', '#a50044', '#004d98'], 240: ['Atlético Madrid', 'ATM', '#cb3524', '#ffffff'],
  448: ['Athletic Bilbao', 'ATH', '#ee2523', '#ffffff'], 483: ['Villarreal', 'VIL', '#ffe667', '#005187'], 449: ['Real Betis', 'BET', '#0bb363', '#ffffff'],
  457: ['Real Sociedad', 'RSO', '#0067b1', '#ffffff'], 450: ['Celta Vigo', 'CEL', '#8ac3ee', '#ffffff'], 461: ['Valencia', 'VAL', '#ffffff', '#111111'],
  481: ['Siviglia', 'SEV', '#ffffff', '#d4011d'], 479: ['Osasuna', 'OSA', '#d91a21', '#0a346f'], 480: ['Rayo Vallecano', 'RAY', '#ffffff', '#e53027'],
  1860: ['Getafe', 'GET', '#005999', '#ffffff'], 452: ['Espanyol', 'ESP', '#007fc8', '#ffffff'], 463: ['Alavés', 'ALA', '#0761af', '#ffffff'],
  468: ['Elche', 'ELC', '#ffffff', '#05642c'], 1853: ['Levante', 'LEV', '#004b93', '#b4053f'], 573: ['Málaga', 'MAL', '#87ceeb', '#ffffff'],
  242: ['Deportivo La Coruña', 'DEP', '#0058a8', '#ffffff'], 456: ['Racing Santander', 'RAC', '#00843d', '#ffffff'],
  110062: ['Girona', 'GIR', '#cd2534', '#ffffff'], 453: ['Maiorca', 'MLL', '#e20613', '#111111'], 110827: ['Real Oviedo', 'OVI', '#0047ab', '#ffffff'],
  472: ['Las Palmas', 'LPA', '#ffe400', '#0047ab'], 462: ['Valladolid', 'VLL', '#5b2a86', '#ffffff'], 100888: ['Leganés', 'LEG', '#0047ab', '#ffffff'],
  1861: ['Almería', 'ALM', '#e30613', '#ffffff'], 459: ['Sporting Gijón', 'SPG', '#e30613', '#ffffff'], 110832: ['Granada', 'GRA', '#c8102e', '#ffffff'],
  1968: ['Cádiz', 'CAD', '#ffd200', '#0047ab'],
  // Bundesliga
  21: ['Bayern Monaco', 'FCB', '#dc052d', '#ffffff'], 22: ['Borussia Dortmund', 'BVB', '#fde100', '#111111'], 32: ['Bayer Leverkusen', 'B04', '#e32221', '#111111'],
  112172: ['RB Lipsia', 'RBL', '#ffffff', '#dd0741'], 36: ['Stoccarda', 'VFB', '#ffffff', '#e32219'], 1824: ['Eintracht Francoforte', 'SGE', '#e1000f', '#111111'],
  25: ['Friburgo', 'SCF', '#111111', '#e2001a'], 10029: ['Hoffenheim', 'TSG', '#1961b5', '#ffffff'], 169: ['Mainz 05', 'M05', '#c3141e', '#ffffff'],
  23: ["Borussia M'gladbach", 'BMG', '#ffffff', '#111111'], 38: ['Werder Brema', 'SVW', '#1d9053', '#ffffff'], 1831: ['Union Berlino', 'FCU', '#eb1923', '#ffffff'],
  100409: ['Augsburg', 'FCA', '#ba3733', '#46714d'], 31: ['Colonia', 'KOE', '#ffffff', '#ed1c24'], 28: ['Amburgo', 'HSV', '#ffffff', '#0a3f86'],
  34: ['Schalke 04', 'S04', '#004d9d', '#ffffff'], 10030: ['Paderborn', 'SCP', '#0a2d6e', '#111111'], 580: ['Elversberg', 'SVE', '#111111', '#ffffff'],
  175: ['Wolfsburg', 'WOB', '#65b32e', '#ffffff'], 110329: ['St. Pauli', 'STP', '#5c3a21', '#ffffff'], 111235: ['Heidenheim', 'FCH', '#e30613', '#003b79'],
  166: ['Hertha Berlino', 'BSC', '#005ca9', '#ffffff'], 485: ['Hannover 96', 'H96', '#111111', '#c8102e'], 29: ['Kaiserslautern', 'FCK', '#c8102e', '#ffffff'],
  160: ['Bochum', 'BOC', '#005ca9', '#ffffff'], 1832: ['Karlsruhe', 'KSC', '#005ca9', '#ffffff'], 576: ['Holstein Kiel', 'KSV', '#0047ab', '#ffffff'],
  // Ligue 1
  73: ['Paris Saint-Germain', 'PSG', '#004170', '#da291c'], 219: ['Marsiglia', 'OM', '#ffffff', '#2faee0'], 69: ['Monaco', 'ASM', '#e7182e', '#ffffff'],
  65: ['Lille', 'LIL', '#e01e13', '#1d2a5d'], 66: ['Lione', 'OL', '#ffffff', '#da0812'], 64: ['Lens', 'RCL', '#ffd600', '#e30613'],
  72: ['Nizza', 'NIC', '#c8102e', '#111111'], 74: ['Rennes', 'REN', '#e13327', '#111111'], 76: ['Strasburgo', 'RCS', '#009fe3', '#ffffff'],
  1809: ['Tolosa', 'TFC', '#5b2a86', '#ffffff'], 378: ['Brest', 'SB29', '#e30613', '#ffffff'], 111817: ['Paris FC', 'PFC', '#0a2240', '#87ceeb'],
  57: ['Auxerre', 'AJA', '#ffffff', '#0050a0'], 1530: ['Angers', 'SCO', '#111111', '#ffffff'], 1738: ['Le Havre', 'HAC', '#87ceeb', '#0a2240'],
  217: ['Lorient', 'FCL', '#f58220', '#111111'], 294: ['Troyes', 'EST', '#005baa', '#ffffff'], 1739: ['Le Mans', 'LMF', '#e30613', '#ffd600'],
  71: ['Nantes', 'FCN', '#fcd405', '#00854a'], 1819: ['Saint-Étienne', 'ASSE', '#00a650', '#ffffff'], 379: ['Reims', 'SDR', '#e30613', '#ffffff'],
  70: ['Montpellier', 'MHSC', '#0a2a5e', '#f58220'], 68: ['Metz', 'FCM', '#7a1f3d', '#ffffff'], 62: ['Guingamp', 'EAG', '#e30613', '#111111'],
}

const PALETTE = [['#1d4ed8', '#ffffff'], ['#c8102e', '#ffffff'], ['#15803d', '#ffffff'], ['#111111', '#ffffff'], ['#fbbf24', '#1e3a8a'], ['#6d28d9', '#ffffff'], ['#0e7490', '#ffffff'], ['#ea580c', '#111111']]

const clubs = []
for (const [id, [label, leagueName]] of Object.entries(raw.teams)) {
  const lg = LEAGUE[leagueName]
  if (!lg) continue
  const known = CLUBS[id]
  const [c1, c2] = known ? [known[2], known[3]] : PALETTE[Number(id) % PALETTE.length]
  const name = known ? known[0] : label
  const short = known ? known[1] : label.replace(/^(FC|AS|SV|SC|CD|UD|SD|RC|AC|US|CE|R\.|RCD|1\.|VfL|SS)\s+/i, '').replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase()
  clubs.push({ ea: Number(id), name, short, league: lg[0], tier: lg[1], colors: [c1, c2], players: [] })
}
const byEa = new Map(clubs.map(c => [c.ea, c]))
for (const [tid, name, ovr, pos, yy, eaId] of raw.rows) {
  const c = byEa.get(Number(tid))
  if (!c) continue
  const y = Number(yy)
  const born = !Number.isFinite(y) ? 2000 : y > 1900 ? y : y > 40 ? 1900 + y : 2000 + y
  c.players.push([name, ovr, pos, born, Number(eaId) || -(fotmob[`${name}|${born}|${c.ea}`] ?? 0)])
}
for (const c of clubs) c.players.sort((a, b) => b[1] - a[1])
clubs.sort((a, b) => a.league.localeCompare(b.league) || a.tier - b.tier || a.name.localeCompare(b.name))
writeFileSync(new URL('../src/data/fc27.json', import.meta.url), JSON.stringify({ source: existsSync(complete) ? 'valutazioni EA SPORTS FC 27 (ea.com); rose completate con Wikipedia e Wikidata (CC BY-SA), con valutazioni stimate per chi non ha la carta EA' : 'EA SPORTS FC 27 ratings, ea.com, 21 Dec 2026', clubs }))
console.log(clubs.length, 'clubs', clubs.reduce((s, c) => s + c.players.length, 0), 'players')
for (const [lg, t] of [['ITA', 1], ['ENG', 1], ['ESP', 1], ['GER', 1], ['FRA', 1]]) console.log(lg, clubs.filter(c => c.league === lg && c.tier === t).length)
