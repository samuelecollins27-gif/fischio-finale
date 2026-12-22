import type { Game } from './types'
import { cupName, EURO } from './cups'
import { LEAGUES } from './leagues'

/** What a name in a text stands for. */
export interface Ref { kind: 'player' | 'team'; id: number }
export type Piece = string | { text: string; ref: Ref }
/** Names by their first word, longest first. Without a ref the name is known but opens nothing. */
export type NameIndex = Map<string, { name: string; ref: Ref | null }[]>

const WORD = /[\p{L}\p{N}]+/gu
const LETTER = /[\p{L}\p{N}]/u

export function indexNames(names: Iterable<[string, Ref | null]>): NameIndex {
  const index: NameIndex = new Map()
  for (const [name, ref] of names) {
    const key = name.match(WORD)?.[0]
    if (!key || !name.startsWith(key)) continue
    const list = index.get(key)
    if (list) list.push({ name, ref })
    else index.set(key, [{ name, ref }])
  }
  for (const list of index.values()) list.sort((a, b) => b.name.length - a.name.length)
  return index
}

/** Clubs and players whose name nobody else has: a link must never open the wrong page. */
export function gameNames(g: Game): NameIndex {
  const names = new Map<string, Ref | null>()
  for (const p of g.players) names.set(p.name, names.has(p.name) ? null : { kind: 'player', id: p.id })
  const clubs = new Map<string, Ref | null>()
  for (const t of g.teams) clubs.set(t.name, clubs.has(t.name) ? null : { kind: 'team', id: t.id })
  for (const [name, ref] of clubs) names.set(name, ref)
  // Europa is a club in Gibraltar, but not in "Europa League"
  for (const name of [...EURO.map(cupName), ...LEAGUES.flatMap(l => [l.name, l.cup])]) if (!names.has(name)) names.set(name, null)
  return indexNames(names)
}

/** Cut a text around the names in it. Whole words only; of two names that start alike, the longer wins. */
export function linkify(text: string, index: NameIndex): Piece[] {
  const out: Piece[] = []
  let done = 0, skip = 0
  for (const m of text.matchAll(WORD)) {
    const at = m.index
    if (at < done || at < skip) continue
    const hit = index.get(m[0])?.find(x => text.startsWith(x.name, at) && !LETTER.test(text[at + x.name.length] ?? ''))
    if (!hit?.ref) { if (hit) skip = at + hit.name.length; continue }
    if (at > done) out.push(text.slice(done, at))
    out.push({ text: hit.name, ref: hit.ref })
    done = at + hit.name.length
  }
  if (done < text.length) out.push(text.slice(done))
  return out
}
