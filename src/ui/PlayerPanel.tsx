import { useEffect, useRef, useState } from 'react'
import type { Game } from '../game/types'
import type { Update } from '../App'
import { askingPrice, buy, money, quickSell, sellBlock, squadOf } from '../game/market'
import { currentLineup, MAX_SQUAD, roundMoney } from '../game/players'
import { divName } from '../game/season'
import { Crest, Face, Fit, FormDots, Ovr, Status, Voto } from './bits'
import { avgRating, POS_NAME } from './format'
import { Icon } from './icons'

export function PlayerPanel({ game, id, update, onClose }: { game: Game; id: number; update: Update; onClose: () => void }) {
  const p = game.players.find(x => x.id === id)
  const [msg, setMsg] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  if (!p) return null
  const team = game.teams[p.teamId]
  const mine = p.teamId === game.myTeam
  const me = game.teams[game.myTeam]
  const price = askingPrice(game, p)
  const xi = mine && currentLineup(me, squadOf(game, me.id)).includes(p.id)
  const block = sellBlock(game, p)
  const avg = avgRating(p)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={`Scheda di ${p.name}`} tabIndex={-1} ref={ref} onClick={e => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label="Chiudi"><Icon name="close" /></button>
        <header className="pp-head" style={{ '--c1': team.colors[0] } as React.CSSProperties}>
          <Face p={p} size={96} />
          <div>
            <h2>{p.name} <Ovr value={p.skill} big /></h2>
            <p>{POS_NAME[p.pos]} ({p.role}), {p.age} anni</p>
            <p className="pp-club"><Crest team={team} size={22} /> {team.name}, {divName(team)}</p>
          </div>
        </header>

        <div className="pp-status"><Status p={p} />{xi && <span className="st st-xi">Titolare</span>}</div>

        <dl className="facts">
          <div><dt>Valore</dt><dd>{money(p.value)}</dd></div>
          <div><dt>Ingaggio</dt><dd>{money(p.salary)}<small>/turno</small></dd></div>
          <div><dt>{mine ? 'Cessione subito' : 'Prezzo'}</dt><dd>{money(mine ? roundMoney(p.value * 0.7) : price)}</dd></div>
        </dl>

        <section className="pp-sec">
          <h3>Condizione</h3>
          <Fit value={p.fitness} wide />
          <p className="hint">{p.fitness >= 92 ? 'Fresco, pronto a giocare.' : p.fitness >= 82 ? 'Un po\' di fatica nelle gambe.' : 'Stanco: rende meno e rischia di più l\'infortunio. Fallo riposare.'}</p>
        </section>

        <section className="pp-sec">
          <h3>Stagione</h3>
          <dl className="stats-row">
            <div><dt>Presenze</dt><dd>{p.apps}</dd></div>
            <div><dt>Gol</dt><dd>{p.goals}</dd></div>
            <div><dt>Assist</dt><dd>{p.assists}</dd></div>
            <div><dt>Media voto</dt><dd><Voto value={avg === null ? null : Math.round(avg * 10) / 10} /></dd></div>
          </dl>
          <h3>Ultimi voti</h3>
          <FormDots p={p} />
        </section>

        {msg && <p className="toast" role="status">{msg}</p>}

        <div className="pp-actions">
          {mine ? (
            <>
              <button className={`btn-quiet ${p.forSale ? 'on' : ''}`} aria-pressed={p.forSale}
                onClick={() => update(g => { const x = g.players.find(y => y.id === p.id)!; x.forSale = !x.forSale })}>
                {p.forSale ? 'Togli dalla lista trasferimenti' : 'Metti in lista trasferimenti'}
              </button>
              <button className="btn-danger" disabled={!!block} title={block ?? undefined}
                onClick={() => { const r = update(g => quickSell(g, p.id, Math.random)); setMsg(r.msg); if (r.ok) setTimeout(onClose, 900) }}>
                Cedi subito per {money(roundMoney(p.value * 0.7))}
              </button>
              {block && <p className="hint">Non cedibile: {block}.</p>}
            </>
          ) : (
            <>
              <button className="btn-primary" disabled={price > me.budget || squadOf(game, me.id).length >= MAX_SQUAD}
                onClick={() => setMsg(update(g => buy(g, p.id)).msg)}>
                Acquista per {money(price)}
              </button>
              <p className="hint">{p.forSale ? 'È in lista trasferimenti: si compra al suo valore.' : 'Non è in vendita: il club chiede di più.'} Budget disponibile {money(me.budget)}.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
