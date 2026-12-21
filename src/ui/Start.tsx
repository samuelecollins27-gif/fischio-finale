import { useMemo, useState } from 'react'
import type { Game } from '../game/types'
import { newGame, randomSeed } from '../game/generate'
import { money, squadOf } from '../game/market'
import { teamRating } from '../game/players'
import { Crest } from './bits'

export function Start({ onStart }: { onStart: (g: Game) => void }) {
  const [seed, setSeed] = useState(randomSeed)
  const [name, setName] = useState('')
  const world = useMemo(() => newGame(seed), [seed])

  const choose = (teamId: number) => {
    const g = structuredClone(world)
    g.myTeam = teamId
    g.manager = name.trim() || 'Mister'
    for (const p of g.players) if (p.teamId === teamId) p.forSale = false
    g.news.unshift({ season: 1, round: 0, text: `${g.manager} è il nuovo allenatore del ${g.teams[teamId].name}` })
    onStart(g)
  }

  return (
    <div className="start">
      <div className="start-head">
        <h1 className="title">Fischio Finale</h1>
        <p className="lede">Scegli un club, sistema la rosa sul mercato e segui le partite minuto per minuto. Il campionato è inventato da capo a ogni nuova carriera.</p>
        <div className="start-form">
          <label>
            Il tuo nome
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Mister" maxLength={24} />
          </label>
          <button className="btn-ghost" onClick={() => setSeed(randomSeed())}>Genera altri club</button>
        </div>
      </div>
      {([2, 1] as const).map(div => (
        <section key={div} className="start-div">
          <h2>{div === 1 ? 'Prima Divisione' : 'Seconda Divisione'}</h2>
          <p className="hint">{div === 2 ? 'La via classica: parti dal basso e conquista la promozione.' : 'Per chi vuole vincere subito, con più soldi e più pressione.'}</p>
          <ul className="pick">
            {world.teams.filter(t => t.div === div).map(t => (
              <li key={t.id}>
                <button onClick={() => choose(t.id)}>
                  <Crest team={t} size={26} />
                  <span className="pick-name">{t.name}</span>
                  <span className="pick-meta">forza {teamRating(squadOf(world, t.id), t.formation)}</span>
                  <span className="pick-meta">{money(t.budget)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
