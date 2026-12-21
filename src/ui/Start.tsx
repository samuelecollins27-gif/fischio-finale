import { useMemo, useState } from 'react'
import type { Game } from '../game/types'
import { newGame, randomSeed } from '../game/generate'
import { money, squadOf } from '../game/market'
import { teamRating } from '../game/players'
import { LEAGUES, type LeagueId } from '../game/leagues'
import { Crest } from './bits'

export function Start({ onStart }: { onStart: (g: Game) => void }) {
  const world = useMemo(() => newGame(randomSeed()), [])
  const [name, setName] = useState('')
  const [league, setLeague] = useState<LeagueId>('ITA')
  const [tier, setTier] = useState<1 | 2>(1)
  const l = LEAGUES.find(x => x.id === league)!

  const choose = (teamId: number) => {
    const g = structuredClone(world)
    g.myTeam = teamId
    g.manager = name.trim() || 'Mister'
    for (const p of g.players) if (p.teamId === teamId) p.forSale = false
    g.news.unshift({ season: g.season, round: 0, text: `${g.manager} è il nuovo allenatore del ${g.teams[teamId].name}` })
    onStart(g)
  }

  const clubs = world.teams
    .filter(t => t.league === league && t.tier === tier)
    .map(t => ({ t, r: teamRating(squadOf(world, t.id), t.formation), star: squadOf(world, t.id).sort((a, b) => b.skill - a.skill)[0] }))
    .sort((a, b) => b.r - a.r || a.t.name.localeCompare(b.t.name))

  return (
    <div className="start">
      <div className="start-head">
        <h1 className="title">Fischio Finale</h1>
        <p className="lede">Scegli una squadra dei cinque grandi campionati europei, sistema la rosa sul mercato e segui le partite minuto per minuto. Rose e valutazioni sono quelle di EA SPORTS FC 27.</p>
        <div className="start-form">
          <label>
            Il tuo nome
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Mister" maxLength={24} />
          </label>
        </div>
      </div>
      <div className="seg wrap" role="tablist" aria-label="Campionato">
        {LEAGUES.map(x => (
          <button key={x.id} role="tab" aria-selected={league === x.id} className={league === x.id ? 'on' : ''} onClick={() => setLeague(x.id)}>{x.name}</button>
        ))}
      </div>
      <div className="seg small tier" role="radiogroup" aria-label="Divisione">
        <button role="radio" aria-checked={tier === 1} className={tier === 1 ? 'on' : ''} onClick={() => setTier(1)}>{l.name}</button>
        <button role="radio" aria-checked={tier === 2} className={tier === 2 ? 'on' : ''} onClick={() => setTier(2)}>{l.lower}</button>
      </div>
      <p className="hint">{tier === 1 ? `${clubs.length} squadre, ordinate per forza della formazione titolare.` : 'Parti dal basso: le prime classificate salgono di categoria a fine stagione.'}</p>
      <ul className="pick">
        {clubs.map(({ t, r, star }) => (
          <li key={t.id}>
            <button onClick={() => choose(t.id)}>
              <Crest team={t} size={26} />
              <span className="pick-name">{t.name}<small>{star ? `${star.name} ${star.skill}` : ''}</small></span>
              <span className="pick-meta">forza {r}</span>
              <span className="pick-meta">{money(t.budget)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
