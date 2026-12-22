import type { Game, Player } from './types'
import { pick, type Rng } from './rng'
import { MAX_SQUAD, MIN_AT, MIN_SQUAD, roundMoney } from './players'
import { news } from './news'

export interface Offer { playerId: number; teamId: number; amount: number }

export const squadOf = (g: Game, teamId: number) => g.players.filter(p => p.teamId === teamId)

export function askingPrice(g: Game, p: Player): number {
  if (p.forSale) return p.value
  const squad = squadOf(g, p.teamId).sort((a, b) => b.skill - a.skill)
  const star = squad.indexOf(p) < 3
  return roundMoney(p.value * (star ? 2.2 : 1.5))
}

/** Why a club would refuse to let a player go, or null. */
export function sellBlock(g: Game, p: Player): string | null {
  const squad = squadOf(g, p.teamId)
  if (squad.length <= MIN_SQUAD) return 'rosa troppo corta per vendere'
  if (squad.filter(x => x.pos === p.pos).length <= MIN_AT[p.pos]) return 'non ha ricambi nel ruolo'
  return null
}

function move(g: Game, p: Player, to: number, fee: number) {
  g.teams[p.teamId].budget += fee
  g.teams[to].budget -= fee
  if (p.teamId === g.myTeam) g.finance.transfers += fee
  if (to === g.myTeam) g.finance.transfers -= fee
  for (const t of [g.teams[p.teamId], g.teams[to]]) t.lineup = t.lineup.map(id => id === p.id ? -1 : id)
  p.teamId = to
  p.forSale = false
  g.offers = g.offers.filter(o => o.playerId !== p.id)
}

export function buy(g: Game, playerId: number): { ok: boolean; msg: string } {
  const p = g.players.find(x => x.id === playerId)
  if (!p || p.teamId === g.myTeam) return { ok: false, msg: 'Giocatore non disponibile' }
  const price = askingPrice(g, p)
  const me = g.teams[g.myTeam]
  if (squadOf(g, me.id).length >= MAX_SQUAD) return { ok: false, msg: `La rosa ha già ${MAX_SQUAD} giocatori` }
  if (me.budget < price) return { ok: false, msg: 'Budget insufficiente' }
  const block = sellBlock(g, p)
  if (block) return { ok: false, msg: `${g.teams[p.teamId].name} rifiuta: ${block}` }
  const from = g.teams[p.teamId].name
  move(g, p, me.id, price)
  news(g, `Acquistato ${p.name} da ${from}`, 'mercato')
  return { ok: true, msg: `${p.name} è tuo` }
}

/** Sell straight away for 70% of value to whoever can pay. */
export function quickSell(g: Game, playerId: number, rng: Rng): { ok: boolean; msg: string } {
  const p = g.players.find(x => x.id === playerId)
  if (!p || p.teamId !== g.myTeam) return { ok: false, msg: 'Giocatore non tuo' }
  const block = sellBlock(g, p)
  if (block) return { ok: false, msg: `Impossibile: ${block}` }
  const fee = roundMoney(p.value * 0.7)
  const buyers = g.teams.filter(t => t.id !== g.myTeam && t.budget >= fee && squadOf(g, t.id).length < MAX_SQUAD)
  if (!buyers.length) return { ok: false, msg: 'Nessun club può pagarlo' }
  const to = pick(rng, buyers)
  move(g, p, to.id, fee)
  news(g, `${p.name} ceduto a ${to.name}`, 'mercato')
  return { ok: true, msg: `${p.name} ceduto a ${to.name}` }
}

export function acceptOffer(g: Game, o: Offer): { ok: boolean; msg: string } {
  const p = g.players.find(x => x.id === o.playerId)
  if (!p || p.teamId !== g.myTeam) return { ok: false, msg: 'Offerta scaduta' }
  const block = sellBlock(g, p)
  if (block) return { ok: false, msg: `Impossibile: ${block}` }
  if (g.teams[o.teamId].budget < o.amount) return { ok: false, msg: 'Il club non ha più i soldi' }
  move(g, p, o.teamId, o.amount)
  news(g, `${p.name} ceduto a ${g.teams[o.teamId].name}`, 'mercato')
  return { ok: true, msg: `${p.name} ceduto a ${g.teams[o.teamId].name}` }
}

/** Between rounds: offers for your listed players, AI deals, list churn. */
export function aiMarket(g: Game, rng: Rng) {
  g.offers = []
  const ai = g.teams.filter(t => t.id !== g.myTeam)
  for (const p of g.players.filter(x => x.teamId === g.myTeam && x.forSale)) {
    if (rng() > 0.45) continue
    const amount = roundMoney(p.value * (0.75 + rng() * 0.45))
    const bidders = ai.filter(t => t.budget >= amount && squadOf(g, t.id).length < MAX_SQUAD)
    if (bidders.length) {
      const t = pick(rng, bidders)
      g.offers.push({ playerId: p.id, teamId: t.id, amount })
      news(g, `${t.name} offre ${money(amount)} per ${p.name}`, 'mercato')
    }
  }
  // AI teams buying from each other
  if (rng() < 0.5) {
    const listed = g.players.filter(p => p.forSale && p.teamId !== g.myTeam)
    const p = listed.length ? pick(rng, listed) : undefined
    if (p && !sellBlock(g, p)) {
      const buyers = ai.filter(t => t.id !== p.teamId && t.budget >= p.value * 1.5 && squadOf(g, t.id).length < 25)
      if (buyers.length) {
        const to = pick(rng, buyers)
        news(g, `Mercato: ${p.name} passa da ${g.teams[p.teamId].short} a ${to.short}`, 'mercato')
        move(g, p, to.id, p.value)
      }
    }
  }
  for (const p of g.players) {
    if (p.teamId === g.myTeam) continue
    if (!p.forSale && rng() < 0.012) p.forSale = true
    else if (p.forSale && rng() < 0.05) p.forSale = false
  }
}

export function money(k: number): string {
  const sign = k < 0 ? '−' : ''
  const a = Math.abs(k)
  if (a >= 1000) return `${sign}${(a / 1000).toLocaleString('it-IT', { maximumFractionDigits: a >= 10000 ? 1 : 2 })} M€`
  return `${sign}${Math.round(a)} k€`
}
