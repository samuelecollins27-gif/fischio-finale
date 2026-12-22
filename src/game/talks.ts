import type { Game, Player, Talk } from './types'
import { MAX_SQUAD, roundMoney, wageFor } from './players'
import { news } from './news'
import {
  clubFloor, clubName, findPlayer, fixed, FREE, isMine, lend, listPrice, money, ownerOf, sellBlock, squadOf, squadRank,
  transfer, transferWindow, untouchable, yearsLeft, type Outcome,
} from './market'

/** Players on loan from other clubs I can hold at once. */
export const MAX_LOANS = 6
const TRIES = 4
/** Rounds before a club or a player sits down again after talks broke. */
const COOL_OFF = 4

const clock = (g: Game) => g.season * 100 + g.round
export const talkOf = (g: Game, playerId: number) => g.talks.find(t => t.playerId === playerId)
/** Rounds left before talks can restart, 0 when they can. */
export const coolOff = (g: Game, t?: Talk) => t?.stage === 'broken' ? Math.max(0, (t.again ?? 0) - clock(g)) : 0

function openTalk(g: Game, p: Player, kind: Talk['kind'], stage: Talk['stage']): Talk {
  const before = talkOf(g, p.id)
  g.talks = g.talks.filter(t => t.playerId !== p.id)
  const t: Talk = { playerId: p.id, kind, stage, tries: before?.stage === stage ? before.tries : TRIES, said: '' }
  g.talks.unshift(t)
  return t
}

function lose(g: Game, t: Talk, cost: number, said: string, broken: string): Outcome {
  t.tries -= cost
  if (t.tries <= 0) {
    t.stage = 'broken'
    t.again = clock(g) + COOL_OFF
    t.said = broken
    delete t.counter
  } else t.said = said
  return { ok: false, msg: t.said }
}

/** Walk away. After a refusal they won't start over the next minute with fresh patience. */
export function dropTalk(g: Game, playerId: number) {
  const t = talkOf(g, playerId)
  if (!t || t.stage === 'broken') return
  if (t.tries < TRIES || t.fee) lose(g, t, TRIES, '', 'Hai lasciato la trattativa')
  else g.talks = g.talks.filter(x => x !== t)
}

// ---------- what I can know before bidding ----------

export type Mood = 'lista' | 'aperto' | 'difficile' | 'incedibile'

/** How the club looks at a sale. */
export function clubMood(g: Game, p: Player): { mood: Mood; text: string } {
  if (p.forSale) return { mood: 'lista', text: `In lista trasferimenti: il club chiede ${money(listPrice(g, p))}, ma puoi provare a offrire meno.` }
  if (untouchable(g, p)) return { mood: 'incedibile', text: 'Per il club è incedibile: solo una cifra folle può far cambiare idea.' }
  const rank = squadRank(g, p)
  if (rank < 11) return { mood: 'difficile', text: yearsLeft(g, p) === 1 ? 'È un titolare, ma il contratto scade a giugno e il club potrebbe ascoltare.' : 'È un titolare: il club non vuole venderlo e chiederà più del valore di mercato.' }
  return { mood: 'aperto', text: 'Non è in vendita, ma il club può ascoltare una buona offerta.' }
}

export type Interest = 0 | 1 | 2 | 3
export const INTEREST = ['Nessuno', 'Basso', 'Buono', 'Alto']

/** Does the player want to come? It depends on how far my club is below his level and his current club. */
export function interest(g: Game, p: Player, loan = false): Interest {
  const me = g.teams[g.myTeam]
  let gap = p.skill - me.rep - (me.tier === 1 ? 0 : -3)
  if (p.teamId === FREE) gap -= 4
  // leaving a bigger club is a step down
  else gap += Math.max(0, g.teams[p.teamId].rep - me.rep - 1) * 0.8
  if (p.forSale) gap -= 1
  if (p.age >= 32) gap -= 2
  if (loan) gap -= 2
  return gap <= 2 ? 3 : gap <= 6 ? 2 : gap <= 10 ? 1 : 0
}

/** Wage below which he won't sign. A longer deal costs less if he is young, more if he isn't sure. */
export function wageFloor(g: Game, p: Player, years: number, renewing = false): number {
  const market = Math.max(wageFor(p.value), p.teamId === FREE ? p.salary * 0.7 : p.salary * (renewing ? 1 : 1.05))
  const want = p.age >= 31 ? 2 : p.age <= 22 ? 4 : 3
  const reluctance = renewing ? 1 : [1.6, 1.35, 1.12, 1][interest(g, p)]
  return Math.max(1, Math.round(market * reluctance * (1 + 0.05 * Math.abs(years - want)) * (0.97 + fixed(g, p, 5) * 0.1)))
}

/** What the agent asks for when talks open. */
export const wageAsk = (g: Game, p: Player, years: number, renewing = false) => Math.max(1, Math.ceil(wageFloor(g, p, years, renewing) * 1.18))

/** Contract lengths he can sign, in seasons counting this one. A renewal has to go past the current deadline. */
export function yearOptions(g: Game, p: Player, renewing = false): number[] {
  const max = p.age >= 34 ? 1 : p.age >= 31 ? 3 : 5
  const from = renewing ? Math.max(2, yearsLeft(g, p)) : 1
  const to = renewing ? Math.min(5, max + 1) : max
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)
}

/** Why I can't open talks for this player now, or null. */
export function talkBlock(g: Game, p: Player, loan = false): string | null {
  const w = transferWindow(g)
  const wait = coolOff(g, talkOf(g, p.id))
  if (wait) return `Trattativa interrotta: si può riprovare tra ${wait} ${wait === 1 ? 'turno' : 'turni'}.`
  if (p.loan) return `È in prestito da ${clubName(g, p.loan.from)}: se ne riparla a fine stagione.`
  if (p.teamId !== FREE && !w.open) return `Il mercato ${w.name} apre tra ${w.rounds} ${w.rounds === 1 ? 'turno' : 'turni'}.`
  if (squadOf(g, g.myTeam).length >= MAX_SQUAD) return `La tua rosa ha già ${MAX_SQUAD} giocatori.`
  if (p.teamId !== FREE) {
    if (p.joined === g.season) return `${clubName(g, p.teamId)} lo ha appena preso e non lo cede in questa stagione.`
    const block = sellBlock(g, p)
    if (block) return `${clubName(g, p.teamId)} non tratta: ${block}.`
  }
  if (interest(g, p, loan) === 0) return 'Non è interessato: vuole un club di livello più alto.'
  if (loan) {
    if (p.teamId === FREE) return 'È svincolato: puoi solo offrirgli un contratto.'
    if (g.players.filter(x => x.loan && x.teamId === g.myTeam).length >= MAX_LOANS) return `Hai già ${MAX_LOANS} giocatori in prestito.`
    if (p.age > 21 && !p.forSale && squadRank(g, p) < 11) return 'È un titolare: il club non lo presta.'
    if (squadRank(g, p) < 5) return 'È troppo importante: il club non lo presta.'
  }
  return null
}

// ---------- with the club ----------

/** Send a bid. The club answers at once: yes, a counter-offer, or a no that costs patience. */
export function bid(g: Game, playerId: number, amount: number): Outcome {
  const p = findPlayer(g, playerId)
  if (!p || p.teamId === g.myTeam || p.teamId === FREE) return { ok: false, msg: 'Giocatore non disponibile' }
  const block = talkBlock(g, p)
  if (block) return { ok: false, msg: block }
  if (g.teams[g.myTeam].budget < amount) return { ok: false, msg: 'Non hai abbastanza budget per questa offerta' }
  let t = talkOf(g, p.id)
  if (t?.stage === 'player') return { ok: false, msg: 'Il club ha già accettato: manca il contratto' }
  if (!t || t.kind !== 'buy' || t.stage !== 'club') t = openTalk(g, p, 'buy', 'club')
  const club = clubName(g, p.teamId)
  const floor = clubFloor(g, p)
  if (amount >= floor) {
    t.stage = 'player'
    t.fee = amount
    t.tries = TRIES
    delete t.counter
    t.said = `${club} accetta ${money(amount)}. Ora tocca a ${p.name}: trova l'accordo sul contratto.`
    return { ok: true, msg: t.said }
  }
  const ratio = amount / floor
  const broken = `${club} chiude la trattativa per ${p.name}`
  if (ratio < 0.6) return lose(g, t, 2, 'Offerta giudicata offensiva: il club si aspetta tutt\'altra cifra.', broken)
  if (ratio < 0.8) return lose(g, t, 1, `${club} rifiuta: l'offerta è lontana da quello che vogliono.`, broken)
  // the more we talk, the closer they come to what they would really take
  const next = roundMoney(floor * (1.02 + 0.05 * (t.tries - 1)))
  t.counter = Math.min(t.counter ?? Infinity, p.forSale ? Math.min(next, listPrice(g, p)) : next)
  return lose(g, t, 1, `${club} apprezza l'offerta e rilancia: chiede ${money(t.counter)}.`, broken)
}

/** Share of the wages the club wants covered to lend him. */
function loanShare(g: Game, p: Player, option: boolean) {
  const base = p.age <= 21 ? 40 : squadRank(g, p) >= 18 || p.forSale ? 50 : 80
  return Math.min(100, Math.round((base + (option ? 15 : 0) + fixed(g, p, 6) * 20) / 10) * 10)
}

/** Price the owner writes into a loan with an option to buy. */
export const optionPrice = (g: Game, p: Player) => roundMoney(clubFloor(g, p) * 1.1)

/** Ask for a loan until June, paying part of the wages, with or without an option to buy. */
export function bidLoan(g: Game, playerId: number, wagePct: number, option: boolean): Outcome {
  const p = findPlayer(g, playerId)
  if (!p || p.teamId === g.myTeam) return { ok: false, msg: 'Giocatore non disponibile' }
  const block = talkBlock(g, p, true)
  if (block) return { ok: false, msg: block }
  let t = talkOf(g, p.id)
  if (t?.stage === 'player') return { ok: false, msg: 'Il club ha già accettato la vendita: manca il contratto' }
  if (!t || t.kind !== 'loan') t = openTalk(g, p, 'loan', 'club')
  const club = clubName(g, p.teamId)
  const need = loanShare(g, p, option)
  if (wagePct >= need) {
    const price = option ? optionPrice(g, p) : undefined
    lend(g, p, g.myTeam, wagePct, price)
    news(g, `${p.name} arriva in prestito da ${club}${price ? `, riscatto fissato a ${money(price)}` : ''}`, 'mercato')
    return { ok: true, msg: `${p.name} è tuo in prestito fino a giugno` }
  }
  t.counter = need
  return lose(g, t, 1, `${club} lo presta solo se paghi almeno il ${need}% dell'ingaggio.`, `${club} preferisce tenersi ${p.name}`)
}

// ---------- with the player ----------

/** Start talks that skip the club: a free agent, a renewal, or the option on a loan. */
export function openContract(g: Game, playerId: number): Outcome {
  const p = findPlayer(g, playerId)
  if (!p) return { ok: false, msg: 'Giocatore non disponibile' }
  const wait = coolOff(g, talkOf(g, p.id))
  if (wait) return { ok: false, msg: `Il suo agente non vuole parlarne per altri ${wait} turni` }
  if (p.teamId === FREE) {
    const block = talkBlock(g, p)
    if (block) return { ok: false, msg: block }
    openTalk(g, p, 'free', 'player').said = `${p.name} è svincolato: si tratta solo sull'ingaggio.`
  } else if (p.teamId === g.myTeam && p.loan) {
    if (!p.loan.option) return { ok: false, msg: 'Il prestito non prevede il riscatto' }
    if (g.teams[g.myTeam].budget < p.loan.option) return { ok: false, msg: `Per il riscatto servono ${money(p.loan.option)}` }
    const t = openTalk(g, p, 'buy', 'player')
    t.fee = p.loan.option
    t.said = `Riscatto a ${money(p.loan.option)}: manca l'accordo con ${p.name}.`
  } else if (p.teamId === g.myTeam) {
    if (!yearOptions(g, p, true).length) return { ok: false, msg: 'Ha già un contratto lungo per la sua età' }
    openTalk(g, p, 'renew', 'player').said = `L'agente di ${p.name} è pronto a parlare del rinnovo.`
  } else return { ok: false, msg: 'Prima serve l\'accordo con il club' }
  return { ok: true, msg: talkOf(g, p.id)!.said }
}

/** Offer a contract. On a yes the deal is done. */
export function offerContract(g: Game, playerId: number, wage: number, years: number): Outcome {
  const p = findPlayer(g, playerId)
  const t = talkOf(g, playerId)
  if (!p || !t || t.stage !== 'player') return { ok: false, msg: 'La trattativa non è aperta' }
  const me = g.teams[g.myTeam]
  const renewing = t.kind === 'renew'
  const fee = t.fee ?? 0
  if (!yearOptions(g, p, renewing).includes(years)) return { ok: false, msg: 'Durata del contratto non possibile' }
  if (!renewing) {
    if (me.budget < fee) return { ok: false, msg: `Non hai più i ${money(fee)} concordati con il club` }
    if (p.teamId !== me.id && squadOf(g, me.id).length >= MAX_SQUAD) return { ok: false, msg: `La rosa ha già ${MAX_SQUAD} giocatori` }
    if (t.kind === 'buy' && !p.loan) {
      const block = !transferWindow(g).open ? 'il mercato è chiuso' : sellBlock(g, p)
      if (block) return { ok: false, msg: `Affare saltato: ${block}` }
    }
  }
  const floor = wageFloor(g, p, years, renewing)
  if (wage < floor) {
    const broken = `${p.name} interrompe la trattativa`
    if (wage < floor * 0.7) return lose(g, t, 2, 'L\'agente non la prende bene: la proposta è troppo bassa.', broken)
    t.counter = Math.max(floor, Math.ceil(floor * (1 + 0.05 * (t.tries - 1))))
    return lose(g, t, 1, `L'agente chiede ${money(t.counter)} a turno fino al ${g.season + years}.`, broken)
  }
  if (renewing) {
    p.salary = wage
    p.until = g.season + years
    g.talks = g.talks.filter(x => x !== t)
    news(g, `${p.name} rinnova fino al ${p.until}`, 'mercato')
    return { ok: true, msg: `${p.name} ha rinnovato fino al ${p.until}` }
  }
  const from = ownerOf(p)
  transfer(g, p, me.id, fee, wage, years)
  g.watch = g.watch.filter(id => id !== p.id)
  news(g, from === FREE ? `${p.name} firma da svincolato fino al ${p.until}` : `Acquistato ${p.name} da ${clubName(g, from)} per ${money(fee)}`, 'mercato')
  return { ok: true, msg: `${p.name} è un tuo giocatore, contratto fino al ${p.until}` }
}

/** My players whose contract ends this June. */
export const expiring = (g: Game) => g.players.filter(p => isMine(g, p) && p.until <= g.season + 1)
