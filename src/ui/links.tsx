import { useMemo, type MouseEvent, type ReactNode } from 'react'
import type { Game, Player, Team } from '../game/types'
import type { Nav } from '../App'
import { surname } from '../game/engine'
import { gameNames, indexNames, linkify, type NameIndex, type Ref } from '../game/textlinks'
import { Crest } from './bits'

/** A club's name, with its crest if `size` is given: opens the club's page. */
export function TeamLink({ team, nav, size, after, className = '', children }: {
  team: Team; nav: Nav; size?: number
  /** crest on the right of the name */
  after?: boolean
  className?: string; children?: ReactNode
}) {
  const crest = size ? <Crest team={team} size={size} /> : null
  return (
    <button type="button" className={`tl ${className}`} title={`Scheda ${team.name}`} onClick={e => { e.stopPropagation(); nav.team(team.id) }}>
      {!after && crest}{children ?? <span>{team.name}</span>}{after && crest}
    </button>
  )
}

export function PlayerLink({ p, nav, children }: { p: Player; nav: Nav; children?: ReactNode }) {
  return <button type="button" className="pl-link" onClick={e => { e.stopPropagation(); nav.player(p.id) }}>{children ?? p.name}</button>
}

/** Text whose names of clubs and players open their page. */
export function LinkedText({ text, index, nav }: { text: string; index: NameIndex; nav: Nav }) {
  const open = (r: Ref) => (e: MouseEvent) => { e.stopPropagation(); if (r.kind === 'team') nav.team(r.id); else nav.player(r.id) }
  return <>{linkify(text, index).map((x, i) => typeof x === 'string' ? x : <button type="button" key={i} className="pl-link" onClick={open(x.ref)}>{x.text}</button>)}</>
}

/** The names of a career, rebuilt only when the squads change hands. */
export const useNames = (game: Game) => useMemo(() => gameNames(game), [game])

/** A match event: only the players it is about, so namesakes can't be mixed up. */
export function EventText({ e, find, nav }: { e: { text: string; player: number; other?: number }; find: (id: number) => Player | undefined; nav: Nav }) {
  const who = [e.player, e.other].map(id => id === undefined ? undefined : find(id)).filter(p => !!p)
  return <LinkedText text={e.text} nav={nav} index={indexNames(who.map(p => [surname(p), { kind: 'player', id: p.id }]))} />
}

/** "Thuram 12', Lautaro 40'" under the scoreboard. */
export function Scorers({ events, side, find, nav }: { events: { min: number; side: 0 | 1; kind: string; player: number }[]; side: 0 | 1; find: (id: number) => Player | undefined; nav: Nav }) {
  return (
    <small>
      {events.filter(e => e.kind === 'goal' && e.side === side).map((e, i) => {
        const p = find(e.player)
        return <span key={i}>{i > 0 && ', '}{p ? <PlayerLink p={p} nav={nav}>{surname(p)}</PlayerLink> : '?'} {e.min}'</span>
      })}
    </small>
  )
}
