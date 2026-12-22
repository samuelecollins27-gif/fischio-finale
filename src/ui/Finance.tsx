import type { Game } from '../game/types'
import type { Nav } from '../App'
import { money, squadOf, wageBill } from '../game/market'
import { commercial } from '../game/season'
import { leagueOf } from '../game/leagues'
import { PlayerLink } from './links'

export function Finance({ game, nav }: { game: Game; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const f = game.finance
  const squad = squadOf(game, me.id)
  const wages = wageBill(game).get(me.id) ?? 0
  const tv = me.tier === 1 ? leagueOf(me.league).tv : 200
  const perRound = tv + commercial(me)
  const gateAvg = Math.round(me.fans * 0.04)
  const income = f.gate + f.prizes + Math.max(0, f.transfers)
  const spend = f.wages + Math.max(0, -f.transfers)
  const max = Math.max(1, income, spend)
  const top = [...squad].sort((a, b) => b.salary - a.salary).slice(0, 6)

  return (
    <div className="finance">
      <div className="kpis">
        <div><span>Budget</span><b className={me.budget < 0 ? 'neg' : ''}>{money(me.budget)}</b></div>
        <div><span>Entrate per turno</span><b>{money(perRound)}</b><small>TV e sponsor</small></div>
        <div><span>Incasso medio in casa</span><b>{money(gateAvg)}</b><small>{me.fans.toLocaleString('it-IT')} spettatori</small></div>
        <div><span>Ingaggi per turno</span><b className={wages > perRound + gateAvg / 2 ? 'neg' : ''}>{money(wages)}</b></div>
      </div>

      <section className="card">
        <h2>Questa stagione</h2>
        <div className="flow">
          <div className="flow-row"><span>Entrate</span><span className="flow-bar in" style={{ width: `${(income / max) * 100}%` }} /><b>{money(income)}</b></div>
          <div className="flow-row"><span>Uscite</span><span className="flow-bar out" style={{ width: `${(spend / max) * 100}%` }} /><b>{money(spend)}</b></div>
        </div>
        <dl className="ledger">
          <dt>Stadio, diritti TV e sponsor</dt><dd>{money(f.gate)}</dd>
          <dt>Premi</dt><dd>{money(f.prizes)}</dd>
          <dt>Saldo del mercato e buonuscite</dt><dd className={f.transfers < 0 ? 'neg' : ''}>{money(f.transfers)}</dd>
          <dt>Ingaggi pagati</dt><dd className="neg">{money(-f.wages)}</dd>
          <dt className="total">Risultato</dt><dd className={`total ${f.gate + f.prizes + f.transfers - f.wages < 0 ? 'neg' : ''}`}>{money(f.gate + f.prizes + f.transfers - f.wages)}</dd>
        </dl>
        {me.budget < 0 && <p className="warn">Il club è in rosso: metti in lista qualcuno prima che la situazione peggiori.</p>}
        <p className="hint">A fine stagione arrivano i premi in base alla posizione in classifica.</p>
      </section>

      <section className="card">
        <h2>Gli ingaggi più alti</h2>
        <ul className="wage-list">
          {top.map(p => (
            <li key={p.id}><span><PlayerLink p={p} nav={nav} /></span><span className="wl-bar" style={{ width: `${(p.salary / top[0].salary) * 100}%` }} /><b>{money(p.salary)}</b></li>
          ))}
        </ul>
      </section>
    </div>
  )
}
