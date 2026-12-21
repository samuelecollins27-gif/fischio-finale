import { useRef, useState } from 'react'
import type { Game } from '../game/types'
import { money, squadOf } from '../game/market'
import { download } from '../save'
import { LEAGUES } from '../game/leagues'
import { seasonLabel } from '../game/season'
import { DATA_SOURCE } from '../game/generate'

export function Club({ game, onLoad, onReset }: { game: Game; onLoad: (g: Game) => void; onReset: () => void }) {
  const me = game.teams[game.myTeam]
  const f = game.finance
  const wages = squadOf(game, me.id).reduce((s, p) => s + p.salary, 0)
  const file = useRef<HTMLInputElement>(null)
  const [sure, setSure] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const importFile = async (fl: File) => {
    try {
      const g = JSON.parse(await fl.text()) as Game
      if (g.version !== 2 || !Array.isArray(g.teams)) throw new Error()
      onLoad(g)
    } catch {
      setError('Questo file non è un salvataggio di Fischio Finale.')
    }
  }

  return (
    <div className="club-page">
      <section>
        <h3>Conti della stagione</h3>
        <dl className="ledger">
          <dt>Stadio e diritti TV</dt><dd>{money(f.gate)}</dd>
          <dt>Premi</dt><dd>{money(f.prizes)}</dd>
          <dt>Saldo mercato</dt><dd className={f.transfers < 0 ? 'neg' : ''}>{money(f.transfers)}</dd>
          <dt>Ingaggi pagati</dt><dd className="neg">{money(-f.wages)}</dd>
          <dt className="total">Budget attuale</dt><dd className={`total ${me.budget < 0 ? 'neg' : ''}`}>{money(me.budget)}</dd>
        </dl>
        <p className="hint">Ingaggi: {money(wages)} a giornata. Pubblico medio in casa: {me.fans.toLocaleString('it-IT')}.</p>
        {me.budget < 0 && <p className="warn">Il club è in rosso: vendi qualcuno prima che la situazione peggiori.</p>}
      </section>

      <section>
        <h3>Notizie</h3>
        <ul className="news">
          {game.news.slice(0, 30).map((n, i) => (
            <li key={i}><small>{seasonLabel(n.season)}</small> {n.text}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Albo d'oro</h3>
        {game.history.length === 0 ? <p className="hint">Si scrive a fine stagione.</p> : (
          <table className="grid">
            <thead><tr><th>Stagione</th>{LEAGUES.map(l => <th key={l.id} className="l hide-s">{l.name}</th>)}<th className="l">Tu</th></tr></thead>
            <tbody>
              {[...game.history].reverse().map(h => (
                <tr key={h.season}>
                  <td>{seasonLabel(h.season)}</td>
                  {LEAGUES.map(l => <td key={l.id} className="l hide-s">{h.champions[`${l.id}1`]}</td>)}
                  <td className="l">{h.myPos}° in {h.myTier === 1 ? LEAGUES.find(l => l.id === h.myLeague)!.name : LEAGUES.find(l => l.id === h.myLeague)!.lower}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h3>Salvataggio</h3>
        <p className="hint">La carriera si salva da sola in questo browser dopo ogni azione. Per spostarla su un altro dispositivo, scarica il file e caricalo di là.</p>
        <div className="row-btns">
          <button className="btn-ghost" onClick={() => download(game)}>Scarica salvataggio</button>
          <button className="btn-ghost" onClick={() => file.current?.click()}>Carica salvataggio</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => e.target.files?.[0] && importFile(e.target.files[0])} />
          <button className="btn-danger" onClick={() => (sure ? onReset() : setSure(true))}>
            {sure ? 'Sì, cancella questa carriera' : 'Nuova carriera'}
          </button>
          {sure && <button className="btn-ghost" onClick={() => setSure(false)}>Annulla</button>}
        </div>
        {error && <p className="warn">{error}</p>}
      </section>

      <section>
        <h3>Dati</h3>
        <p className="hint">Rose, ruoli, età e valutazioni dei giocatori: {DATA_SOURCE}. Valori di mercato, ingaggi e bilanci sono stime del gioco.</p>
      </section>
    </div>
  )
}
