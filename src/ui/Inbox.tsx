import { useState } from 'react'
import type { Game, NewsKind } from '../game/types'
import type { Nav, Update } from '../App'
import { acceptOffer, money } from '../game/market'
import { seasonLabel } from '../game/season'
import { Crest } from './bits'
import { NEWS_FROM } from './format'


export function Inbox({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const [kind, setKind] = useState<NewsKind | ''>('')
  const [msg, setMsg] = useState<string | null>(null)
  const list = game.news.filter(n => !kind || (n.kind ?? 'lega') === kind)
  return (
    <div className="inbox">
      {game.offers.length > 0 && (
        <section className="card offers">
          <h2>Offerte da valutare</h2>
          <p className="hint">Valgono fino al prossimo turno.</p>
          <ul>
            {game.offers.map(o => {
              const p = game.players.find(x => x.id === o.playerId)!
              const t = game.teams[o.teamId]
              return (
                <li key={o.playerId}>
                  <Crest team={t} size={34} />
                  <p><b>{t.name}</b> offre <b>{money(o.amount)}</b> per <button className="link" onClick={() => nav.player(p.id)}>{p.name}</button> <small>(valore {money(p.value)})</small></p>
                  <span className="actions">
                    <button className="btn-primary small" onClick={() => setMsg(update(g => acceptOffer(g, o)).msg)}>Accetta</button>
                    <button className="btn-quiet small" onClick={() => update(g => { g.offers = g.offers.filter(x => x.playerId !== o.playerId) })}>Rifiuta</button>
                  </span>
                </li>
              )
            })}
          </ul>
          {msg && <p className="toast" role="status">{msg}</p>}
        </section>
      )}
      <div className="chips" role="radiogroup" aria-label="Mittente">
        {(['', 'club', 'staff', 'medico', 'mercato', 'lega'] as const).map(k => (
          <button key={k || 'all'} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k ? NEWS_FROM[k] : 'Tutte'}</button>
        ))}
      </div>
      {list.length === 0 ? <p className="empty">Nessun messaggio qui.</p> : (
        <ul className="mail">
          {list.map((n, i) => (
            <li key={i}>
              <span className={`from from-${n.kind ?? 'lega'}`}>{NEWS_FROM[n.kind ?? 'lega']}</span>
              <p>{n.text}</p>
              <small>{seasonLabel(n.season)}, {n.round === 0 ? 'precampionato' : `turno ${n.round}`}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
