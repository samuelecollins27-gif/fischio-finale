import type { Player, Pos, Team } from '../game/types'

const POS_NAME: Record<Pos, string> = { P: 'Portiere', D: 'Difensore', C: 'Centrocampista', A: 'Attaccante' }

export function Crest({ team, size = 22 }: { team: Team; size?: number }) {
  const [a, b] = team.colors
  return (
    <svg className="crest" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5 21 4v7.5c0 5.2-3.8 9.3-9 11-5.2-1.7-9-5.8-9-11V4z" fill={a} stroke={b} strokeWidth="1.6" />
      <path d="M12 3v18.3" stroke={b} strokeWidth="3" opacity=".9" />
    </svg>
  )
}

export function PosTag({ pos, role }: { pos: Pos; role?: string }) {
  return <span className={`pos pos-${pos} ${role ? 'wide' : ''}`} title={POS_NAME[pos]}>{role ?? pos}</span>
}

export function Skill({ value }: { value: number }) {
  return (
    <span className="skill" title={`Valore tecnico ${value}`}>
      <span className="skill-n">{value}</span>
      <span className="skill-bar"><span style={{ width: `${value}%` }} /></span>
    </span>
  )
}

export function Status({ p }: { p: Player }) {
  if (p.injured) return <span className="st st-inj" title={`Infortunato, ${p.injured} giornate`}>Inf. {p.injured}</span>
  if (p.suspended) return <span className="st st-sus" title={`Squalificato, ${p.suspended} giornate`}>Squal. {p.suspended}</span>
  if (p.yellows === 4) return <span className="st st-warn" title="Diffidato: al prossimo giallo salta una giornata">Diffidato</span>
  return null
}

