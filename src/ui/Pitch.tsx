import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { Formation, Player } from '../game/types'
import { fitBand, fitOf, SLOTS, valueIn } from '../game/tactics'
import { otherRoles, rolesOf } from '../game/roles'
import { surname } from '../game/engine'
import { Face } from './bits'

interface Ghost { id: number; x: number; y: number; over: Element | null }

/**
 * Drag any element with data-pid onto another one, or onto an empty slot (data-slot).
 * Rows marked data-scroll are dragged with the mouse only: a finger on them scrolls the page.
 */
export function useSwapDrag(onDrop: (id: number, target: { id?: number; slot?: number }) => void, canDrag: (id: number) => boolean = () => true) {
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const dragged = useRef(false)
  const drop = useRef(onDrop)
  useEffect(() => { drop.current = onDrop })
  useEffect(() => () => stop.current?.(), [])

  const onPointerDown = (e: ReactPointerEvent) => {
    dragged.current = false
    const from = (e.target as Element).closest<HTMLElement>('[data-pid]')
    if (!from || e.button !== 0 || !e.isPrimary || (e.pointerType === 'touch' && from.dataset.scroll !== undefined)) return
    const id = Number(from.dataset.pid)
    if (!canDrag(id)) return
    const { clientX, clientY, pointerId } = e
    let over: Element | null = null
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      if (!dragged.current && Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 7) return
      dragged.current = true
      ev.preventDefault()
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-pid], [data-slot]') ?? null
      if (hit !== over) {
        over?.classList.remove('drop')
        over = hit !== from ? hit : null
        over?.classList.add('drop')
      }
      setGhost({ id, x: ev.clientX, y: ev.clientY, over })
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const to = ev.type === 'pointerup' && dragged.current ? over as HTMLElement | null : null
      stop.current?.()
      if (to?.dataset.pid) drop.current(id, { id: Number(to.dataset.pid) })
      else if (to?.dataset.slot) drop.current(id, { slot: Number(to.dataset.slot) })
    }
    stop.current?.()
    stop.current = () => {
      over?.classList.remove('drop')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      stop.current = null
      setGhost(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  // the click that ends a drag is not a tap
  const onClickCapture = (e: { stopPropagation: () => void; preventDefault: () => void }) => {
    if (dragged.current) { dragged.current = false; e.stopPropagation(); e.preventDefault() }
  }
  return { ghost, bind: { onPointerDown, onClickCapture } }
}

export function DragGhost({ ghost, player }: { ghost: Ghost | null; player?: Player }) {
  if (!ghost || !player) return null
  return <div className="drag-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true"><span className="token-face"><Face p={player} size={46} /></span><span className="token-name">{surname(player)}</span></div>
}

/** Shirt number in black or white, whichever reads on the shirt. */
function numberOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) > 140 ? '#101a1e' : '#ffffff'
}

export interface Token { p: Player; slot: number; cond: number }

/** The formation on the pitch. Tokens glide to their new place when two players trade. */
export function Pitch({ formation, tokens, colors, sel, onTap, onSlot, onInfo, selected, badge, compact }: {
  formation: Formation
  tokens: Token[]
  colors: [string, string]
  sel: number | null
  onTap: (p: Player) => void
  /** tap on a place nobody holds (after a red card) */
  onSlot?: (slot: number) => void
  /** open the player's page: a small button beside the selected token */
  onInfo?: (p: Player) => void
  /** the selected player, on the pitch or not: the places in his roles light up */
  selected?: Player | null
  /** corner of the token: change in value, match rating, cards */
  badge?: (t: Token) => ReactNode
  compact?: boolean
}) {
  const slots = SLOTS[formation]
  // where else the selected player is at home
  const homes = selected ? rolesOf(selected) : []
  return (
    <div className={`pitch ${compact ? 'compact' : ''}`} role="group" aria-label={`Formazione ${formation}`}>
      <div className="pitch-lines" aria-hidden="true"><span className="pl-box top" /><span className="pl-box bottom" /><span className="pl-circle" /><span className="pl-half" /></div>
      {slots.map((s, i) => tokens.some(t => t.slot === i) ? null : (
        <button key={`s${i}`} data-slot={i} className="token empty-slot" style={{ left: `${s.x}%`, bottom: `${s.y + 3}%` }} disabled={!onSlot || sel === null}
          onClick={() => onSlot?.(i)} aria-label={`Posto libero: ${s.role}`}>
          <span className="shirt">{s.role}</span>
        </button>
      ))}
      {[...tokens].sort((a, b) => a.p.id - b.p.id).map(t => {
        const { p, cond } = t, s = slots[t.slot]
        const band = fitBand(fitOf(p, s.role))
        const gk = s.pos === 'P'
        return (
          <button key={p.id} data-pid={p.id} className={`token fit-${band} ${sel === p.id ? 'sel' : homes.includes(s.role) ? 'home' : ''}`} onClick={() => onTap(p)} aria-pressed={sel === p.id}
            style={{ left: `${s.x}%`, bottom: `${s.y + 3}%`, '--shirt': gk ? '#e9c46a' : colors[0], '--trim': gk ? '#222' : colors[1], '--num': gk ? '#222' : numberOn(colors[0]) } as CSSProperties}
            aria-label={`${p.name}, gioca ${s.role}, ruoli ${rolesOf(p).join(', ')}, rende ${valueIn(p, s.role)}, condizione ${Math.round(cond)}%`}>
            <span className="token-face"><Face p={p} size={compact ? 38 : 48} /><span className="shirt">{valueIn(p, s.role)}</span></span>
            <span className="token-name">{surname(p)}</span>
            <span className="token-foot">
              <span className={`token-role r-${band}`}>{s.role}</span>
              {!compact && rolesOf(p).some(r => r !== s.role) && <span className="token-alt">{(otherRoles(p).length ? rolesOf(p) : [p.role]).filter(r => r !== s.role).slice(0, 3).join(' ')}</span>}
            </span>
            <span className="token-foot">
              <span className="token-fit"><span style={{ width: `${cond}%` }} className={cond < 80 ? 'low' : cond < 90 ? 'mid' : ''} /></span>
            </span>
            {badge && <span className="token-badge">{badge(t)}</span>}
          </button>
        )
      })}
      {onInfo && tokens.filter(t => t.p.id === sel).map(({ p, slot }) => (
        <button key="info" className="token-info" style={{ left: `${slots[slot].x}%`, bottom: `${slots[slot].y + 3}%` }} onClick={() => onInfo(p)} aria-label={`Apri la scheda di ${p.name}`}>Scheda</button>
      ))}
    </div>
  )
}
