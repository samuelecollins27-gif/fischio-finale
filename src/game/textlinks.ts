import type { Game } from './types'

/** What a name in a text stands for. */
export interface Ref { kind: 'player' | 'team'; id: number }
export type Piece = string | { text: string; ref: Ref }
/** Names by their first word, longest first. */
export type NameIndex = Map<string, { name: string; ref: Ref }[]>

const WORD = /[\p{L}\p{N}]+/gu
const LETTER = /[\p{L}\p{N}]/u

export function indexNames(names: Iterable<[string, Ref]>): NameIndex {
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

/** Every club, and every player whose name nobody else has: a link must never open the wrong man. */
export function gameNames(g: Game): NameIndex {
  const names = new Map<string, Ref | null>()
  for (const p of g.players) names.set(p.name, names.has(p.name) ? null : { kind: 'player', id: p.id })
  for (const t of g.teams) names.set(t.name, { kind: 'team', id: t.id })
  return indexNames([...names].filter((e): e is [string, Ref] => e[1] !== null))
}

/** Cut a text around the names in it. Whole words only; of two names that start alike, the longer wins. */
export function linkify(text: string, index: NameIndex): Piece[] {
  const out: Piece[] = []
  let done = 0
  for (const m of text.matchAll(WORD)) {
    const at = m.index
    if (at < done) continue
    const hit = index.get(m[0])?.find(x => text.startsWith(x.name, at) && !LETTER.test(text[at + x.name.length] ?? ''))
    if (!hit) continue
    if (at > done) out.push(text.slice(done, at))
    out.push({ text: hit.name, ref: hit.ref })
    done = at + hit.name.length
  }
  if (done < text.length) out.push(text.slice(done))
  return out
}
