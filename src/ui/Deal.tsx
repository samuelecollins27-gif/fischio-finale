import { useState } from 'react'
import type { Game, Offer, Player } from '../game/types'
import type { Update } from '../App'
import {
  acceptOffer, counterOffer, FREE, listPrice, money, rejectOffer, release, releaseCost, sellBlock, setListed, setLoanListed, transferWindow, yearsLeft,
  type Outcome,
} from '../game/market'
import {
  bid, bidLoan, clubMood, coolOff, dropTalk, INTEREST, interest, offerContract, openContract, optionPrice, talkBlock, talkOf, wageAsk, yearOptions,
} from '../game/talks'
import { roundMoney } from '../game/players'

type Say = (r: Outcome) => void

/** A sum of money moved in steps of about 5%, with a slider for the big jumps. */
function Amount({ label, value, set, min, max, wage }: { label: string; value: number; set: (n: number) => void; min: number; max: number; wage?: boolean }) {
  const snap = (n: number) => Math.max(min, Math.min(max, wage ? Math.round(n) : roundMoney(n)))
  const step = (dir: 1 | -1) => {
    const d = Math.max(wage ? 1 : value < 1000 ? 25 : value < 10000 ? 100 : 500, value * 0.05)
    set(snap(value + dir * d))
  }
  return (
    <div className="amount">
      <span className="amount-l">{label}</span>
      <div className="amount-row">
        <button className="icon-btn" onClick={() => step(-1)} disabled={value <= min} aria-label={`Diminuisci: ${label}`}>−</button>
        <output>{money(value)}{wage && <small> a turno</small>}</output>
        <button className="icon-btn" onClick={() => step(1)} disabled={value >= max} aria-label={`Aumenta: ${label}`}>+</button>
      </div>
      <input type="range" min={min} max={max} step={wage ? 1 : 5} value={value} onChange={e => set(snap(Number(e.target.value)))} aria-label={label} aria-valuetext={money(value)} />
    </div>
  )
}

function Patience({ tries, who }: { tries: number; who: string }) {
  return (
    <p className="patience" title="Ogni offerta rifiutata consuma pazienza: quando finisce, la trattativa salta">
      Pazienza {who} <span aria-hidden="true">{[0, 1, 2, 3].map(i => <i key={i} className={i < tries ? 'on' : ''} />)}</span><b>{tries} su 4</b>
    </p>
  )
}

/** Bid to the club: buy, or borrow until June. */
function ClubStage({ game, p, update, say }: { game: Game; p: Player; update: Update; say: Say }) {
  const t = talkOf(game, p.id)
  const [mode, setMode] = useState<'buy' | 'loan'>(t?.kind === 'loan' ? 'loan' : 'buy')
  const [amount, setAmount] = useState(() => t?.kind === 'buy' && t.counter ? t.counter : p.forSale ? listPrice(game, p) : p.value)
  const [pct, setPct] = useState(50)
  const [option, setOption] = useState(false)
  const me = game.teams[game.myTeam]
  const mood = clubMood(game, p)
  const block = talkBlock(game, p, mode === 'loan')
  const live = t && t.stage === 'club' && t.kind === mode ? t : undefined
  const want = interest(game, p, mode === 'loan')

  return (
    <div className="deal">
      <div className="seg full" role="radiogroup" aria-label="Tipo di offerta">
        <button role="radio" aria-checked={mode === 'buy'} className={mode === 'buy' ? 'on' : ''} onClick={() => setMode('buy')}>Acquisto</button>
        <button role="radio" aria-checked={mode === 'loan'} className={mode === 'loan' ? 'on' : ''} onClick={() => setMode('loan')}>Prestito</button>
      </div>
      {mode === 'buy' && <p className={`mood mood-${mood.mood}`}>{mood.text}</p>}
      <p className="hint">Interesse del giocatore a venire da te: <b>{INTEREST[want].toLowerCase()}</b>.</p>
      {block ? <p className="warn">{block}</p> : (
        <>
          {live && <Patience tries={live.tries} who="del club" />}
          {mode === 'buy' ? (
            <>
              <Amount label="La tua offerta al club" value={amount} set={setAmount} min={roundMoney(p.value * 0.3)} max={roundMoney(Math.max(p.value * 4, amount))} />
              {live?.counter && <button className="btn-quiet" onClick={() => setAmount(live.counter!)}>Pareggia la richiesta: {money(live.counter)}</button>}
              <button className="btn-primary" disabled={amount > me.budget} onClick={() => say(update(g => bid(g, p.id, amount)))}>Invia offerta di {money(amount)}</button>
              <p className="hint">{amount > me.budget ? 'Supera il tuo budget: ' : 'Budget: '}{money(me.budget)}. Se il club accetta, tratti l'ingaggio con il giocatore.</p>
            </>
          ) : (
            <>
              <div className="amount">
                <span className="amount-l">Quota di ingaggio pagata da te</span>
                <div className="chips" role="radiogroup" aria-label="Quota di ingaggio">
                  {[0, 25, 50, 60, 70, 80, 90, 100].map(x => <button key={x} role="radio" aria-checked={pct === x} className={pct === x ? 'on' : ''} onClick={() => setPct(x)}>{x}%</button>)}
                </div>
              </div>
              <label className="check"><input type="checkbox" checked={option} onChange={e => setOption(e.target.checked)} /> Con diritto di riscatto a {money(optionPrice(game, p))}</label>
              <button className="btn-primary" onClick={() => say(update(g => bidLoan(g, p.id, pct, option)))}>Chiedi il prestito fino a giugno</button>
              <p className="hint">Ti costerebbe {money(Math.round(p.salary * pct / 100))} a turno.</p>
            </>
          )}
          {live && <button className="link" onClick={() => update(g => dropTalk(g, p.id))}>Lascia la trattativa</button>}
        </>
      )}
    </div>
  )
}

/** Wage and length, with the player's agent. */
function ContractStage({ game, p, update, say }: { game: Game; p: Player; update: Update; say: Say }) {
  const t = talkOf(game, p.id)!
  const renewing = t.kind === 'renew'
  const options = yearOptions(game, p, renewing)
  const [years, setYears] = useState(options[Math.min(options.length - 1, 2)])
  const ask = wageAsk(game, p, years, renewing)
  const [wage, setWage] = useState(ask)
  return (
    <div className="deal">
      <h3>{renewing ? 'Rinnovo del contratto' : `Contratto di ${p.name}`}</h3>
      {t.fee ? <p className="mood mood-lista">Accordo con il club a {money(t.fee)}. Manca la firma del giocatore.</p> : null}
      <Patience tries={t.tries} who="dell'agente" />
      <div className="amount">
        <span className="amount-l">Scadenza a giugno</span>
        <div className="chips" role="radiogroup" aria-label="Scadenza del contratto">
          {options.map(y => <button key={y} role="radio" aria-checked={years === y} className={years === y ? 'on' : ''} onClick={() => { setYears(y); setWage(wageAsk(game, p, y, renewing)) }}>{game.season + y}</button>)}
        </div>
      </div>
      <Amount wage label="Ingaggio offerto" value={wage} set={setWage} min={1} max={Math.max(5, ask * 2, wage)} />
      <p className="hint">L'agente è partito da {money(ask)} a turno; oggi guadagna {money(p.salary)}.</p>
      {t.counter && t.counter !== wage && <button className="btn-quiet" onClick={() => setWage(t.counter!)}>Pareggia la richiesta: {money(t.counter)}</button>}
      <button className="btn-primary" onClick={() => say(update(g => offerContract(g, p.id, wage, years)))}>Proponi il contratto</button>
      <button className="link" onClick={() => update(g => dropTalk(g, p.id))}>Lascia la trattativa</button>
    </div>
  )
}

/** My own player: renew, list, lend, release. */
function MineStage({ game, p, update, say }: { game: Game; p: Player; update: Update; say: Say }) {
  const [ask, setAsk] = useState(() => listPrice(game, p))
  const [sure, setSure] = useState(false)
  const me = game.teams[game.myTeam]
  const w = transferWindow(game)
  const block = sellBlock(game, p)
  const cost = releaseCost(game, p)
  const wait = coolOff(game, talkOf(game, p.id))
  const canRenew = yearOptions(game, p, true).length > 0

  if (p.loan) return (
    <div className="deal">
      <p className="mood mood-lista">In prestito da {game.teams[p.loan.from].name} fino a giugno. Paghi il {p.loan.wagePct}% dell'ingaggio.</p>
      {p.loan.option
        ? <button className="btn-primary" disabled={me.budget < p.loan.option || wait > 0} onClick={() => say(update(g => openContract(g, p.id)))}>Riscatta per {money(p.loan.option)}</button>
        : <p className="hint">Il prestito non prevede il riscatto: a fine stagione torna al suo club.</p>}
    </div>
  )
  return (
    <div className="deal">
      {yearsLeft(game, p) === 1 && <p className="warn">Contratto in scadenza: senza rinnovo a giugno se ne va a parametro zero.</p>}
      <button className="btn-primary" disabled={wait > 0 || !canRenew} onClick={() => say(update(g => openContract(g, p.id)))}>Tratta il rinnovo</button>
      {wait > 0 && <p className="hint">L'agente non vuole parlarne per altri {wait} turni.</p>}

      <h3>Cessione</h3>
      <Amount label="Prezzo richiesto" value={ask} set={setAsk} min={roundMoney(p.value * 0.5)} max={roundMoney(p.value * 3)} />
      {p.forSale ? (
        <div className="split">
          <button className="btn-quiet" disabled={ask === listPrice(game, p)} onClick={() => update(g => setListed(g, p.id, true, ask))}>Aggiorna il prezzo</button>
          <button className="btn-quiet on" onClick={() => update(g => setListed(g, p.id, false))}>Togli dalla lista</button>
        </div>
      ) : <button className="btn-quiet" onClick={() => update(g => setListed(g, p.id, true, ask))}>Metti in lista trasferimenti</button>}
      <button className={`btn-quiet ${p.loanListed ? 'on' : ''}`} aria-pressed={!!p.loanListed} onClick={() => update(g => setLoanListed(g, p.id, !p.loanListed))}>
        {p.loanListed ? 'Non cercare più un prestito' : 'Cerca una squadra in prestito'}
      </button>
      <p className="hint">{w.open ? 'Le offerte dei club arrivano dopo ogni turno. Un prezzo alto ne attira meno.' : `Le offerte arriveranno con il mercato ${w.name}, tra ${w.rounds} ${w.rounds === 1 ? 'turno' : 'turni'}.`}</p>

      <h3>Svincolo</h3>
      {sure ? (
        <>
          <p className="warn">Perdi {p.name} senza incassare nulla e paghi {money(cost)} di buonuscita.</p>
          <div className="split">
            <button className="btn-quiet" onClick={() => setSure(false)}>Annulla</button>
            <button className="btn-danger" onClick={() => { setSure(false); say(update(g => release(g, p.id))) }}>Conferma lo svincolo</button>
          </div>
        </>
      ) : <button className="btn-danger" disabled={!!block || me.budget < cost} onClick={() => setSure(true)}>Svincola: buonuscita di {money(cost)}</button>}
      {block ? <p className="hint">Non puoi svincolarlo: {block}.</p> : me.budget < cost && <p className="hint">Il budget non copre la buonuscita.</p>}
    </div>
  )
}

/** Everything I can do with a player on the market, in his card. */
export function Deal({ game, p, update, say }: { game: Game; p: Player; update: Update; say: Say }) {
  const t = talkOf(game, p.id)
  const props = { game, p, update, say }
  if (t?.stage === 'player') return <ContractStage key={`c${p.id}`} {...props} />
  if (p.teamId === game.myTeam) return <MineStage key={`m${p.id}${p.forSale}`} {...props} />
  if (p.loan?.from === game.myTeam) return <div className="deal"><p className="mood mood-lista">È tuo, in prestito a {game.teams[p.teamId].name} fino a giugno. Loro pagano il {p.loan.wagePct}% dell'ingaggio{p.loan.option ? ` e possono riscattarlo a ${money(p.loan.option)}` : ''}.</p></div>
  if (p.teamId === FREE) {
    const block = talkBlock(game, p)
    return (
      <div className="deal">
        <p className="mood mood-lista">È svincolato: non c'è cartellino da pagare e può firmare anche a mercato chiuso.</p>
        <p className="hint">Interesse del giocatore a venire da te: <b>{INTEREST[interest(game, p)].toLowerCase()}</b>.</p>
        {block ? <p className="warn">{block}</p> : <button className="btn-primary" onClick={() => say(update(g => openContract(g, p.id)))}>Offri un contratto</button>}
      </div>
    )
  }
  return <ClubStage key={`b${p.id}`} {...props} />
}

/** Answer to a club that wants one of my players. */
export function OfferActions({ game, o, update, say }: { game: Game; o: Offer; update: Update; say: Say }) {
  const [amount, setAmount] = useState<number | null>(null)
  const p = game.players.find(x => x.id === o.playerId)!
  return (
    <>
      <span className="actions">
        <button className="btn-primary small" onClick={() => say(update(g => acceptOffer(g, o)))}>Accetta</button>
        {o.kind === 'buy' && !o.final && <button className="btn-quiet small" aria-expanded={amount !== null} onClick={() => setAmount(amount === null ? roundMoney(Math.max(o.amount * 1.15, p.value)) : null)}>Rilancia</button>}
        <button className="btn-quiet small" onClick={() => update(g => rejectOffer(g, o))}>Rifiuta</button>
      </span>
      {amount !== null && !o.final && (
        <div className="counter">
          <Amount label="Quanto chiedi" value={amount} set={setAmount} min={o.amount} max={roundMoney(Math.max(p.value * 3, o.amount * 2))} />
          <button className="btn-primary small" onClick={() => { say(update(g => counterOffer(g, o, amount))); setAmount(null) }}>Chiedi {money(amount)}</button>
        </div>
      )}
    </>
  )
}
