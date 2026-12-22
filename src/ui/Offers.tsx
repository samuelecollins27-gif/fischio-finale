import { useState } from 'react'
import type { Game } from '../game/types'
import type { Nav, Update } from '../App'
import { money } from '../game/market'
import type { Outcome } from '../game/market'
import { OfferActions } from './Deal'
import { TeamLink } from './links'

/** Bids for my players, shown in the market and in the inbox. */
export function Offers({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const [msg, setMsg] = useState<Outcome | null>(null)
  if (!game.offers.length && !msg) return null
  return (
    <section className="card offers">
      <h2>Offerte ricevute</h2>
      <ul>
        {game.offers.map(o => {
          const p = game.players.find(x => x.id === o.playerId)!
          const t = game.teams[o.teamId]
          return (
            <li key={`${o.kind}${o.playerId}-${o.teamId}`}>
              <TeamLink team={t} nav={nav} size={34}><b>{t.name}</b></TeamLink>
              <p>
                {o.kind === 'loan' ? 'chiede in prestito' : <>offre <b>{money(o.amount)}</b> per</>} <button className="link" onClick={() => nav.player(p.id)}>{p.name}</button>{' '}
                <small>{o.kind === 'loan'
                  ? `paga il ${o.wagePct}% dell'ingaggio${o.option ? `, riscatto a ${money(o.option)}` : ', senza riscatto'}`
                  : `valore ${money(p.value)}${o.final ? ', ultima offerta' : ''}`}{o.expires <= game.round ? ', scade con questo turno' : ''}</small>
              </p>
              <OfferActions game={game} o={o} update={update} say={setMsg} />
            </li>
          )
        })}
      </ul>
      {msg && <p className={`toast ${msg.ok ? '' : 'ko'}`} role="status">{msg.msg}</p>}
    </section>
  )
}
