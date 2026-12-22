import type { Cup, CupRound, Fixture, Game, Tie } from './types'
import type { Row } from './season'
import { shuffle, type Rng } from './rng'
import { news } from './news'
import { LEAGUES, leagueOf, type LeagueId } from './leagues'
import { SLOTS, slotAt } from './calendar'
import start from '../data/euro2026.json'

export const EURO = ['UCL', 'UEL', 'UECL'] as const
export type EuroId = typeof EURO[number]

/**
 * League phase calendars, one string per matchday, two characters (home, away) per match. Every club meets two
 * opponents from each of four pots of nine (Champions and Europa League), or one from each of six pots of six
 * (Conference League), half of them at home.
 */
const PLAN_8 = [
  '56780d1ql4t2u3ef9nmghsvawbxcijopkyzr',
  '67803ji1m52sv4fgpaqbkecwdxu9thnorlyz',
  '12346m7n8o0z5vh9bpcqdilfaueygrjkstwx',
  '2345f1d8r0x6y79abcejnhsglmqiotpuzkvw',
  '1e4h596ag2c70p3t8yjdbvfzklmrnsxiuowq',
  '012f3g4k5l6w7xz8abdehmo9icpqyjtnrsuv',
  'e094a5b6j2k3o7p8s1cdghrfmniwlzqvtuxy',
  '7b8ch32iq0n61r4uw5aofkgl9tydzejxsmvp',
]
const PLAN_6 = [
  '37842el01r5pba9ft6wcxdugvhijskomnzyq',
  'a062d1f34gh5e8m9ibo7ctklpnjvqrusxwzy',
  '0c1mn23i5ky4987dgabh6jepfqlxstworzvu',
  '0123j4z5768lanq9bxcdefgrhsiukwmyoptv',
  '451b2su0x3c6k7p89vawghdoyezfmnqirjtl',
  '590q3t4ov1w2rasb6y7z8ulcdmnefijghkpx',
]

export const isEuro = (id: string): id is EuroId => (EURO as readonly string[]).includes(id)
export const cupNation = (id: string) => id.slice(0, 3) as LeagueId

export function cupName(id: string): string {
  if (id === 'UCL') return 'Champions League'
  if (id === 'UEL') return 'Europa League'
  if (id === 'UECL') return 'Conference League'
  if (id === 'USC') return 'Supercoppa UEFA'
  if (id === 'ENG-LC') return 'League Cup'
  const l = leagueOf(cupNation(id))
  if (id.endsWith('-SC')) return SUPER[l.id] ?? `Supercoppa, ${l.country}`
  return l.cup
}
const SUPER: Partial<Record<LeagueId, string>> = {
  ITA: 'Supercoppa Italiana', ENG: 'Community Shield', ESP: 'Supercoppa di Spagna', GER: 'Supercoppa di Germania', FRA: 'Supercoppa di Francia',
}

const STAGES: Record<string, string> = {
  Q1: '1° turno preliminare', Q2: '2° turno preliminare', Q3: '3° turno preliminare', PO: 'Spareggi', LP: 'Fase campionato',
  KPO: 'Playoff', R16: 'Ottavi', QF: 'Quarti', SF: 'Semifinali', F: 'Finale',
  N64: 'Trentaduesimi', N32: 'Sedicesimi', N16: 'Ottavi', N8: 'Quarti', N4: 'Semifinali', N2: 'Finale',
}
export const stageName = (s: string) => STAGES[s] ?? STAGES[s.replace(/^L/, 'N')] ?? s

/** "Champions League, Quarti (ritorno)" for a cup fixture. */
export function matchLabel(f: Fixture): string {
  if (!f.comp) return ''
  if (f.stage === 'LP') return `${cupName(f.comp)}, giornata ${SLOTS[f.round].key.slice(2)}`
  if (f.comp === 'USC' || f.comp.endsWith('-SC')) return cupName(f.comp)
  return `${cupName(f.comp)}, ${stageName(f.stage ?? '').toLowerCase()}${f.leg ? (f.leg === 1 ? ' (andata)' : ' (ritorno)') : ''}`
}

const cupOf = (g: Game, id: string) => g.cups.find(c => c.id === id)
/** Seeding: squad level first, then how strong the club's country is in Europe. */
const seed = (g: Game, id: number) => g.teams[id].rep + (g.coeff[g.teams[id].league] ?? 0) / 25
const bySeed = (g: Game, ids: number[]) => [...ids].sort((a, b) => seed(g, b) - seed(g, a) || a - b)
const byTier = (g: Game, ids: number[]) => [...ids].sort((a, b) => g.teams[a].tier - g.teams[b].tier || g.teams[b].rep - g.teams[a].rep || a - b)

/** Goals each side brings from the first leg when this match must produce a winner, else undefined. */
export function aggregate(g: Game, f: Fixture): [number, number] | undefined {
  if (!f.comp) return undefined
  if (f.ko) return [0, 0]
  if (f.leg !== 2) return undefined
  const first = g.fixtures.find(x => x.comp === f.comp && x.stage === f.stage && x.leg === 1 && x.home === f.away && x.away === f.home)
  return first ? [first.ag ?? 0, first.hg ?? 0] : [0, 0]
}

/** Winner of a decided match or tie, home side's point of view for a single match. */
function winnerOf(g: Game, t: Tie): number | undefined {
  const fs = t.fx.map(i => g.fixtures[i])
  const last = fs[fs.length - 1]
  if (!last || last.hg === undefined || last.ag === undefined) return undefined
  let a = 0, b = 0
  for (const f of fs) { const [x, y] = f.home === t.a ? [f.hg!, f.ag!] : [f.ag!, f.hg!]; a += x; b += y }
  if (a !== b) return a > b ? t.a : t.b
  const p = last.pens ?? [1, 0]
  return p[0] > p[1] ? last.home : last.away
}

function addMatch(g: Game, f: Omit<Fixture, 'tier'>): number {
  g.fixtures.push({ ...f, tier: 0 })
  return g.fixtures.length - 1
}

/** Schedule a tie: `slot` for a single match, or `slot`a and `slot`b for two legs. */
function addTie(g: Game, comp: string, stage: string, a: number, b: number, slot: string, legs: 1 | 2, neutral = false): Tie {
  const league = isEuro(comp) || comp === 'USC' ? 'EUR' as const : cupNation(comp)
  const fx = legs === 1
    ? [addMatch(g, { league, comp, stage, round: slotAt(slot), home: a, away: b, ko: true, ...(neutral ? { neutral } : {}) })]
    : [addMatch(g, { league, comp, stage, round: slotAt(slot + 'a'), home: a, away: b, leg: 1 }),
      addMatch(g, { league, comp, stage, round: slotAt(slot + 'b'), home: b, away: a, leg: 2 })]
  return { a, b, fx }
}

function tellMe(g: Game, text: string, ...teams: number[]) {
  if (teams.includes(g.myTeam)) news(g, text, 'club')
}

function announce(g: Game, comp: string, stage: string, ties: Tie[], waiting: number[]) {
  const mine = ties.find(t => t.a === g.myTeam || t.b === g.myTeam)
  if (mine) news(g, `Sorteggio di ${cupName(comp)}, ${stageName(stage).toLowerCase()}: ${g.teams[mine.a].name} – ${g.teams[mine.b].name}.`, 'lega')
  else if (waiting.includes(g.myTeam)) news(g, `${cupName(comp)}: passate direttamente il turno (${stageName(stage).toLowerCase()}).`, 'lega')
}

/** Pair the higher half with the lower half, avoiding clubs of the same country when `apart`. */
function pair(g: Game, ids: number[], rng: Rng, apart: boolean): [number, number][] {
  const s = bySeed(g, ids), half = s.length / 2
  const top = s.slice(0, half)
  let best: [number, number][] = [], score = Infinity
  for (let k = 0; k < (apart ? 80 : 1) && score > 0; k++) {
    const low = shuffle(rng, s.slice(half))
    const bad = apart ? top.filter((t, i) => g.teams[t].league === g.teams[low[i]].league).length : 0
    if (bad < score) { score = bad; best = top.map((t, i) => [t, low[i]]) }
  }
  return best
}

// ---------- prize money, k€ ----------
const PRIZE: Record<EuroId, { start: number; win: number; draw: number; R16: number; QF: number; SF: number; F: number; win_: number }> = {
  UCL: { start: 9300, win: 1050, draw: 350, R16: 5500, QF: 6200, SF: 7500, F: 9200, win_: 3200 },
  UEL: { start: 2150, win: 225, draw: 75, R16: 900, QF: 1250, SF: 2100, F: 3500, win_: 3000 },
  UECL: { start: 1580, win: 200, draw: 65, R16: 400, QF: 650, SF: 1250, F: 2000, win_: 1500 },
}
function pay(g: Game, team: number, amount: number) {
  const k = Math.round(amount)
  g.teams[team].budget += k
  if (team === g.myTeam) g.finance.prizes += k
}

// ---------- national cups ----------
/** Cups with two-legged semifinals. */
const TWO_LEG_SEMI = new Set(['ITA-CUP', 'ESP-CUP', 'ENG-LC', 'GRE-CUP', 'TUR-CUP', 'POR-CUP'])

function newCup(g: Game, id: string, teams: number[]): Cup {
  const c: Cup = { id, teams, alive: [...teams], rounds: [] }
  g.cups.push(c)
  return c
}

const NEXT: Record<number, number> = { 64: 32, 32: 16, 16: 8, 8: 4, 4: 2, 2: 1 }

/** Draw the round that leaves `size / 2` clubs in. The lowest-ranked play, the others wait. */
function drawNational(g: Game, c: Cup, size: number, rng: Rng) {
  const p = c.id.endsWith('-LC') ? 'L' : 'N'
  let target = NEXT[size]
  // Serie A's top eight come in at the last sixteen, as in the real Coppa Italia
  if (c.id === 'ITA-CUP' && size === 64) target = 24
  const alive = byTier(g, c.alive)
  const n = Math.min(Math.floor(alive.length / 2), alive.length - target)
  if (n <= 0) return
  const playing = alive.slice(alive.length - 2 * n), waiting = alive.slice(0, alive.length - 2 * n)
  const seeded = c.id === 'ITA-CUP' || c.id === 'ESP-CUP' || c.id === 'FRA-CUP' && size >= 32
  const drawn: [number, number][] = seeded
    ? (() => { const low = shuffle(rng, playing.slice(n)); return playing.slice(0, n).map((t, i): [number, number] => [t, low[i]]) })()
    : (() => { const s = shuffle(rng, [...playing]); return Array.from({ length: n }, (_, i): [number, number] => [s[2 * i], s[2 * i + 1]]) })()
  const stage = `${p}${size}`
  const two = size === 4 && TWO_LEG_SEMI.has(c.id)
  const ties = drawn.map(([x, y]) => {
    let [a, b] = [x, y]
    // the smaller club hosts, except in Italy where the seeded one does
    if (c.id === 'ITA-CUP' ? false : g.teams[a].tier < g.teams[b].tier) [a, b] = [b, a]
    return addTie(g, c.id, stage, a, b, size === 4 ? (two ? `${p}4` : `${p}4b`) : stage, two ? 2 : 1, size === 2)
  })
  c.rounds.push({ stage, ties })
  c.alive = waiting
  announce(g, c.id, stage, ties, waiting)
}

/** The clubs of a national cup: everyone from that country in the game. */
const nationTeams = (g: Game, league: LeagueId) => byTier(g, g.teams.filter(t => t.league === league).map(t => t.id))

function startNational(g: Game, id: string, league: LeagueId, rng: Rng) {
  const c = newCup(g, id, nationTeams(g, league))
  nextNational(g, c, 64, rng)
}

/** Move on to the first later round that has matches. */
function nextNational(g: Game, c: Cup, from: number, rng: Rng) {
  for (let size = from; size >= 2; size /= 2) {
    const before = c.rounds.length
    drawNational(g, c, size, rng)
    if (c.rounds.length > before) return
  }
}

// ---------- European cups ----------
/** Associations from the strongest to the weakest. */
export const nationRank = (g: Game): LeagueId[] => LEAGUES.map(l => l.id).sort((a, b) => (g.coeff[b] ?? 0) - (g.coeff[a] ?? 0))

export interface Places { ucl: number; uclq: number; uel: number; uelq: number; uecl: number }
/** European places by association rank (1 = best). The first Europa League place (or the first Conference one) goes to the national cup winner. */
export function placesFor(rank: number): Places {
  return {
    ucl: rank <= 4 ? 4 : rank === 5 ? 3 : rank === 6 ? 2 : rank <= 10 ? 1 : 0,
    uclq: rank <= 4 ? 0 : rank >= 11 && rank <= 14 ? 2 : 1,
    uel: rank <= 5 ? 2 : rank <= 7 ? 1 : 0,
    uelq: rank >= 8 && rank <= 20 ? 1 : 0,
    uecl: rank <= 5 ? 1 : 2,
  }
}
export const placesOf = (g: Game, league: LeagueId) => placesFor(nationRank(g).indexOf(league) + 1)

export interface Honours {
  /** final league tables, club ids */
  tables: Map<LeagueId, number[]>
  cupWinner: Map<LeagueId, number>
  /** last season's European champions */
  holders: Partial<Record<EuroId, number>>
}

/** Share out next season's European places and start the qualifying rounds. */
function startEurope(g: Game, h: Honours, rng: Rng) {
  const rank = nationRank(g)
  const used = new Set<number>()
  const direct: Record<EuroId, number[]> = { UCL: [], UEL: [], UECL: [] }
  const pools: Record<string, number[]> = { 'UCL-C': [], 'UCL-L': [], 'UEL-M': [], 'UECL-M': [] }
  const take = (l: LeagueId, cupFirst = false): number | undefined => {
    const w = h.cupWinner.get(l)
    if (cupFirst && w !== undefined && !used.has(w)) { used.add(w); return w }
    const id = (h.tables.get(l) ?? []).find(x => !used.has(x) && g.teams[x].tier === 1)
    if (id !== undefined) used.add(id)
    return id
  }
  const give = (list: number[], id: number | undefined) => { if (id !== undefined) list.push(id) }

  rank.forEach((l, i) => { for (let k = 0; k < placesFor(i + 1).ucl; k++) give(direct.UCL, take(l)) })
  for (const id of [h.holders.UCL, h.holders.UEL]) if (id !== undefined && !used.has(id)) { used.add(id); direct.UCL.push(id) }
  // champions path, then the league path for the best runners-up
  rank.forEach((l, i) => { if (i + 1 >= 11) give(pools['UCL-C'], take(l)) })
  rank.forEach((l, i) => { if (i + 1 >= 5 && i + 1 <= 14) give(pools['UCL-L'], take(l)) })
  // performance places, and those left free by holders who qualified through their league
  for (let i = 0; direct.UCL.length < 29 && i < rank.length; i++) give(direct.UCL, take(rank[i]))
  if (h.holders.UECL !== undefined && !used.has(h.holders.UECL)) { used.add(h.holders.UECL); direct.UEL.push(h.holders.UECL) }
  rank.forEach((l, i) => {
    const p = placesFor(i + 1)
    for (let k = 0; k < p.uel + p.uelq; k++) {
      const id = take(l, k === 0)
      give(direct.UEL.length < 13 && i < 9 ? direct.UEL : pools['UEL-M'], id)
    }
  })
  rank.forEach((l, i) => {
    const p = placesFor(i + 1)
    for (let k = 0; k < p.uecl; k++) give(pools['UECL-M'], take(l, k === 0 && i + 1 > 20))
  })
  for (const id of EURO) newCup(g, id, direct[id])
  g.euroPools = pools
  drawQualifying(g, 'Q1', rng)
}

/** How many clubs each path keeps after each qualifying round. */
const KEEP: Record<string, Partial<Record<string, number>>> = {
  'UCL-C': { Q1: 26, Q2: 16, Q3: 10, PO: 5 },
  'UCL-L': { Q2: 8, Q3: 4, PO: 2 },
  'UEL-M': { Q3: 18, PO: 12 },
  'UECL-M': { Q1: 70, Q2: 62, Q3: 42, PO: 24 },
}
/** Losers of each path's round go on in another cup: a pool, or straight to a league phase. */
const DROP: Record<string, Partial<Record<string, string>>> = {
  'UCL-C': { Q1: 'UECL-M', Q2: 'UEL-M', Q3: 'UEL-M', PO: 'UEL' },
  'UCL-L': { Q2: 'UEL-M', Q3: 'UEL', PO: 'UEL' },
  'UEL-M': { Q3: 'UECL-M', PO: 'UECL' },
  'UECL-M': {},
}

function drawQualifying(g: Game, stage: string, rng: Rng) {
  for (const path of Object.keys(KEEP)) {
    const keep = KEEP[path][stage]
    if (keep === undefined) continue
    const pool = bySeed(g, g.euroPools[path])
    const n = Math.min(Math.floor(pool.length / 2), pool.length - keep)
    if (n <= 0) continue
    const playing = pool.slice(pool.length - 2 * n), waiting = pool.slice(0, pool.length - 2 * n)
    const comp = path.split('-')[0]
    // the seeded club plays the return leg at home
    const ties = pair(g, playing, rng, true).map(([s, u]) => addTie(g, comp, stage, u, s, stage, 2))
    const c = cupOf(g, comp)!
    c.rounds.push({ stage, ties, path })
    for (const id of playing) if (!c.teams.includes(id)) c.teams.push(id)
    g.euroPools[path] = waiting
    announce(g, comp, stage, ties, waiting)
  }
}

function endQualifying(g: Game, stage: string, rng: Rng) {
  for (const comp of EURO) for (const r of cupOf(g, comp)!.rounds.filter(x => x.stage === stage && x.path)) {
    const path = r.path!
    for (const t of r.ties) {
      const w = t.winner!, l = w === t.a ? t.b : t.a
      if (stage === 'PO') cupOf(g, comp)!.alive.push(w)
      else g.euroPools[path].push(w)
      const to = DROP[path][stage]
      earn(g, w, 1)
      tellMe(g, `${cupName(comp)}: turno superato contro ${g.teams[l].name}.`, w)
      tellMe(g, `${cupName(comp)}: eliminati da ${g.teams[w].name}.${to ? ` Si prosegue in ${cupName(to.split('-')[0])}.` : ''}`, l)
      if (!to) continue
      if (to.includes('-')) g.euroPools[to].push(l)
      else cupOf(g, to)!.alive.push(l)
    }
  }
  const next = { Q1: 'Q2', Q2: 'Q3', Q3: 'PO' }[stage]
  if (next) drawQualifying(g, next, rng)
  else {
    // clubs never go missing from a league phase: fill up with the best still out
    const inside = new Set(EURO.flatMap(c => cupOf(g, c)!.alive))
    const spare = bySeed(g, g.teams.map(t => t.id).filter(id => !inside.has(id) && g.teams[id].tier === 1))
    for (const c of EURO) {
      const cup = cupOf(g, c)!
      cup.alive = bySeed(g, cup.alive).slice(0, 36)
      while (cup.alive.length < 36) cup.alive.push(spare.shift()!)
      drawLeaguePhase(g, c, bySeed(g, cup.alive), rng)
    }
  }
}

/** Seat the clubs (already in pot order) in the league phase calendar, keeping compatriots apart where possible. */
function drawLeaguePhase(g: Game, id: EuroId, ranked: number[], rng: Rng) {
  const c = cupOf(g, id)!
  const plan = id === 'UECL' ? PLAN_6 : PLAN_8
  const pot = id === 'UECL' ? 6 : 9
  const games = plan.map(r => Array.from({ length: r.length / 2 }, (_, i): [number, number] => [parseInt(r[2 * i], 36), parseInt(r[2 * i + 1], 36)]))
  const opp: number[][] = Array.from({ length: 36 }, () => [])
  for (const [h, a] of games.flat()) { opp[h].push(a); opp[a].push(h) }
  const seat: number[] = []
  for (let p = 0; p < 36 / pot; p++) seat.push(...shuffle(rng, ranked.slice(p * pot, (p + 1) * pot)))
  const nat = (s: number) => g.teams[seat[s]].league
  const cost = (s: number) => {
    let same = 0
    const seen: Record<string, number> = {}
    for (const o of opp[s]) { if (nat(o) === nat(s)) same += 10; const k = nat(o); seen[k] = (seen[k] ?? 0) + 1; if (seen[k] > 2) same++ }
    return same
  }
  const total = () => { let t = 0; for (let s = 0; s < 36; s++) t += cost(s); return t }
  let now = total()
  for (let k = 0; k < 6000 && now > 0; k++) {
    const p = Math.floor(rng() * (36 / pot)) * pot
    const x = p + Math.floor(rng() * pot), y = p + Math.floor(rng() * pot)
    if (x === y) continue
    ;[seat[x], seat[y]] = [seat[y], seat[x]]
    const next = total()
    if (next <= now) now = next
    else [seat[x], seat[y]] = [seat[y], seat[x]]
  }
  for (const t of seat) if (!c.teams.includes(t)) c.teams.push(t)
  c.teams = [...ranked, ...c.teams.filter(t => !ranked.includes(t))]
  c.alive = [...ranked]
  games.forEach((r, i) => { for (const [h, a] of r) addMatch(g, { league: 'EUR', comp: id, stage: 'LP', round: slotAt(`LP${i + 1}`), home: seat[h], away: seat[a] }) })
  for (const t of ranked) pay(g, t, PRIZE[id].start)
  tellMe(g, `Siete nella fase campionato di ${cupName(id)}.`, ...ranked)
}

export function phaseTable(g: Game, id: string): Row[] {
  const c = cupOf(g, id)
  if (!c) return []
  const rows = new Map<number, Row>()
  const row = (t: number) => { let r = rows.get(t); if (!r) rows.set(t, r = { team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }); return r }
  for (const f of g.fixtures) {
    if (f.comp !== id || f.stage !== 'LP') continue
    const h = row(f.home), a = row(f.away)
    if (f.hg === undefined || f.ag === undefined) continue
    h.p++; a.p++
    h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg
    const res = Math.sign(f.hg - f.ag)
    if (res === 0) { h.d++; a.d++; h.pts++; a.pts++; h.form.push('N'); a.form.push('N') }
    else {
      const [w, l] = res > 0 ? [h, a] : [a, h]
      w.w++; w.pts += 3; w.form.push('V'); l.l++; l.form.push('P')
    }
  }
  return [...rows.values()].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || y.w - x.w || seed(g, y.team) - seed(g, x.team))
}

/** After the league phase: 9th to 24th play off, the top eight wait in the last sixteen. */
function drawPlayoffs(g: Game, id: EuroId, rng: Rng) {
  const c = cupOf(g, id)!
  const t = phaseTable(g, id).map(r => r.team)
  const ties: Tie[] = []
  // ranks 9/10 v 23/24, 11/12 v 21/22, 13/14 v 19/20, 15/16 v 17/18
  for (let k = 0; k < 4; k++) {
    const hi = shuffle(rng, [t[8 + 2 * k], t[9 + 2 * k]]), lo = [t[22 - 2 * k], t[23 - 2 * k]]
    for (const i of [0, 1]) ties.push(addTie(g, id, 'KPO', lo[i], hi[i], 'KPO', 2))
  }
  c.alive = t.slice(0, 8)
  c.rounds.push({ stage: 'KPO', ties })
  for (const x of c.alive) pay(g, x, PRIZE[id].R16)
  tellMe(g, `${cupName(id)}: siete tra le prime otto, dritti agli ottavi!`, ...c.alive)
  tellMe(g, `${cupName(id)}: il cammino si ferma alla fase campionato.`, ...t.slice(24))
  announce(g, id, 'KPO', ties, [])
}

function drawLast16(g: Game, id: EuroId, rng: Rng) {
  const c = cupOf(g, id)!
  const w = c.rounds.find(r => r.stage === 'KPO')!.ties.map(t => t.winner!)
  // fixed bracket: 1/2 meet the winners from 15-18, 3/4 from 13-20, 5/6 from 11-22, 7/8 from 9-24
  const slotsFor = [3, 0, 1, 2] // playoff group for seeds 1/2, 7/8, 5/6, 3/4
  const seeds = [0, 6, 4, 2]
  const halves: [number, number][][] = [[], []]
  seeds.forEach((s, i) => {
    const top = shuffle(rng, [c.alive[s], c.alive[s + 1]])
    const k = slotsFor[i]
    halves[0].push([top[0], w[2 * k]])
    halves[1].push([top[1], w[2 * k + 1]])
  })
  const ties = halves.flat().map(([s, u]) => addTie(g, id, 'R16', u, s, 'R16', 2))
  c.rounds.push({ stage: 'R16', ties })
  c.alive = []
  for (const x of w) pay(g, x, PRIZE[id].R16)
  announce(g, id, 'R16', ties, [])
}

/** Quarter-finals onwards: winners of neighbouring ties meet, as the bracket says. */
function drawBracket(g: Game, id: EuroId, from: 'R16' | 'QF' | 'SF') {
  const c = cupOf(g, id)!
  const w = c.rounds.find(r => r.stage === from)!.ties.map(t => t.winner!)
  const stage = from === 'R16' ? 'QF' : from === 'QF' ? 'SF' : 'F'
  const place = new Map(phaseTable(g, id).map((r, i) => [r.team, i]))
  const ties: Tie[] = []
  for (let i = 0; i < w.length; i += 2) {
    const [x, y] = (place.get(w[i]) ?? 99) < (place.get(w[i + 1]) ?? 99) ? [w[i], w[i + 1]] : [w[i + 1], w[i]]
    ties.push(stage === 'F' ? addTie(g, id, 'F', x, y, 'F', 1, true) : addTie(g, id, stage, y, x, stage, 2))
  }
  c.rounds.push({ stage, ties })
  for (const x of w) pay(g, x, PRIZE[id][stage])
  announce(g, id, stage, ties, [])
}

// ---------- season flow ----------
/** Set up every cup of a new season. Without last season's honours (first season) the European cups start from the real 2026-27 league phases. */
export function startCups(g: Game, rng: Rng, h?: Honours) {
  g.cups = []
  g.euroPools = {}
  for (const l of LEAGUES) if (g.teams.some(t => t.league === l.id)) startNational(g, `${l.id}-CUP`, l.id, rng)
  startNational(g, 'ENG-LC', 'ENG', rng)
  if (!h) {
    const real = start as Record<EuroId | 'holders', number[]>
    const byEa = new Map(g.teams.map(t => [t.ea, t.id]))
    const spare = bySeed(g, g.teams.filter(t => t.tier === 1).map(t => t.id))
    const lists = EURO.map(id => real[id].map(ea => byEa.get(ea)))
    const inside = new Set(lists.flat())
    EURO.forEach((id, i) => {
      newCup(g, id, [])
      const ranked = lists[i].map(x => { if (x !== undefined) return x; const s = spare.find(y => !inside.has(y))!; inside.add(s); return s })
      drawLeaguePhase(g, id, ranked, rng)
    })
    const [a, b] = real.holders.map(ea => byEa.get(ea))
    if (a !== undefined && b !== undefined) superCup(g, 'USC', a, b)
    return
  }
  startEurope(g, h, rng)
  if (h.holders.UCL !== undefined && h.holders.UEL !== undefined) superCup(g, 'USC', h.holders.UCL, h.holders.UEL)
  for (const l of LEAGUES) {
    const table = h.tables.get(l.id)
    if (!table?.length) continue
    const w = h.cupWinner.get(l.id)
    superCup(g, `${l.id}-SC`, table[0], w === undefined || w === table[0] ? table[1] : w)
  }
}

function superCup(g: Game, id: string, a: number, b: number) {
  if (a === b) return
  const c = newCup(g, id, [a, b])
  const tie = addTie(g, id, 'F', a, b, id === 'USC' ? 'USC' : 'SUP', 1, true)
  c.alive = []
  c.rounds.push({ stage: 'F', ties: [tie] })
}

/** The round of a cup that ends in this slot, if any. */
const endsHere = (g: Game, r: CupRound, round: number) => r.ties.length > 0 && g.fixtures[r.ties[0].fx[r.ties[0].fx.length - 1]].round === round

/** After a cup slot has been played: settle ties, pay prizes, draw what comes next. */
export function advanceCups(g: Game, rng: Rng) {
  const slot = SLOTS[g.round]
  if (!slot || slot.kind === 'league') return
  for (const f of g.fixtures) {
    if (f.round !== g.round || f.stage !== 'LP' || !f.comp || !isEuro(f.comp) || f.hg === undefined || f.ag === undefined) continue
    const p = PRIZE[f.comp]
    if (f.hg === f.ag) { pay(g, f.home, p.draw); pay(g, f.away, p.draw) } else pay(g, f.hg > f.ag ? f.home : f.away, p.win)
    for (const [t, r] of [[f.home, f.hg - f.ag], [f.away, f.ag - f.hg]]) earn(g, t, r > 0 ? 2 : r === 0 ? 1 : 0)
  }
  const ended: string[] = []
  for (const c of g.cups) {
    const r = c.rounds[c.rounds.length - 1]
    for (const x of c.rounds.slice(-2)) if (x === r || x.path) if (endsHere(g, x, g.round)) for (const t of x.ties) t.winner = winnerOf(g, t)
    if (!r || !endsHere(g, r, g.round)) continue
    if (r.path) { ended.push(r.stage); continue }
    settle(g, c, r, rng)
  }
  if (ended.length) endQualifying(g, ended[0], rng)
  if (slot.key === 'LP6') drawPlayoffs(g, 'UECL', rng)
  if (slot.key === 'LP8') { drawPlayoffs(g, 'UCL', rng); drawPlayoffs(g, 'UEL', rng) }
}

/** Coefficient points for the club's association, shared among its clubs in Europe. */
function earn(g: Game, team: number, pts: number) {
  const l = g.teams[team].league
  const n = Math.max(1, EURO.flatMap(id => cupOf(g, id)?.teams ?? []).filter(t => g.teams[t].league === l).length)
  g.euroPoints[l] = (g.euroPoints[l] ?? 0) + pts / n
}

function settle(g: Game, c: Cup, r: CupRound, rng: Rng) {
  const winners = r.ties.map(t => t.winner!)
  const name = cupName(c.id)
  const final = r.stage === 'F' || r.stage === 'N2' || r.stage === 'L2'
  for (const t of r.ties) {
    const l = t.winner === t.a ? t.b : t.a
    if (isEuro(c.id)) { earn(g, t.winner!, 3); if (final) pay(g, t.winner!, PRIZE[c.id].win_) }
    else if (c.id !== 'USC') pay(g, t.winner!, leagueOf(cupNation(c.id)).tv * (final ? 4 : 32 / Number(r.stage.slice(1) || 16)) * (c.id.endsWith('-CUP') ? 1 : 0.5))
    if (final) continue
    if (t.winner === g.myTeam) g.board = Math.min(100, g.board + 3)
    tellMe(g, `${name}: ${stageName(r.stage).toLowerCase()} superati, eliminato ${g.teams[l].name}.`, t.winner!)
    tellMe(g, `${name}: eliminati da ${g.teams[t.winner!].name}, ${stageName(r.stage).toLowerCase()}.`, l)
  }
  if (final) {
    const t = r.ties[0]
    c.winner = t.winner
    c.runnerUp = t.winner === t.a ? t.b : t.a
    c.alive = []
    const text = `${name}: vince ${g.teams[c.winner!].name}, battuto in finale ${g.teams[c.runnerUp].name}.`
    if (c.winner === g.myTeam) {
      g.board = Math.min(100, g.board + 15)
      news(g, `Avete vinto: ${name}! Battuto in finale ${g.teams[c.runnerUp].name}.`, 'club')
    } else if (c.runnerUp === g.myTeam || isEuro(c.id) || c.id === 'USC' || cupNation(c.id) === g.teams[g.myTeam]?.league) news(g, text, 'lega', c.runnerUp === g.myTeam)
    return
  }
  if (isEuro(c.id)) {
    if (r.stage === 'KPO') drawLast16(g, c.id, rng)
    else drawBracket(g, c.id, r.stage as 'R16' | 'QF' | 'SF')
    return
  }
  c.alive.push(...winners)
  nextNational(g, c, Number(r.stage.slice(1)) / 2, rng)
}

/** What this season leaves to the next one, read before clubs change division. */
export function honoursOf(g: Game, tables: Map<LeagueId, number[]>): Honours {
  const cupWinner = new Map<LeagueId, number>()
  for (const c of g.cups) if (c.id.endsWith('-CUP') && c.winner !== undefined) cupWinner.set(cupNation(c.id), c.winner)
  const holders: Honours['holders'] = {}
  for (const id of EURO) holders[id] = cupOf(g, id)?.winner
  return { tables, cupWinner, holders }
}

/** A new season for the association ranking: a fifth of the old value makes way for this season's points. */
export function rollCoefficients(g: Game) {
  for (const l of LEAGUES) g.coeff[l.id] = Math.round(((g.coeff[l.id] ?? l.coeff) * 0.8 + (g.euroPoints[l.id] ?? 0)) * 1000) / 1000
  g.euroPoints = {}
}

/** Cups a club still has something to play in. */
export const cupsOf = (g: Game, team: number) => g.cups.filter(c => c.teams.includes(team))
