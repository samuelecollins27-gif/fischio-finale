import type { Game, Player, Team } from './types'
import { int, pick, weighted, type Rng } from './rng'
import { MIN_AT, roundMoney, wageFor } from './players'
import { news } from './news'
import { matchdayFrom } from './calendar'
import { FREE, lend, listPrice, money, sellBlock, transfer, transferWindow, yearsLeft } from './market'
import { expiring } from './talks'

/** Permanent deals and loans between other clubs in a round of open window. */
const DEALS = 33, LOANS = 16
/** Clubs with a full dressing room stop buying */
const AI_MAX = 33

type Squads = Map<number, Player[]>

/** Is he at the right level for the club, neither a passenger nor out of reach? */
const fits = (t: Team, p: Player) => p.skill >= t.rep - 4 && p.skill <= t.rep + 5

/** Clubs that would want him, the ones short in his role first. */
function suitors(g: Game, sq: Squads, p: Player, fee: number): Team[] {
  const room = g.teams.filter(t => t.id !== g.myTeam && t.id !== p.teamId && t.budget >= fee && (sq.get(t.id)?.length ?? 0) < AI_MAX && fits(t, p))
  const short = room.filter(t => sq.get(t.id)!.filter(x => x.pos === p.pos).length <= MIN_AT[p.pos] + 2)
  return short.length ? short : room
}

/** Most moves stay within the country. */
const choose = (rng: Rng, clubs: Team[], home?: string) => weighted(rng, clubs, t => t.league === home ? 6 : 1)
const leagueOfPlayer = (g: Game, p: Player) => g.teams[p.teamId]?.league

/** After each round: bids for my players, deals between other clubs, transfer lists. */
export function aiMarket(g: Game, rng: Rng) {
  // the next round is the one these bids can be answered in
  const next = g.round + 1
  const w = transferWindow({ ...g, round: next })
  g.offers = w.open ? g.offers.filter(o => o.expires >= next) : []
  g.talks = g.talks.filter(t => t.stage !== 'broken' || (t.again ?? 0) > g.season * 100 + next)
    // a deal agreed with a club falls through when the window shuts; free agents and my own players can wait
    .filter(t => w.open || t.stage === 'broken' || t.kind === 'free' || t.kind === 'renew' || g.players.find(p => p.id === t.playerId)?.loan)

  const sq: Squads = new Map(g.teams.map(t => [t.id, []]))
  for (const p of g.players) sq.get(p.teamId)?.push(p)
  const moved = (p: Player, from: number) => {
    if (from !== FREE) sq.set(from, sq.get(from)!.filter(x => x !== p))
    sq.get(p.teamId)!.push(p)
  }

  if (w.open) {
    bidsForMine(g, rng, sq, next)
    aiDeals(g, rng, sq, moved)
  }
  freeAgents(g, rng, sq, moved)

  for (const p of g.players) {
    if (p.teamId === g.myTeam || p.teamId === FREE || p.loan) continue
    if (!p.forSale && rng() < 0.012) p.forSale = true
    else if (p.forSale && rng() < 0.05) p.forSale = false
  }
  const last = Math.min(g.marketRound ?? g.round, g.round)
  g.marketRound = next
  const before = transferWindow({ ...g, round: last })
  if (before.open !== w.open) news(g, w.open ? `Apre il mercato ${w.name}: ${w.rounds} turni per trattare` : `Chiude il mercato ${before.name}. Restano gli svincolati`, 'mercato')
  if ([0.5, 0.85].map(x => Math.round(g.rounds * x)).some(r => last < r && r <= next)) {
    const out = expiring(g)
    if (out.length) news(g, `Contratto in scadenza a giugno: ${out.map(p => p.name).join(', ')}. Senza rinnovo se ne vanno a zero`, 'club')
  }
}

function bidsForMine(g: Game, rng: Rng, sq: Squads, next: number) {
  for (const p of sq.get(g.myTeam) ?? []) {
    if (p.loan) continue
    const has = (kind: 'buy' | 'loan') => g.offers.filter(o => o.playerId === p.id && o.kind === kind)
    // listed players draw interest often; the others now and then, for good money
    if (has('buy').length < 2 && rng() < (p.forSale ? 0.6 : 0.025)) {
      const ask = listPrice(g, p)
      const short = yearsLeft(g, p) === 1 ? 0.75 : 1
      const max = roundMoney(p.value * (p.forSale ? 0.85 + rng() * 0.4 : 1.1 + rng() * 0.6) * short)
      const buyers = suitors(g, sq, p, max).filter(t => !has('buy').some(o => o.teamId === t.id))
      if (buyers.length && (!p.forSale || max >= ask * 0.85)) {
        const t = choose(rng, buyers, leagueOfPlayer(g, p))
        const first = roundMoney(max * (0.8 + rng() * 0.15))
        const amount = p.forSale ? Math.min(ask, first) : first
        g.offers.push({ kind: 'buy', playerId: p.id, teamId: t.id, amount, max, expires: matchdayFrom(next, 2) })
        // the badge already counts the offer itself
        news(g, `${t.name} offre ${money(amount)} per ${p.name}`, 'mercato', false)
      }
    }
    if (p.loanListed && has('loan').length < 2 && rng() < 0.6) {
      const hosts = suitors(g, sq, p, p.value * 0.3).filter(t => p.skill >= t.rep - 3 && !has('loan').some(o => o.teamId === t.id))
      if (hosts.length) {
        const t = choose(rng, hosts, leagueOfPlayer(g, p))
        const option = rng() < 0.35 ? roundMoney(p.value * (0.95 + rng() * 0.3)) : undefined
        g.offers.push({ kind: 'loan', playerId: p.id, teamId: t.id, amount: 0, max: 0, wagePct: pick(rng, [50, 60, 80, 100]), option, expires: matchdayFrom(next, 2) })
        news(g, `${t.name} chiede ${p.name} in prestito`, 'mercato', false)
      }
    }
  }
}

function aiDeals(g: Game, rng: Rng, sq: Squads, moved: (p: Player, from: number) => void) {
  const mine = g.teams[g.myTeam]
  // the papers cover my league and the big names
  const report = (p: Player, from: Team, to: Team, text: string) => {
    if (p.skill >= 82 || [from, to].some(t => t.league === mine.league && t.tier === mine.tier && p.skill >= t.rep)) news(g, text, 'mercato', false)
  }
  const busy = new Set(g.talks.map(t => t.playerId))
  const others = g.players.filter(p => p.teamId !== g.myTeam && p.teamId !== FREE && !p.loan && p.joined !== g.season && !busy.has(p.id))
  const listed = others.filter(p => p.forSale)
  for (let i = 0; i < DEALS && listed.length; i++) {
    const p = pick(rng, listed)
    if (p.joined === g.season || sellBlock(g, p, sq.get(p.teamId))) continue
    const fee = listPrice(g, p)
    const buyers = suitors(g, sq, p, fee * 1.3)
    if (!buyers.length) continue
    const from = g.teams[p.teamId], to = choose(rng, buyers, leagueOfPlayer(g, p))
    transfer(g, p, to.id, fee, Math.max(p.salary, wageFor(p.value)), p.age >= 31 ? 2 : int(rng, 3, 5))
    moved(p, from.id)
    report(p, from, to, `${p.name} passa da ${from.name} a ${to.name} per ${money(fee)}`)
  }
  // big clubs send youngsters out to play
  const young = others.filter(p => p.age <= 22 && p.skill <= g.teams[p.teamId].rep - 5)
  for (let i = 0; i < LOANS && young.length; i++) {
    const p = pick(rng, young)
    if (p.loan || p.joined === g.season || sellBlock(g, p, sq.get(p.teamId))) continue
    const hosts = suitors(g, sq, p, p.value * 0.3)
    if (!hosts.length) continue
    const from = g.teams[p.teamId], to = choose(rng, hosts, leagueOfPlayer(g, p))
    lend(g, p, to.id, 50)
    moved(p, from.id)
    report(p, from, to, `${p.name} va in prestito da ${from.name} a ${to.name}`)
  }
}

/** Free agents find a club a few at a time, all year round. */
function freeAgents(g: Game, rng: Rng, sq: Squads, moved: (p: Player, from: number) => void) {
  const busy = new Set(g.talks.map(t => t.playerId))
  for (const p of g.players) {
    if (p.teamId !== FREE || busy.has(p.id) || rng() > 0.12) continue
    const clubs = suitors(g, sq, p, 0)
    if (!clubs.length) continue
    const to = pick(rng, clubs)
    transfer(g, p, to.id, 0, wageFor(p.value), p.age >= 31 ? 1 : 2)
    moved(p, FREE)
    if (p.skill >= 78) news(g, `${p.name} firma da svincolato con ${to.name}`, 'mercato', false)
  }
}
