import { describe, expect, it } from 'vitest'
import { newGame } from './generate'
import { gameNames, indexNames, linkify, type Ref } from './textlinks'

const P = (id: number): Ref => ({ kind: 'player', id })
const T = (id: number): Ref => ({ kind: 'team', id })

describe('names in a text', () => {
  it('finds names and keeps the text whole', () => {
    const ix = indexNames([['Sommer', P(1)], ['Leão', P(2)]])
    const out = linkify('Rigore parato da Sommer su Leão!', ix)
    expect(out).toEqual(['Rigore parato da ', { text: 'Sommer', ref: P(1) }, ' su ', { text: 'Leão', ref: P(2) }, '!'])
  })
  it('prefers the longer name and ignores parts of words', () => {
    const ix = indexNames([['Paris', T(1)], ['Paris FC', T(2)], ['Rossi', P(3)]])
    expect(linkify('Paris FC-Paris 1-0', ix).filter(x => typeof x !== 'string')).toEqual([{ text: 'Paris FC', ref: T(2) }, { text: 'Paris', ref: T(1) }])
    expect(linkify('Rossini segna', ix)).toEqual(['Rossini segna'])
  })
  it('links clubs and players of a career, never a name two players share', () => {
    const g = newGame(1)
    const ix = gameNames(g)
    const [a, b] = g.players
    const t = g.teams[5]
    expect(linkify(`${t.name} offre 3 M€ per ${a.name}`, ix).filter(x => typeof x !== 'string'))
      .toEqual([{ text: t.name, ref: T(t.id) }, { text: a.name, ref: P(a.id) }])
    b.name = a.name
    expect(linkify(`${a.name} rinnova`, gameNames(g)).some(x => typeof x !== 'string' && x.ref.id === a.id)).toBe(false)
    const same = (n: string) => g.teams.filter(x => x.name === n).length > 1
    expect(linkify('Fuori dalla Europa League', ix)).toEqual(['Fuori dalla Europa League'])
    for (const x of g.teams) if (!same(x.name)) expect(linkify(x.name, ix)).toEqual([{ text: x.name, ref: T(x.id) }])
  })
})
