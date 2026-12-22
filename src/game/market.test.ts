import { describe, expect, it } from 'vitest'
import type { Game, Player } from './types'
import { newGame } from './generate'
import { endSeason, finishRound, seasonOver, startRound } from './season'
import { seeded } from './rng'
import { acceptOffer, clubFloor, counterOffer, FREE, listPrice, release, releaseCost, sellBlock, setListed, setLoanListed, squadOf, squadRank, transferWindow, wageBill } from './market'
import { bid, bidLoan, dropTalk, interest, offerContract, openContract, talkBlock, talkOf, wageFloor, yearOptions } from './talks'
import { migrate } from './migrate'

function career(seed: number, club = 'Inter'): Game {
  const g = newGame(seed)
  g.myTeam = g.teams.find(t => t.name === club)!.id
  g.teams[g.myTeam].budget = 1_000_000
  return g
}
const target = (g: Game, ok: (p: Player) => boolean, loan = false) => g.players.find(p => p.teamId !== g.myTeam && ok(p) && !talkBlock(g, p, loan))!

describe('buying', () => {
  it('needs the club first and the player after', () => {
    const g = career(1)
    const p = target(g, x => !x.forSale)
    const seller = g.teams[p.teamId], floor = clubFloor(g, p)
    const [mine, theirs] = [g.teams[g.myTeam].budget, seller.budget]
    expect(offerContract(g, p.id, 9999, 1).ok).toBe(false)
    expect(bid(g, p.id, floor).ok).toBe(true)
    expect(p.teamId).toBe(seller.id)
    expect(offerContract(g, p.id, wageFloor(g, p, 1), 1).ok).toBe(true)
    expect(p.teamId).toBe(g.myTeam)
    expect(p.until).toBe(g.season + 1)
    expect(g.teams[g.myTeam].budget).toBe(mine - floor)
    expect(seller.budget).toBe(theirs + floor)
    expect(g.talks).toEqual([])
  })

  it('gets a counter-offer the club then honours, and never a public price for unlisted players', () => {
    const g = career(2)
    const p = target(g, x => !x.forSale && x.value > 5000)
    expect(bid(g, p.id, Math.round(clubFloor(g, p) * 0.9)).ok).toBe(false)
    const counter = talkOf(g, p.id)!.counter!
    expect(counter).toBeGreaterThanOrEqual(clubFloor(g, p))
    expect(bid(g, p.id, counter).ok).toBe(true)
  })

  it('breaks off after insulting bids and does not reset when I walk away', () => {
    const g = career(3)
    const p = target(g, x => !x.forSale && x.value > 5000)
    bid(g, p.id, 100)
    bid(g, p.id, 100)
    expect(talkOf(g, p.id)!.stage).toBe('broken')
    expect(bid(g, p.id, clubFloor(g, p)).ok).toBe(false)
    const q = target(g, x => !x.forSale && x.value > 5000 && x !== p)
    bid(g, q.id, 100)
    dropTalk(g, q.id)
    expect(talkBlock(g, q)).toContain('interrotta')
  })

  it('takes the asking price for listed players', () => {
    const g = career(4)
    const listed = g.players.filter(p => p.forSale && p.teamId !== g.myTeam && !talkBlock(g, p)).slice(0, 50)
    for (const p of listed) expect(bid(g, p.id, listPrice(g, p)).ok).toBe(true)
  })

  it('stars turn down a much weaker club, and the window closes', () => {
    const g = career(5, 'Frosinone')
    const star = g.players.find(p => p.name === 'Kylian Mbappé')!
    expect(interest(g, star)).toBe(0)
    expect(bid(g, star.id, 900_000).ok).toBe(false)
    const p = target(g, x => !x.forSale)
    while (transferWindow(g).open) g.round++
    expect(talkBlock(g, p)).toContain('mercato')
  })
})

describe('my players', () => {
  it('can only be released at a cost, not sold on the spot', () => {
    const g = career(6)
    const p = squadOf(g, g.myTeam).find(x => !sellBlock(g, x))!
    const cost = releaseCost(g, p), before = g.teams[g.myTeam].budget
    expect(cost).toBeGreaterThan(0)
    expect(release(g, p.id).ok).toBe(true)
    expect(p.teamId).toBe(FREE)
    expect(g.teams[g.myTeam].budget).toBe(before - cost)
  })

  it('draw bids when listed; a counter-offer sells or gets the final price', () => {
    const g = career(7)
    const rng = seeded(70)
    const listed = squadOf(g, g.myTeam).sort((a, b) => a.skill - b.skill).slice(0, 8)
    for (const p of listed) setListed(g, p.id, true)
    for (let i = 0; i < 13 && !g.offers.length; i++) finishRound(g, startRound(g), rng)
    const o = g.offers.find(x => x.kind === 'buy')!
    expect(o).toBeDefined()
    expect(counterOffer(g, o, Math.round(o.max * 1.1)).ok).toBe(false)
    expect(g.offers.find(x => x.playerId === o.playerId && x.teamId === o.teamId)!.final).toBe(true)
    const p = g.players.find(x => x.id === o.playerId)!
    expect(acceptOffer(g, o).ok).toBe(true)
    expect(p.teamId).toBe(o.teamId)
  })

  it('renew, or leave for nothing when the contract ends', () => {
    const g = career(8)
    const [a, b] = squadOf(g, g.myTeam).filter(p => p.age < 30)
    a.until = b.until = g.season + 1
    expect(openContract(g, a.id).ok).toBe(true)
    const years = yearOptions(g, a, true)[0]
    expect(offerContract(g, a.id, wageFloor(g, a, years, true), years).ok).toBe(true)
    g.round = g.rounds
    endSeason(g, seeded(80))
    expect(a.teamId).toBe(g.myTeam)
    expect(b.teamId).toBe(FREE)
    expect(openContract(g, b.id).ok).toBe(true)
  })
})

describe('loans', () => {
  it('bring a player in until June, splitting the wages, with an option to buy', () => {
    const g = career(9)
    const p = target(g, x => x.salary > 10 && x.age <= 22, true)
    const from = p.teamId, before = wageBill(g)
    expect(bidLoan(g, p.id, 100, true).ok).toBe(true)
    p.loan!.wagePct = 60
    const after = wageBill(g), host = Math.round(p.salary * 0.6)
    expect(after.get(g.myTeam)! - before.get(g.myTeam)!).toBe(host)
    expect(before.get(from)! - after.get(from)!).toBe(host)
    expect(release(g, p.id).ok).toBe(false)
    p.until = g.season + 3
    const budget = g.teams[g.myTeam].budget, option = p.loan!.option!
    expect(openContract(g, p.id).ok).toBe(true)
    expect(offerContract(g, p.id, wageFloor(g, p, 3), 3).ok).toBe(true)
    expect(p.loan).toBeUndefined()
    expect(g.teams[g.myTeam].budget).toBe(budget - option)
  })

  it('send my youngsters out and bring them back in June', () => {
    const g = career(10)
    const rng = seeded(100)
    for (const p of squadOf(g, g.myTeam).filter(x => squadRank(g, x) >= 12)) setLoanListed(g, p.id, true)
    for (let i = 0; i < 13 && !g.offers.some(o => o.kind === 'loan'); i++) finishRound(g, startRound(g), rng)
    const o = g.offers.find(x => x.kind === 'loan')!
    expect(acceptOffer(g, o).ok).toBe(true)
    const p = g.players.find(x => x.id === o.playerId)!
    p.age = 20
    p.until = g.season + 3
    expect(p.loan!.from).toBe(g.myTeam)
    g.round = g.rounds
    endSeason(g, rng)
    expect(p.teamId).toBe(g.myTeam)
    expect(p.loan).toBeUndefined()
  })
})

describe('the market over the years', () => {
  it('keeps squads whole and clubs trading for two seasons', { timeout: 180000 }, () => {
    const g = career(11)
    const rng = seeded(110)
    for (let y = 0; y < 2; y++) {
      while (!seasonOver(g)) finishRound(g, startRound(g), rng)
      if (y === 0) {
        expect(g.players.filter(p => p.joined === g.season).length).toBeGreaterThan(40)
        expect(g.players.filter(p => p.loan).length).toBeGreaterThan(15)
      }
      endSeason(g, rng)
      expect(g.players.some(p => p.loan)).toBe(false)
      for (const t of g.teams) expect(squadOf(g, t.id).length).toBeGreaterThanOrEqual(16)
      for (const p of g.players) if (p.teamId !== FREE) expect(p.until).toBeGreaterThan(g.season)
    }
    // the pool of free agents doesn't grow without end
    expect(g.players.filter(p => p.teamId === FREE).length).toBeLessThan(g.players.length * 0.08)
  })

  it('opens saves made before contracts and loans existed', () => {
    const g = career(12)
    const old = JSON.parse(JSON.stringify(g))
    delete old.talks; delete old.watch
    for (const p of old.players) delete p.until
    old.offers = [{ playerId: 1, teamId: 2, amount: 5 }]
    const m = migrate(old)!
    expect(m.offers).toEqual([])
    expect(m.talks).toEqual([])
    expect(m.players.every(p => p.until > m.season)).toBe(true)
  })
})
