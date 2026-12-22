import { useMemo, useState } from 'react'
import type { Game, Pos } from '../game/types'
import type { Nav, Update } from '../App'
import { askingPrice, buy, money, squadOf } from '../game/market'
import { MAX_SQUAD } from '../game/players'
import { divName } from '../game/season'
import { LEAGUES, type LeagueId } from '../game/leagues'
import { Crest, Face, Ovr, PosTag } from './bits'

type Sort = 'skill' | 'price' | 'age'

export function Market({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const [pos, setPos] = useState<Pos | ''>('')
  const [league, setLeague] = useState<LeagueId | ''>('')
  const [topOnly, setTopOnly] = useState(false)
  const [onlyListed, setOnlyListed] = useState(true)
  const [affordable, setAffordable] = useState(true)
  const [maxAge, setMaxAge] = useState(40)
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
      .filter(p => p.age <= maxAge)
      .filter(p => !league || game.teams[p.teamId].league === league)
      .filter(p => !topOnly || game.teams[p.teamId].tier === 1)
      .filter(p => !term || p.name.toLowerCase().includes(term) || game.teams[p.teamId].name.toLowerCase().includes(term))
      .map(p => ({ p, price: askingPrice(game, p) }))
      .filter(x => !affordable || x.price <= me.budget)
      .sort((a, b) => sort === 'skill' ? b.p.skill - a.p.skill : sort === 'price' ? a.price - b.price : a.p.age - b.p.age)
      .slice(0, 100)
  }, [game, me.id, me.budget, onlyListed, pos, q, sort, affordable, league, topOnly, maxAge])

  return (
    <div className="market">
      <div className="kpis">
        <div><span>Budget</span><b className={me.budget < 0 ? 'neg' : ''}>{money(me.budget)}</b></div>
        <div><span>Rosa</span><b>{size}<small>/{MAX_SQUAD}</small></b></div>
        <div><span>Offerte ricevute</span><b>{game.offers.length}</b></div>
      </div>
      {game.offers.length > 0 && <p className="note">Hai {game.offers.length === 1 ? 'un\'offerta' : `${game.offers.length} offerte`} per i tuoi giocatori: <button className="link" onClick={() => nav.go('inbox')}>valutale nelle notizie</button>.</p>}

      <div className="filters card">
        <input type="search" placeholder="Cerca giocatore o club" value={q} onChange={e => setQ(e.target.value)} aria-label="Cerca giocatore o club" />
        <div className="chips" role="radiogroup" aria-label="Ruolo">
          {(['', 'P', 'D', 'C', 'A'] as const).map(r => (
            <button key={r || 'all'} role="radio" aria-checked={pos === r} className={pos === r ? 'on' : ''} onClick={() => setPos(r)}>
              {r === '' ? 'Tutti' : r === 'P' ? 'Portieri' : r === 'D' ? 'Difensori' : r === 'C' ? 'Centrocampisti' : 'Attaccanti'}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <label>Campionato
            <select value={league} onChange={e => setLeague(e.target.value as LeagueId | '')}>
              <option value="">tutti</option>
              {LEAGUES.map(l => <option key={l.id} value={l.id}>{l.country}</option>)}
            </select>
          </label>
          <label>Età massima
            <select value={maxAge} onChange={e => setMaxAge(Number(e.target.value))}>
              {[21, 23, 25, 28, 30, 40].map(a => <option key={a} value={a}>{a === 40 ? 'qualsiasi' : `${a} anni`}</option>)}
            </select>
          </label>
          <label>Ordina per
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="skill">valutazione</option>
              <option value="price">prezzo</option>
              <option value="age">età</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={onlyListed} onChange={e => setOnlyListed(e.target.checked)} /> Solo in lista trasferimenti</label>
          <label className="check"><input type="checkbox" checked={affordable} onChange={e => setAffordable(e.target.checked)} /> Solo quelli che posso pagare</label>
          <label className="check"><input type="checkbox" checked={topOnly} onChange={e => setTopOnly(e.target.checked)} /> Solo prima divisione</label>
        </div>
      </div>
      <p className="hint">Chi è in lista si compra al suo valore. Gli altri costano una volta e mezza, i tre migliori di ogni squadra più del doppio.</p>
      {msg && <p className="toast" role="status">{msg}</p>}

      {list.length === 0 ? <p className="empty">Nessun giocatore con questi filtri. Prova a togliere "Solo in lista trasferimenti" o "Solo quelli che posso pagare".</p> : (
        <div className="table-wrap card flush">
          <table className="grid">
            <thead>
              <tr><th>Ruolo</th><th className="l">Giocatore</th><th>Età</th><th>Val.</th><th className="l hide-s">Club</th><th>Prezzo</th><th className="hide-m">Ingaggio</th><th /></tr>
            </thead>
            <tbody>
              {list.map(({ p, price }) => {
                const t = game.teams[p.teamId]
                return (
                  <tr key={p.id} className="row-click" onClick={() => nav.player(p.id)}>
                    <td><PosTag pos={p.pos} role={p.role} /></td>
                    <td className="l name"><Face p={p} size={34} /><button className="row-name" onClick={e => { e.stopPropagation(); nav.player(p.id) }}>{p.name}</button>{p.forSale && <span className="st st-sale">in lista</span>}</td>
                    <td>{p.age}</td>
                    <td><Ovr value={p.skill} /></td>
                    <td className="l hide-s club-cell"><Crest team={t} size={20} /> <span>{t.name}<small>{divName(t)}</small></span></td>
                    <td className="num">{money(price)}</td>
                    <td className="num hide-m">{money(p.salary)}</td>
                    <td>
                      <button className="btn-primary small" disabled={price > me.budget || size >= MAX_SQUAD}
                        onClick={e => { e.stopPropagation(); setMsg(update(g => buy(g, p.id)).msg) }}>Compra</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
