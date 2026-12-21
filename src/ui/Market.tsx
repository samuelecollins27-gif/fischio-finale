import { useMemo, useState } from 'react'
import type { Game, Pos } from '../game/types'
import type { Update } from '../App'
import { acceptOffer, askingPrice, buy, money, squadOf } from '../game/market'
import { MAX_SQUAD } from '../game/players'
import { LEAGUES, leagueOf, type LeagueId } from '../game/leagues'
import { Crest, PosTag, Skill } from './bits'

type Sort = 'skill' | 'price' | 'age'

export function Market({ game, update }: { game: Game; update: Update }) {
  const me = game.teams[game.myTeam]
  const [pos, setPos] = useState<Pos | ''>('')
  const [league, setLeague] = useState<LeagueId | ''>('')
  const [topOnly, setTopOnly] = useState(false)
  const [onlyListed, setOnlyListed] = useState(true)
  const [affordable, setAffordable] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('skill')
  const [msg, setMsg] = useState<string | null>(null)
  const size = squadOf(game, me.id).length

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return game.players
      .filter(p => p.teamId !== me.id)
      .filter(p => !onlyListed || p.forSale)
      .filter(p => !pos || p.pos === pos)
      .filter(p => !league || game.teams[p.teamId].league === league)
      .filter(p => !topOnly || game.teams[p.teamId].tier === 1)
      .filter(p => !term || p.name.toLowerCase().includes(term) || game.teams[p.teamId].name.toLowerCase().includes(term))
      .map(p => ({ p, price: askingPrice(game, p) }))
      .filter(x => !affordable || x.price <= me.budget)
      .sort((a, b) => sort === 'skill' ? b.p.skill - a.p.skill : sort === 'price' ? a.price - b.price : a.p.age - b.p.age)
      .slice(0, 80)
  }, [game, me.id, me.budget, onlyListed, pos, q, sort, affordable, league, topOnly])

  return (
    <div className="market">
      {game.offers.length > 0 && (
        <section className="offers">
          <h3>Offerte per i tuoi giocatori</h3>
          <p className="hint">Valgono fino alla prossima giornata.</p>
          <ul>
            {game.offers.map(o => {
              const p = game.players.find(x => x.id === o.playerId)!
              const t = game.teams[o.teamId]
              return (
                <li key={o.playerId}>
                  <span><Crest team={t} /> {t.name} offre <b>{money(o.amount)}</b> per {p.name} <small>(valore {money(p.value)})</small></span>
                  <span className="actions">
                    <button className="btn-solid small" onClick={() => setMsg(update(g => acceptOffer(g, o)).msg)}>Accetta</button>
                    <button className="btn-ghost small" onClick={() => update(g => { g.offers = g.offers.filter(x => x.playerId !== o.playerId) })}>Rifiuta</button>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="filters">
        <input type="search" placeholder="Cerca giocatore o club" value={q} onChange={e => setQ(e.target.value)} aria-label="Cerca" />
        <div className="seg small" role="radiogroup" aria-label="Ruolo">
          {(['', 'P', 'D', 'C', 'A'] as const).map(r => (
            <button key={r || 'all'} role="radio" aria-checked={pos === r} className={pos === r ? 'on' : ''} onClick={() => setPos(r)}>{r || 'Tutti'}</button>
          ))}
        </div>
        <label className="sort">Campionato
          <select value={league} onChange={e => setLeague(e.target.value as LeagueId | '')}>
            <option value="">tutti</option>
            {LEAGUES.map(l => <option key={l.id} value={l.id}>{l.country}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={topOnly} onChange={e => setTopOnly(e.target.checked)} /> Solo prima divisione</label>
        <label className="check"><input type="checkbox" checked={onlyListed} onChange={e => setOnlyListed(e.target.checked)} /> Solo in vendita</label>
        <label className="check"><input type="checkbox" checked={affordable} onChange={e => setAffordable(e.target.checked)} /> Solo quelli che posso pagare</label>
        <label className="sort">Ordina per
          <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
            <option value="skill">valore tecnico</option>
            <option value="price">prezzo</option>
            <option value="age">età</option>
          </select>
        </label>
      </div>
      <p className="hint">Rosa: {size}/{MAX_SQUAD}. Chi non è in vendita costa una volta e mezza il suo valore, i tre migliori di ogni squadra più del doppio.</p>
      {msg && <p className="toast" role="status">{msg}</p>}

      {list.length === 0 ? <p className="empty">Nessun giocatore con questi filtri. Prova a togliere "Solo in vendita".</p> : (
        <table className="grid">
          <thead>
            <tr><th>Ruolo</th><th className="l">Giocatore</th><th>Età</th><th>Valore tecnico</th><th className="l hide-s">Club</th><th>Prezzo</th><th className="hide-s">Ingaggio</th><th /></tr>
          </thead>
          <tbody>
            {list.map(({ p, price }) => {
              const t = game.teams[p.teamId]
              return (
                <tr key={p.id}>
                  <td><PosTag pos={p.pos} role={p.role} /></td>
                  <td className="l name">{p.name}{p.forSale && <span className="st st-sale">in vendita</span>}</td>
                  <td>{p.age}</td>
                  <td><Skill value={p.skill} /></td>
                  <td className="l hide-s"><Crest team={t} /> {t.name} <small>{t.tier === 1 ? leagueOf(t.league).name : leagueOf(t.league).lower}</small></td>
                  <td className="num">{money(price)}</td>
                  <td className="num hide-s">{money(p.salary)}</td>
                  <td>
                    <button className="btn-solid small" disabled={price > me.budget || size >= MAX_SQUAD}
                      onClick={() => setMsg(update(g => buy(g, p.id)).msg)}>Compra</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
