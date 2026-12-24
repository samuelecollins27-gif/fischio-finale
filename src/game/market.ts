import type { Game, Offer, Player } from './types'
import { int, seeded, type Rng } from './rng'
import { MAX_SQUAD, MIN_AT, MIN_SQUAD, roundMoney } from './players'
import { news } from './news'
import { monthNow, potentialFor, record } from './growth'
import { worthOf } from './worth'
import { LEAGUE_ROUNDS, SLOTS } from './calendar'

/** teamId of a player without a club */
export const FREE = -1
export type Outcome = { ok: boolean; msg: string }

export const squadOf = (g: Game, teamId: number) => g.players.filter(p => p.teamId === teamId)
export const findPlayer = (g: Game, id: number) => g.players.find(p => p.id === id)
/** The club that holds the contract: on loan it isn't the one he plays for. */
export const ownerOf = (p: Player) => p.loan ? p.loan.from : p.teamId
export const isMine = (g: Game, p: Player) => ownerOf(p) === g.myTeam
export const clubName = (g: Game, id: number) => id === FREE ? 'Svincolato' : g.teams[id].name

/** A number 0–1 that stays the same for a player all season, so a club doesn't change its mind when asked twice. */
export const fixed = (g: Game, p: Player, salt = 0) => seeded(p.id * 7919 + g.season * 104729 + salt * 1299709)()

// ---------- transfer windows ----------

/** First and last day (month-day) of the summer and winter windows. */
const SUMMER_END = '09-01', WINTER_END = '02-02'
const firstSlotAfter = (day: string) => {
  const o = (d: string) => (Number(d.slice(0, 2)) >= 7 ? '0' : '1') + d
  return SLOTS.findIndex(s => o(s.date) > o(day))
}
const SUMMER = firstSlotAfter(SUMMER_END), WINTER = firstSlotAfter('01-01'), CLOSED = firstSlotAfter(WINTER_END)

export interface Window { open: boolean; name: 'estivo' | 'invernale'; /** rounds left if open, rounds to wait if closed */ rounds: number }

/** Summer window until 1 September, winter window from 2 January to 2 February. */
export function transferWindow(g: Game): Window {
  if (g.round < SUMMER) return { open: true, name: 'estivo', rounds: SUMMER - g.round }
  if (g.round < WINTER) return { open: false, name: 'invernale', rounds: WINTER - g.round }
  if (g.round < CLOSED) return { open: true, name: 'invernale', rounds: CLOSED - g.round }
  return { open: false, name: 'estivo', rounds: Math.max(1, g.rounds - g.round) }
}

// ---------- contracts and wages ----------

/** Seasons left, the current one included. */
export const yearsLeft = (g: Game, p: Player) => Math.max(1, p.until - g.season)

/** Contract length nobody publishes: longer for the young, short for veterans. */
function contractFor(g: Game, p: Player): number {
  const r = fixed(g, p, 1)
  const [min, max] = p.age <= 23 ? [2, 5] : p.age <= 29 ? [1, 5] : p.age <= 32 ? [1, 3] : [1, 2]
  return g.season + min + Math.floor(r * (max - min + 1))
}

/** Fill in what a new game or an older save doesn't have yet. */
export function ensureMarket(g: Game) {
  g.talks ??= []
  g.watch ??= []
  // bids saved by the first version of the market have no kind: they were gone by the next round anyway
  g.offers = g.offers.filter(o => o.kind)
  const month = monthNow(g)
  for (const p of g.players) {
    if (!p.until) p.until = contractFor(g, p)
    p.pot ??= potentialFor(p, worthOf(p.ea))
    if (!p.hist) record(p, month)
  }
}

/** What each club pays per round, loans split between owner and host. */
export function wageBill(g: Game): Map<number, number> {
  const bill = new Map<number, number>()
  const add = (id: number, k: number) => { if (id !== FREE) bill.set(id, (bill.get(id) ?? 0) + k) }
  for (const p of g.players) {
    const host = wageShare(p)
    add(p.teamId, host)
    if (p.loan) add(p.loan.from, p.salary - host)
  }
  return bill
}

/** The part of his wages paid by the club he plays for. */
export const wageShare = (p: Player) => p.loan ? Math.round(p.salary * p.loan.wagePct / 100) : p.salary

/** Half of the wages still due, to end a contract by mutual consent. */
export function releaseCost(g: Game, p: Player): number {
  // wages are paid on league matchdays only
  const left = SLOTS.slice(g.round).filter(s => s.kind === 'league').length
  const rounds = left + (yearsLeft(g, p) - 1) * LEAGUE_ROUNDS
  return roundMoney(p.salary * rounds * 0.5)
}

// ---------- prices ----------

/** Players close to the end of their contract cost less. */
const contractFactor = (g: Game, p: Player) => [0.65, 0.88, 1, 1.08, 1.12][Math.min(5, yearsLeft(g, p)) - 1]

/** Public price of a player on the transfer list. */
export function listPrice(g: Game, p: Player): number {
  if (isMine(g, p)) return p.ask ?? p.value
  return roundMoney(p.value * (0.9 + fixed(g, p, 2) * 0.25) * contractFactor(g, p))
}

/** Place in the club's squad by rating, 0 is the best. */
export function squadRank(g: Game, p: Player): number {
  return squadOf(g, p.teamId).filter(x => x.skill > p.skill).length
}

export const untouchable = (g: Game, p: Player) => !p.forSale && p.teamId !== FREE && squadRank(g, p) < 2 && yearsLeft(g, p) > 1 && fixed(g, p, 3) < 0.6

/** The least the club would take. Never shown: I find out by bidding. */
export function clubFloor(g: Game, p: Player): number {
  if (p.forSale) return roundMoney(listPrice(g, p) * 0.92)
  const rank = squadRank(g, p)
  const weight = rank < 3 ? 1.9 : rank < 11 ? 1.45 : rank < 18 ? 1.15 : 0.95
  const young = p.age <= 21 && rank < 18 ? 1.15 : 1
  return roundMoney(p.value * weight * young * contractFactor(g, p) * (untouchable(g, p) ? 1.5 : 1) * (0.92 + fixed(g, p, 4) * 0.16))
}

/** Why a club would refuse to let a player go, or null. */
export function sellBlock(g: Game, p: Player, squad = squadOf(g, p.teamId)): string | null {
  if (p.loan) return 'è in prestito'
  if (squad.length <= MIN_SQUAD) return 'rosa troppo corta'
  if (squad.filter(x => x.pos === p.pos).length <= MIN_AT[p.pos]) return 'non ci sono ricambi nel ruolo'
  return null
}

// ---------- moving players ----------

/** Clear everything tied to the club he leaves. */
function leave(g: Game, p: Player, to: number) {
  // an empty place (-1) rather than a shorter list: the others keep their positions on the pitch
  for (const id of [p.teamId, to]) if (id !== FREE) g.teams[id].lineup = g.teams[id].lineup.map(x => x === p.id ? -1 : x)
  p.teamId = to
  p.forSale = false
  delete p.ask
  delete p.loanListed
  g.offers = g.offers.filter(o => o.playerId !== p.id)
  g.talks = g.talks.filter(t => t.playerId !== p.id)
}

export function pay(g: Game, from: number, to: number, fee: number) {
  if (from !== FREE) g.teams[from].budget -= fee
  if (to !== FREE) g.teams[to].budget += fee
  if (from === g.myTeam) g.finance.transfers -= fee
  if (to === g.myTeam) g.finance.transfers += fee
}

/** Permanent move, with a new contract. */
export function transfer(g: Game, p: Player, to: number, fee: number, salary: number, years: number) {
  const owner = ownerOf(p)
  if (owner !== FREE) pay(g, to, owner, fee)
  leave(g, p, to)
  delete p.loan
  p.salary = salary
  p.until = g.season + years
  p.joined = g.season
}

/** Loan until the end of the season. */
export function lend(g: Game, p: Player, to: number, wagePct: number, option?: number) {
  const from = p.teamId
  leave(g, p, to)
  p.loan = { from, wagePct, ...(option ? { option } : {}) }
}

export function release(g: Game, playerId: number): Outcome {
  const p = findPlayer(g, playerId)
  if (!p || p.teamId !== g.myTeam) return { ok: false, msg: 'Il giocatore non è nella tua rosa' }
  const block = sellBlock(g, p)
  if (block) return { ok: false, msg: `Non puoi svincolarlo: ${block}` }
  const cost = releaseCost(g, p)
  const me = g.teams[g.myTeam]
  if (me.budget < cost) return { ok: false, msg: `Per la rescissione servono ${money(cost)}` }
  pay(g, g.myTeam, FREE, cost)
  leave(g, p, FREE)
  news(g, `Contratto rescisso con ${p.name}: buonuscita di ${money(cost)}`, 'mercato')
  return { ok: true, msg: `${p.name} è svincolato` }
}

export function setListed(g: Game, playerId: number, listed: boolean, ask?: number) {
  const p = findPlayer(g, playerId)
  if (!p || p.teamId !== g.myTeam || p.loan) return
  p.forSale = listed
  if (listed && ask) p.ask = ask
  else delete p.ask
  if (!listed) g.offers = g.offers.filter(o => o.playerId !== p.id || o.kind !== 'buy')
}

export function setLoanListed(g: Game, playerId: number, listed: boolean) {
  const p = findPlayer(g, playerId)
  if (!p || p.teamId !== g.myTeam || p.loan) return
  if (listed) p.loanListed = true
  else {
    delete p.loanListed
    g.offers = g.offers.filter(o => o.playerId !== p.id || o.kind !== 'loan')
  }
}

export function toggleWatch(g: Game, playerId: number) {
  g.watch = g.watch.includes(playerId) ? g.watch.filter(id => id !== playerId) : [...g.watch, playerId]
}

// ---------- bids for my players ----------

const findOffer = (g: Game, o: Offer) => g.offers.find(x => x.playerId === o.playerId && x.teamId === o.teamId && x.kind === o.kind)

export function acceptOffer(g: Game, offer: Offer): Outcome {
  const o = findOffer(g, offer)
  const p = o && findPlayer(g, o.playerId)
  if (!o || !p || p.teamId !== g.myTeam) return { ok: false, msg: 'L\'offerta non è più valida' }
  const block = sellBlock(g, p)
  if (block) return { ok: false, msg: `Non puoi cederlo: ${block}` }
  const to = g.teams[o.teamId]
  if (squadOf(g, to.id).length >= MAX_SQUAD) return { ok: false, msg: `${to.name} ha completato la rosa` }
  if (o.kind === 'loan') {
    lend(g, p, to.id, o.wagePct ?? 100, o.option)
    news(g, `${p.name} va in prestito: ${to.name} paga il ${o.wagePct}% dell'ingaggio${o.option ? `, riscatto fissato a ${money(o.option)}` : ''}`, 'mercato')
    return { ok: true, msg: `${p.name} in prestito a ${to.name} fino a giugno` }
  }
  if (to.budget < o.amount) return { ok: false, msg: `${to.name} non ha più i soldi` }
  const fee = o.amount
  transfer(g, p, to.id, fee, p.salary, p.age >= 31 ? 2 : 4)
  news(g, `${p.name} ceduto a ${to.name} per ${money(fee)}`, 'mercato')
  return { ok: true, msg: `${p.name} ceduto a ${to.name} per ${money(fee)}` }
}

export function rejectOffer(g: Game, offer: Offer) {
  const o = findOffer(g, offer)
  g.offers = g.offers.filter(x => x !== o)
}

/** Ask the bidding club for more: they pay, meet me halfway or walk away. */
export function counterOffer(g: Game, offer: Offer, amount: number): Outcome {
  const o = findOffer(g, offer)
  if (!o || o.kind !== 'buy') return { ok: false, msg: 'L\'offerta non è più valida' }
  const to = g.teams[o.teamId].name
  if (o.final && amount > o.amount) return { ok: false, msg: `${to} non va oltre ${money(o.amount)}` }
  if (amount <= o.max) {
    o.amount = Math.max(o.amount, amount)
    return acceptOffer(g, o)
  }
  if (amount > o.max * 1.3) {
    rejectOffer(g, o)
    return { ok: false, msg: `${to} giudica la richiesta fuori mercato e si ritira` }
  }
  o.amount = Math.max(o.amount, roundMoney(o.max))
  o.final = true
  return { ok: false, msg: `${to} arriva a ${money(o.amount)}: è l'ultima offerta` }
}

// ---------- end of the season ----------

/** Loans end, then expired contracts are renewed or the players leave for nothing. */
export function closeContracts(g: Game, rng: Rng) {
  for (const p of g.players) {
    if (!p.loan) continue
    const { from } = p.loan
    const host = p.teamId
    // regular football makes youngsters better
    if (p.age <= 22 && p.apps >= 15) p.skill = Math.min(95, p.skill + int(rng, 1, 2))
    leave(g, p, from)
    delete p.loan
    if (from === g.myTeam) news(g, `${p.name} torna dal prestito: ${p.apps} presenze e ${p.goals} gol con ${g.teams[host].name}`, 'mercato')
    else if (host === g.myTeam) news(g, `Finisce il prestito di ${p.name}, che torna a ${g.teams[from].name}`, 'mercato')
  }
  delete g.marketRound
  const lost: string[] = []
  for (const p of g.players) {
    if (p.teamId === FREE || p.until > g.season + 1) continue
    if (p.teamId === g.myTeam) {
      lost.push(p.name)
      leave(g, p, FREE)
    } else if (p.age < 33 ? rng() < 0.88 : rng() < 0.6) {
      p.until = g.season + 1 + (p.age >= 31 ? int(rng, 1, 2) : int(rng, 2, 4))
    } else leave(g, p, FREE)
  }
  if (lost.length) news(g, `Contratto scaduto, lasciano il club: ${lost.join(', ')}`, 'mercato')
}

export function money(k: number): string {
  const sign = k < 0 ? '−' : ''
  const a = Math.abs(k)
  if (a >= 1000) return `${sign}${(a / 1000).toLocaleString('it-IT', { maximumFractionDigits: a >= 10000 ? 1 : 2 })} M€`
  return `${sign}${Math.round(a)} k€`
}
