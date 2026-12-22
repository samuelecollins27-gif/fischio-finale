import type { Game } from '../game/types'
import type { Nav } from '../App'
import { download, persistent } from '../save'
import { leagueOf, MAJORS } from '../game/leagues'
import { cupName } from '../game/cups'
import { seasonLabel } from '../game/season'
import { DATA_SOURCE } from '../game/generate'
import { Icon } from './icons'
import { TeamLink } from './links'

export function Career({ game, nav, onMenu }: { game: Game; nav: Nav; onMenu: () => void }) {
  const club = (name: string) => { const t = game.teams.filter(x => x.name === name); return t.length === 1 ? <TeamLink team={t[0]} nav={nav} /> : name }
  return (
    <div className="career-page">
      <section className="card">
        <h2>Salvataggio</h2>
        <p>{persistent ? 'La carriera si salva da sola in questo browser dopo ogni azione. Dal menu principale puoi aprirne un\'altra o crearne di nuove.' : 'Questo browser non permette di salvare: scarica il file per non perdere la carriera.'}</p>
        <div className="row-btns">
          <button className="btn-primary" onClick={onMenu}><Icon name="menu" /> Menu principale</button>
          <button className="btn-quiet" onClick={() => download(game)}><Icon name="download" /> Scarica il file della carriera</button>
        </div>
        <p className="hint">Il file si carica dal menu principale, anche su un altro dispositivo.</p>
      </section>

      <section className="card">
        <h2>Albo d'oro</h2>
        {game.history.length === 0 ? <p className="empty">Si scrive a fine stagione.</p> : (
          <div className="table-wrap">
            <table className="grid">
              <thead><tr><th className="l">Stagione</th><th className="l">Tu</th>{MAJORS.map(l => <th key={l.id} className="l hide-m">{l.name}</th>)}<th className="l hide-m">Champions</th></tr></thead>
              <tbody>
                {[...game.history].reverse().map(h => (
                  <tr key={h.season}>
                    <td className="l">{seasonLabel(h.season)}</td>
                    <td className="l">{club(h.myTeam)}, {h.myPos}° in {h.myTier === 1 ? leagueOf(h.myLeague).name : leagueOf(h.myLeague).lower}{!!h.myCups?.length && <small> · {h.myCups.map(cupName).join(', ')}</small>}</td>
                    {MAJORS.map(l => <td key={l.id} className="l hide-m">{club(h.champions[`${l.id}1`])}</td>)}<td className="l hide-m">{h.champions.UCL ? club(h.champions.UCL) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Dati e crediti</h2>
        <p className="hint">Rose, ruoli, età e valutazioni: {DATA_SOURCE}. Stemmi da EA SPORTS FC, FotMob e Wikimedia Commons; nomi e stemmi appartengono ai rispettivi club. Valori di mercato, ingaggi e bilanci sono stime del gioco. Novantesimo è un progetto amatoriale senza scopo di lucro.</p>
      </section>
    </div>
  )
}
