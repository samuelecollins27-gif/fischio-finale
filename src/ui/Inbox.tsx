import { useState } from 'react'
import type { Game, NewsKind } from '../game/types'
import type { Nav, Update } from '../App'
import { seasonLabel } from '../game/season'
import { newsWhen } from '../game/news'
import { Offers } from './Offers'
import { NEWS_FROM } from './format'
import { LinkedText, useNames } from './links'


export function Inbox({ game, update, nav }: { game: Game; update: Update; nav: Nav }) {
  const [kind, setKind] = useState<NewsKind | ''>('')
  const names = useNames(game)
  const list = game.news.filter(n => !kind || (n.kind ?? 'lega') === kind)
  return (
    <div className="inbox">
      <Offers game={game} update={update} nav={nav} />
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
              <p><LinkedText text={n.text} index={names} nav={nav} /></p>
              <small>{seasonLabel(n.season)}, {newsWhen(game, n)}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
