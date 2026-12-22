import { useState } from 'react'
import type { Player, Pos, Team } from '../game/types'
import { formOf } from '../game/engine'
import { otherRoles, ROLE_NAME, ROLE_POS } from '../game/roles'
import { faceUrl } from '../game/faces'
import { POS_NAME, voto } from './format'


/** The club's real crest, with a drawn shield in club colours if the image is missing. */
export function Crest({ team, size = 22 }: { team: Team; size?: number }) {
  const [broken, setBroken] = useState(false)
  if (!broken && team.ea) {
    return <img className="crest" src={`./crests/${team.ea}.webp`} width={size} height={size} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
  }
  const [a, b] = team.colors
  return (
    <svg className="crest" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5 21 4v7.5c0 5.2-3.8 9.3-9 11-5.2-1.7-9-5.8-9-11V4z" fill={a} stroke={b} strokeWidth="1.6" />
      <path d="M12 3v18.3" stroke={b} strokeWidth="3" opacity=".9" />
    </svg>
  )
}

/** The player's portrait, or a silhouette when there is none. */
export function Face({ p, size = 32 }: { p: Player; size?: number }) {
  // remember which player failed, so a reused component starts over with the next one
  const [broken, setBroken] = useState<number>()
  const url = broken === p.ea ? undefined : faceUrl(p.ea)
  return (
    <span className="face" style={{ width: size, height: size }} aria-hidden="true">
      {url
        ? <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(p.ea)} />
        : <svg viewBox="0 0 24 24"><circle cx="12" cy="9.5" r="4.6" /><path d="M2.5 24c.6-5.6 4.4-8.4 9.5-8.4s8.9 2.8 9.5 8.4z" /></svg>}
    </span>
  )
}

export function PosTag({ pos, role }: { pos: Pos; role?: string }) {
  return <span className={`pos pos-${pos}`} title={POS_NAME[pos]}>{role ?? pos}</span>
}

const POS_FILTER: [Pos | '', string, string][] = [['', 'Tutti', 'Tutti'], ['P', 'Portieri', 'Por'], ['D', 'Difensori', 'Dif'], ['C', 'Centrocampisti', 'Cen'], ['A', 'Attaccanti', 'Att']]

/** Pick a department; on a phone the labels are short so all five fit in a row. */
export function PosFilter({ value, onChange, label }: { value: Pos | ''; onChange: (p: Pos | '') => void; label: string }) {
  return (
    <div className="chips pos-filter" role="radiogroup" aria-label={label}>
      {POS_FILTER.map(([k, long, short]) => (
        <button key={k || 'all'} role="radio" aria-checked={value === k} aria-label={long} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
          <span className="hide-s">{long}</span><span className="show-s">{short}</span>
        </button>
      ))}
    </div>
  )
}

/** The other roles he can fill, small, next to the main one. */
export function OtherRoles({ p }: { p: Player }) {
  const list = otherRoles(p)
  if (!list.length) return null
  return <span className="alt-roles" title={`Può giocare anche: ${list.map(r => ROLE_NAME[r]).join(', ')}`}>{list.map(r => <span key={r} className={`alt-${ROLE_POS[r]}`}>{r}</span>)}</span>
}

/** Overall in a coloured badge: the colour tells the band at a glance. */
export function Ovr({ value, big }: { value: number; big?: boolean }) {
  const band = value >= 85 ? 'a' : value >= 78 ? 'b' : value >= 70 ? 'c' : value >= 62 ? 'd' : 'e'
  return <span className={`ovr ovr-${band} ${big ? 'big' : ''}`} title={`Valutazione ${value}`}>{value}</span>
}

export function Fit({ value, wide }: { value: number; wide?: boolean }) {
  const tone = value >= 90 ? 'ok' : value >= 78 ? 'mid' : 'low'
  return (
    <span className={`fit fit-${tone} ${wide ? 'wide' : ''}`} title={`Condizione ${value}%`}>
      <span className="fit-bar"><span style={{ width: `${value}%` }} /></span>
      {wide && <span className="fit-n">{value}%</span>}
    </span>
  )
}


export function Voto({ value }: { value: number | null }) {
  if (value === null) return <span className="voto none">–</span>
  const tone = value >= 7 ? 'hi' : value >= 6 ? 'ok' : value >= 5.5 ? 'mid' : 'lo'
  return <span className={`voto v-${tone}`}>{voto(value)}</span>
}


export function FormDots({ p }: { p: Player }) {
  if (!p.last.length) return <span className="hint-s">nessuna partita</span>
  return <span className="form-dots" title={`Forma: media ${formOf(p).toFixed(1)} nelle ultime ${p.last.length}`}>{p.last.map((r, i) => <Voto key={i} value={r} />)}</span>
}

export function Results({ list }: { list: ('V' | 'N' | 'P')[] }) {
  return <span className="results">{list.map((r, i) => <span key={i} className={`res res-${r}`} title={r === 'V' ? 'Vittoria' : r === 'N' ? 'Pareggio' : 'Sconfitta'}>{r}</span>)}</span>
}

export function Status({ p }: { p: Player }) {
  if (p.injured) return <span className="st st-inj" title={`Infortunato, ${p.injured} giornate`}>Infortunato {p.injured}g</span>
  if (p.suspended) return <span className="st st-sus" title={`Squalificato, ${p.suspended} giornate`}>Squalificato</span>
  if (p.yellows === 4) return <span className="st st-warn" title="Diffidato: al prossimo giallo salta una giornata">Diffidato</span>
  if (p.loan) return <span className="st st-loan">In prestito</span>
  if (p.forSale) return <span className="st st-sale">In vendita</span>
  if (p.loanListed) return <span className="st st-loan">Cerca prestito</span>
  return null
}

export function Bar({ a, b, fmt = String }: { a: number; b: number; fmt?: (n: number) => string }) {
  const t = a + b || 1
  return (
    <span className="cmp">
      <span className="cmp-n">{fmt(a)}</span>
      <span className="cmp-bar"><span className="cmp-a" style={{ width: `${(a / t) * 100}%` }} /><span className="cmp-b" style={{ width: `${(b / t) * 100}%` }} /></span>
      <span className="cmp-n r">{fmt(b)}</span>
    </span>
  )
}
