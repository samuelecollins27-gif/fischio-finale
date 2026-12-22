import { useEffect, useRef, type ReactNode } from 'react'
import type { Game } from '../game/types'
import type { Nav, Update } from '../App'
import type { Ref } from '../game/textlinks'
import { Icon } from './icons'
import { PlayerPanel } from './PlayerPanel'
import { TeamPanel } from './TeamPanel'

function Drawer({ label, top, canBack, onBack, onClose, children }: { label: string; top: boolean; canBack: boolean; onBack: () => void; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (top) ref.current?.focus({ preventScroll: true }) }, [top])
  return (
    <div className={`drawer ${canBack ? 'has-back' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} inert={!top} onClick={e => e.stopPropagation()}>
      <div className="drawer-bar">
        {canBack && <button className="btn-quiet small" onClick={onBack}><Icon name="back" size={16} /> Indietro</button>}
        <button className="icon-btn close" onClick={onClose} aria-label="Chiudi"><Icon name="close" /></button>
      </div>
      {children}
    </div>
  )
}

/**
 * The pages of players and clubs, over the current one. A link inside a page lays the next on top,
 * so going back finds the one below as it was left.
 */
export function Panels({ game, stack, update, nav, locked, onBack, onClose }: {
  game: Game; stack: Ref[]; update: Update; nav: Nav
  /** why the market can't be used from here, if it can't */
  locked?: string
  onBack: () => void; onClose: () => void
}) {
  useEffect(() => {
    const opener = document.activeElement
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onBack() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onBack])

  return (
    <div className="overlay" onClick={onClose}>
      {stack.map((r, i) => {
        const p = r.kind === 'player' ? game.players.find(x => x.id === r.id) : undefined
        if (r.kind === 'player' && !p) return null
        return (
          <Drawer key={`${i}-${r.kind}${r.id}`} label={`Scheda di ${p ? p.name : game.teams[r.id].name}`} top={i === stack.length - 1} canBack={i > 0} onBack={onBack} onClose={onClose}>
            {p ? <PlayerPanel game={game} p={p} update={update} nav={nav} locked={locked} /> : <TeamPanel game={game} id={r.id} nav={nav} />}
          </Drawer>
        )
      })}
    </div>
  )
}
