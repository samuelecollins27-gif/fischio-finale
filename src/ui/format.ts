import type { NewsKind, Player, Pos } from '../game/types'
import type { EventKind } from '../game/engine'

export const POS_NAME: Record<Pos, string> = { P: 'Portiere', D: 'Difensore', C: 'Centrocampista', A: 'Attaccante' }

/** A match rating the way the papers print it: 6,5. */
export const voto = (r: number) => r.toLocaleString('it-IT', { minimumFractionDigits: r % 1 ? 1 : 0, maximumFractionDigits: 1 })

export const avgRating = (p: Player) => p.rN ? Math.round((p.rSum / p.rN) * 100) / 100 : null

export const NEWS_FROM: Record<NewsKind, string> = { club: 'Direzione', medico: 'Staff medico', mercato: 'Mercato', lega: 'Lega', staff: 'Staff tecnico' }

export const EV_ICON: Record<EventKind, string> = { goal: '●', save: '◧', miss: '↗', yellow: '▮', red: '▮', injury: '+', sub: '⇄', half: '‖', tactic: '◆', pen: '◎' }
