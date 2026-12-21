import type { Game } from './game/types'

const KEY = 'fischio-finale:save'

export function load(): Game | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const g = JSON.parse(raw) as Game
    return g.version === 1 ? g : null
  } catch {
    return null
  }
}

export function save(g: Game | null) {
  try {
    if (g) localStorage.setItem(KEY, JSON.stringify(g))
    else localStorage.removeItem(KEY)
  } catch { /* storage full or blocked: the game keeps running, unsaved */ }
}

export function download(g: Game) {
  const blob = new Blob([JSON.stringify(g)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `fischio-finale-stagione${g.season}-g${g.round}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
