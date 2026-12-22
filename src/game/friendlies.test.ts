import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { endSeason, finishRound, objectiveFor, startRound, standings } from './season'
import { finishFriendly, nextFriendly, planFriendlies, skipFriendlies, startFriendly } from './friendlies'
import { markNewsRead, news, newsWhen, unreadNews } from './news'
import { migrate } from './migrate'
import { aiMarket } from './aimarket'
import { SLOTS } from './calendar'
import { seeded } from './rng'

function career(seed = 1) {
  const g = newGame(seed)
  g.myTeam = g.teams.find(t => t.name === 'Inter')!.id
  g.objective = objectiveFor(g, g.myTeam)
  planFriendlies(g, seeded(seed))
  return g
}

describe('friendlies', () => {
  it('are four, two at home, against different clubs from other divisions', () => {
    const g = career(), me = g.teams[g.myTeam]
    expect(g.friendlies!.filter(f => f.home === me.id).length).toBe(2)
    const opp = g.friendlies!.map(f => g.teams[f.home === me.id ? f.away : f.home])
    expect(new Set(opp).size).toBe(4)
    for (const t of opp) expect(t.league === me.league && t.tier === me.tier).toBe(false)
  })

  it('leave table, statistics, round and board alone, then the season starts', () => {
    const g = career(2), rng = seeded(3), board = g.board
    for (let i = 0; i < 4; i++) {
      expect(nextFriendly(g)).toBe(g.friendlies![i])
      finishFriendly(g, startFriendly(g), rng)
      expect(g.lastReport!.friendly).toBe(true)
    }
    expect(nextFriendly(g)).toBeUndefined()
    expect(g.round).toBe(0)
    expect(g.board).toBe(board)
    expect(standings(g, 'ITA').every(r => r.p === 0)).toBe(true)
    expect(g.players.every(p => !p.apps && !p.goals && !p.yellows && !p.suspended && !p.rN)).toBe(true)
    expect(g.players.filter(p => p.teamId === g.myTeam).every(p => p.fitness >= 85)).toBe(true)
  })

  it('can be skipped, and come back every summer', () => {
    const g = career(4), rng = seeded(5)
    finishFriendly(g, startFriendly(g), rng)
    skipFriendlies(g)
    expect(nextFriendly(g)).toBeUndefined()
    expect(g.friendlies!.length).toBe(1)
    finishRound(g, startRound(g), rng)
    endSeason(g, rng)
    expect(g.friendlies!.length).toBe(4)
    expect(nextFriendly(g)).toBeDefined()
  })

  it('reach older saves only before the season has started', () => {
    const a = career(6)
    delete a.friendlies
    expect(migrate(structuredClone(a))!.friendlies!.length).toBe(4)
    finishRound(a, startRound(a), seeded(7))
    expect(migrate(a)!.friendlies).toBeUndefined()
  })
})

describe('news', () => {
  it('say preseason only until the first matchday is played', () => {
    const g = career(8)
    news(g, 'prima')
    expect(newsWhen(g, g.news[0])).toBe('precampionato')
    while (SLOTS[g.round].kind !== 'league') finishRound(g, startRound(g), seeded(9))
    const before = g.news.length
    finishRound(g, startRound(g), seeded(9))
    const fresh = g.news.slice(0, g.news.length - before)
    for (const n of fresh) expect(newsWhen(g, n)).toBe('1ª giornata')
    news(g, 'dopo')
    expect(newsWhen(g, g.news[0])).toBe('1ª giornata')
    // saved before the matchday was recorded
    expect(newsWhen(g, { season: g.season, round: 0, text: 'x', kind: 'mercato' })).toBe('turno 1')
    expect(newsWhen(g, { season: g.season, round: 0, text: 'x', kind: 'club' })).toBe('precampionato')
  })

  it('light the badge only when they are about my club', () => {
    const g = career(10), rng = seeded(11)
    for (let i = 0; i < 12; i++) { aiMarket(g, rng); g.round++ }
    const others = g.news.filter(n => / passa da | va in prestito da | firma da svincolato con /.test(n.text))
    expect(others.length).toBeGreaterThan(0)
    expect(others.some(n => n.unread)).toBe(false)
    news(g, 'mia', 'mercato')
    expect(unreadNews(g)).toBeGreaterThan(0)
    markNewsRead(g)
    expect(unreadNews(g)).toBe(0)
  })
})
