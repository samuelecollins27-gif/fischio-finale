import { useMemo, useState } from 'react'
import type { Game, Player, Pos } from '../game/types'
import type { Nav, Update } from '../App'
import { FREE, listPrice, money, squadOf, transferWindow } from '../game/market'
import { potText, scouted } from '../game/growth'
import { coolOff, interest } from '../game/talks'
import { MAX_SQUAD } from '../game/players'
import { divName } from '../game/season'
import { LEAGUES, type LeagueId } from '../game/leagues'
import { Face, OtherRoles, Ovr, PosFilter, PosTag, Status } from './bits'
import { Offers } from './Offers'
import { Icon } from './icons'
import { TeamLink } from './links'

type Sort = 'skill' | 'pot' | 'price' | 'age'

/** What the scouts expect, the middle of their range. */
const guess = (p: Player) => { const [low, high] = scouted(p, false); return (low + high) / 2 }

type Pool = 'all' | 'listed' | 'free' | 'watch'
const POOLS: Record<Pool, { label: string; keep: (p: Player, watched: Set<number>) => boolean; hint: string; empty: string }> = {
  all: { label: 'Tutti', keep: p => p.teamId !== FREE, hint: 'Chi non è in lista non ha un prezzo: mandi un\'offerta e il club accetta, rilancia o rifiuta. Poi tratti l\'ingaggio con il giocatore.', empty: 'Nessun giocatore con questi filtri. Prova ad allargare la ricerca.' },
  listed: { label: 'In lista', keep: p => p.forSale && p.teamId !== FREE, hint: 'I club vogliono venderli e dicono quanto chiedono. Puoi provare a offrire un po\' meno.', empty: 'Nessun giocatore in lista con questi filtri.' },
  free: { label: 'Svincolati', keep: p => p.teamId === FREE, hint: 'Senza cartellino e disponibili tutto l\'anno: devi convincere solo il giocatore.', empty: 'Nessuno svincolato con questi filtri. Arrivano soprattutto a giugno, quando scadono i contratti.' },
  watch: { label: 'Osservati', keep: (p, w) => w.has(p.id), hint: 'I giocatori che hai segnato con "Osserva" nella loro scheda.', empty: 'Non osservi ancora nessuno: usa "Osserva" nella scheda di un giocatore.' },
}

export function Market({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const me = game.teams[game.myTeam]
  const [pos, setPos] = useState<Pos | ''>('')
  const [league, setLeague] = useState<LeagueId | ''>('')
  const [topOnly, setTopOnly] = useState(false)
  const [from, setFrom] = useState<Pool>('all')
  const [affordable, setAffordable] = useState(false)
  const [willing, setWilling] = useState(true)
  const [maxAge, setMaxAge] = useState(40)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('skill')
  const [open, setOpen] = useState(false)
  const active = [league, maxAge < 40, affordable, topOnly].filter(Boolean).length
  const size = squadOf(game, me.id).length

  const w = transferWindow(game)
  const talks = game.talks.map(t => ({ t, p: game.players.find(p => p.id === t.playerId) })).filter(x => x.p)
  const pool = POOLS[from]

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const watched = new Set(game.watch)
    return game.players
      .filter(p => p.teamId !== me.id && p.loan?.from !== me.id)
      .filter(p => pool.keep(p, watched))
      .filter(p => !pos || p.pos === pos)
      .filter(p => p.age <= maxAge)
      .filter(p => !league || game.teams[p.teamId]?.league === league)
      .filter(p => !topOnly || game.teams[p.teamId]?.tier === 1)
      .filter(p => !affordable || p.teamId === FREE || p.value <= me.budget)
      .filter(p => !willing || interest(game, p) >= 2)
      .filter(p => !term || p.name.toLowerCase().includes(term) || (game.teams[p.teamId]?.name.toLowerCase().includes(term) ?? false))
      .sort((a, b) => sort === 'skill' ? b.skill - a.skill : sort === 'pot' ? guess(b) - guess(a) || b.skill - a.skill : sort === 'price' ? a.value - b.value : a.age - b.age)
      .slice(0, 100)
  }, [game, me.id, me.budget, pool, pos, q, sort, affordable, willing, league, topOnly, maxAge])

  return (
    <div className="market">
      <div className="kpis">
        <div><span>Budget</span><b className={me.budget < 0 ? 'neg' : ''}>{money(me.budget)}</b></div>
        <div><span>Rosa</span><b>{size}<small>/{MAX_SQUAD}</small></b></div>
        <div><span>Offerte ricevute</span><b>{game.offers.length}</b></div>
      </div>
      <p className={`window ${w.open ? 'open' : ''}`}>
        <b>{w.open ? `Mercato ${w.name} aperto` : 'Mercato chiuso'}</b>
        <span>{w.open ? `Chiude tra ${w.rounds} ${w.rounds === 1 ? 'turno' : 'turni'}.` : `Il mercato ${w.name} apre tra ${w.rounds} ${w.rounds === 1 ? 'turno' : 'turni'}. Intanto puoi prendere gli svincolati e rinnovare i contratti.`}</span>
      </p>
      <Offers game={game} update={update} nav={nav} />
      {talks.length > 0 && (
        <section className="card talks">
          <h2>Le tue trattative</h2>
          <ul className="plist">
            {talks.map(({ t, p }) => (
              <li key={t.playerId}><button onClick={() => nav.player(t.playerId)}>
                <PosTag pos={p!.pos} role={p!.role} /><Face p={p!} size={28} /><span>{p!.name}</span>
                <small>{t.said}</small>
                <span className={`st ${t.stage === 'broken' ? 'st-inj' : t.stage === 'player' ? 'st-xi' : 'st-sale'}`}>{t.stage === 'broken' ? `Saltata, riprova tra ${coolOff(game, t)}` : t.stage === 'player' ? 'Contratto' : t.kind === 'loan' ? 'Prestito' : 'Con il club'}</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}

      <div className="seg pools" role="radiogroup" aria-label="Chi cercare">
        {(Object.keys(POOLS) as Pool[]).map(k => <button key={k} role="radio" aria-checked={from === k} className={from === k ? 'on' : ''} onClick={() => setFrom(k)}>{POOLS[k].label}</button>)}
      </div>
      <div className="filters card">
        <input type="search" placeholder="Cerca giocatore o club" value={q} onChange={e => setQ(e.target.value)} aria-label="Cerca giocatore o club" />
        <PosFilter value={pos} onChange={setPos} label="Ruolo" />
        <button className="btn-quiet show-s filter-toggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(o => !o)}><Icon name="filter" size={18} /> Filtri e ordine{active > 0 && ` (${active})`}</button>
        <div id="filters" className={`filter-row ${open ? 'open' : ''}`}>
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
              <option value="pot">potenziale</option>
              <option value="price">prezzo</option>
              <option value="age">età</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={affordable} onChange={e => setAffordable(e.target.checked)} /> Valore nel mio budget</label>
          <label className="check"><input type="checkbox" checked={willing} onChange={e => setWilling(e.target.checked)} /> Solo chi verrebbe da me</label>
          <label className="check"><input type="checkbox" checked={topOnly} onChange={e => setTopOnly(e.target.checked)} /> Solo prima divisione</label>
        </div>
      </div>
      <p className="hint">{pool.hint}<span className="show-s"> Tocca un giocatore per trattare.</span></p>

      {list.length === 0 ? <p className="empty">{pool.empty}</p> : (
        <div className="table-wrap card flush">
          <table className="grid market-table">
            <thead>
              <tr><th>Ruolo</th><th className="l">Giocatore</th><th className="hide-s">Età</th><th>Val.</th><th className="hide-s">Pot.</th><th className="l hide-s">Club</th><th className="hide-s">Valore</th><th>Richiesta</th><th className="hide-m">Ingaggio</th><th className="hide-m">Contratto</th><th className="hide-s" /></tr>
            </thead>
            <tbody>
              {list.map(p => {
                const t = p.teamId === FREE ? null : game.teams[p.teamId]
                return (
                  <tr key={p.id} className="row-click" onClick={() => nav.player(p.id)}>
                    <td className="roles-cell"><PosTag pos={p.pos} role={p.role} /><OtherRoles p={p} /></td>
                    <td className="l name"><Face p={p} size={34} /><button className="row-name" onClick={e => { e.stopPropagation(); nav.player(p.id) }}>{p.name}</button><Status p={p} /><small className="show-s who">{p.age} anni{p.age <= 25 && `, pot. ${potText(scouted(p, false))}`}, {t ? t.name : 'svincolato'}</small></td>
                    <td className="hide-s">{p.age}</td>
                    <td><Ovr value={p.skill} /></td>
                    <td className={`hide-s pot-cell ${scouted(p, false)[1] > p.skill ? 'can-grow' : ''}`}>{potText(scouted(p, false))}</td>
                    <td className="l hide-s club-cell">{t ? <TeamLink team={t} nav={nav} size={20}><span>{t.name}<small>{divName(t)}</small></span></TeamLink> : <span>Svincolato</span>}</td>
                    <td className="num hide-s">{money(p.value)}</td>
                    <td className="num">{!t ? 'A zero' : p.forSale ? money(listPrice(game, p)) : <span className="hint-s">su offerta</span>}</td>
                    <td className="num hide-m">{money(p.salary)}</td>
                    <td className="hide-m">{t ? p.until : '–'}</td>
                    <td className="hide-s">
                      <button className="btn-quiet small" onClick={e => { e.stopPropagation(); nav.player(p.id) }}>{t ? 'Tratta' : 'Contratto'}</button>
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
