import type { Game } from '../game/types'
import { Crest } from './bits'

export function Calendar({ game }: { game: Game }) {
  const me = game.myTeam
  const mine = game.fixtures.filter(f => f.home === me || f.away === me).sort((a, b) => a.round - b.round)
  return (
    <ol className="calendar">
      {mine.map(f => {
        const home = f.home === me
        const opp = game.teams[home ? f.away : f.home]
        const played = f.hg !== undefined
        const [gf, ga] = home ? [f.hg!, f.ag!] : [f.ag!, f.hg!]
        const res = !played ? '' : gf > ga ? 'V' : gf < ga ? 'P' : 'N'
        return (
          <li key={f.round} className={f.round === game.round ? 'next' : ''}>
            <span className="cal-round">{f.round + 1}ª</span>
            <span className="cal-ha" title={home ? 'In casa' : 'In trasferta'}>{home ? 'Casa' : 'Fuori'}</span>
            <span className="cal-opp"><Crest team={opp} /> {opp.name}</span>
            <span className="cal-score">{played ? `${f.hg}–${f.ag}` : f.round === game.round ? 'Prossima' : ''}</span>
            {res && <span className={`f-${res} cal-res`}>{res}</span>}
          </li>
        )
      })}
    </ol>
  )
}
