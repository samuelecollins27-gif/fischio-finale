import type { Player, Pos } from './types'
import data from '../data/roles.json'

/** EA position -> game line and the Italian abbreviation shown in the squad */
export const ROLE: Record<string, [Pos, string]> = {
  GK: ['P', 'POR'], CB: ['D', 'DC'], RB: ['D', 'TD'], LB: ['D', 'TS'],
  CDM: ['C', 'CDC'], CM: ['C', 'CC'], CAM: ['C', 'COC'], RM: ['C', 'ED'], LM: ['C', 'ES'],
  RW: ['A', 'AD'], LW: ['A', 'AS'], ST: ['A', 'ATT'],
}

export const ROLE_NAME: Record<string, string> = {
  POR: 'Portiere', DC: 'Difensore centrale', TD: 'Terzino destro', TS: 'Terzino sinistro',
  CDC: 'Mediano', CC: 'Centrocampista centrale', COC: 'Trequartista', ED: 'Esterno destro', ES: 'Esterno sinistro',
  AD: 'Ala destra', AS: 'Ala sinistra', ATT: 'Attaccante',
}
export const ROLE_POS: Record<string, Pos> = Object.fromEntries(Object.values(ROLE).map(([pos, role]) => [role, pos]))

/** EA id -> every role in EA's ratings */
const known = new Map<number, string[]>()
for (const [key, ids] of Object.entries(data as Record<string, number[]>)) {
  const roles = key.split(',').map(r => ROLE[r][1])
  for (const id of ids) known.set(id, roles)
}
const NONE: string[] = []

/** The roles a player can fill besides his own; none for players EA does not rate. */
export function otherRoles(p: Pick<Player, 'ea' | 'role'>): string[] {
  const all = p.ea ? known.get(p.ea) : undefined
  return all ? all.filter(r => r !== p.role) : NONE
}
export const rolesOf = (p: Pick<Player, 'ea' | 'role'>) => [p.role, ...otherRoles(p)]
