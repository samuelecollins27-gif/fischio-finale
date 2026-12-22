import type { Game } from './game/types'
import { migrate } from './game/migrate'
import { nextFriendly } from './game/friendlies'

/** What the career list shows without opening the whole save. */
export interface CareerMeta {
  id: string
  manager: string
  team: string
  ea: number
  league: string
  season: number
  round: number
  /** friendlies still to play */
  pre?: boolean
  updated: number
}

const LEGACY_KEY = 'fischio-finale:save'
const INDEX_KEY = 'fischio-finale:careers'
const DB_NAME = 'fischio-finale'
const STORE = 'careers'

// When the browser refuses storage (private windows, sandboxed frames) careers live in memory for the visit.
const memory = new Map<string, Game>()
let memoryIndex: CareerMeta[] = []
export let persistent = true

let dbPromise: Promise<IDBDatabase | null> | null = null
function db(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => req.result.createObjectStore(STORE)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
        req.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    }).then(d => { if (!d) persistent = false; return d })
  }
  return dbPromise
}

function readIndex(): CareerMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY)
    return raw ? JSON.parse(raw) as CareerMeta[] : []
  } catch {
    return memoryIndex
  }
}

function writeIndex(list: CareerMeta[]) {
  memoryIndex = list
  try { localStorage.setItem(INDEX_KEY, JSON.stringify(list)) } catch { /* memory only */ }
}

export const metaOf = (g: Game): CareerMeta => {
  const t = g.teams[g.myTeam]
  return { id: g.id, manager: g.manager, team: t.name, ea: t.ea, league: `${t.league}${t.tier}`, season: g.season, round: g.round, pre: !!nextFriendly(g), updated: Date.now() }
}

export function listCareers(): CareerMeta[] {
  return readIndex().sort((a, b) => b.updated - a.updated)
}

function idbReq<T>(fn: (s: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode): Promise<T | undefined> {
  return db().then(d => new Promise<T | undefined>(resolve => {
    if (!d) return resolve(undefined)
    try {
      const req = fn(d.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  }))
}

export async function loadCareer(id: string): Promise<Game | null> {
  const g = memory.get(id) ?? await idbReq(s => s.get(id) as IDBRequest<Game>, 'readonly')
  return g ? migrate(g) : null
}

const pending = new Map<string, ReturnType<typeof setTimeout>>()

/** Save soon (several changes in a row are written once). */
export function saveCareer(g: Game) {
  const list = readIndex().filter(c => c.id !== g.id)
  writeIndex([metaOf(g), ...list])
  memory.set(g.id, g)
  clearTimeout(pending.get(g.id))
  pending.set(g.id, setTimeout(() => {
    pending.delete(g.id)
    void idbReq(s => s.put(g, g.id), 'readwrite').then(() => { if (persistent) memory.delete(g.id) })
  }, 300))
}

export async function deleteCareer(id: string) {
  clearTimeout(pending.get(id))
  memory.delete(id)
  writeIndex(readIndex().filter(c => c.id !== id))
  await idbReq(s => s.delete(id), 'readwrite')
}

/** A career saved by the first version of the game (one slot in localStorage) becomes a career in the list. */
export async function importLegacy(): Promise<void> {
  let raw: string | null = null
  try { raw = localStorage.getItem(LEGACY_KEY) } catch { return }
  if (!raw) return
  try {
    const g = migrate(JSON.parse(raw))
    if (g && g.myTeam >= 0) saveCareer(g)
  } catch { /* unreadable: drop it */ }
  try { localStorage.removeItem(LEGACY_KEY) } catch { /* ignore */ }
}

export function download(g: Game) {
  const blob = new Blob([JSON.stringify(g)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `novantesimo-${g.teams[g.myTeam].short.toLowerCase()}-${g.season}-g${g.round}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export async function readFile(file: File): Promise<Game | null> {
  try {
    const g = migrate(JSON.parse(await file.text()))
    return g && g.myTeam >= 0 ? g : null
  } catch {
    return null
  }
}
