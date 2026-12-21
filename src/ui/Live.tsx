import { useEffect, useMemo, useState } from 'react'
import type { Game } from '../game/types'
import { stepMinute, substitute, type MatchEvent, type MatchState } from '../game/engine'
import { DIVISIONS, divKey, divName, finishRound, lookup, startRound } from '../game/season'
import { Crest, PosTag } from './bits'

type Phase = 'pre' | 'run' | 'pause' | 'half' | 'end'
const SPEEDS = [['Lenta', 700], ['Normale', 280], ['Veloce', 70]] as const

const ICON: Record<MatchEvent['kind'], string> = { goal: '⚽', save: '🧤', miss: '↗', yellow: '🟨', red: '🟥', injury: '✚', sub: '⇄' }

export function Live({ game, onDone }: { game: Game; onDone: (fn: (g: Game) => void) => void }) {
  const players = useMemo(() => lookup(game), [game])
  // the round's matches are mutable simulation state; `tick` re-renders after each minute
  const [ms] = useState(() => startRound(game))
  const [, setTick] = useState(0)
  const [phase, setPhase] = useState<Phase>('pre')
  const [speed, setSpeed] = useState(1)
  const [outPick, setOutPick] = useState<number | null>(null)
  const [flash, setFlash] = useState(0)

  const mine = ms.find(m => m.sides.some(s => s.teamId === game.myTeam))!
  const s: 0 | 1 = mine.sides[0].teamId === game.myTeam ? 0 : 1
  const meT = game.teams[game.myTeam]
  const others = ms.filter(m => m !== mine)
  const isMine = (m: MatchState) => { const f = game.fixtures[m.fixture]; return f.league === meT.league && f.tier === meT.tier }
  const sameDiv = others.filter(isMine)
  const otherDivs = DIVISIONS.filter(d => !(d.league === meT.league && d.tier === meT.tier))
    .map(d => ({ d, list: others.filter(m => { const f = game.fixtures[m.fixture]; return f.league === d.league && f.tier === d.tier }) }))
    .filter(x => x.list.length)

  useEffect(() => {
    if (phase !== 'run') return
    const id = setInterval(() => {
      let goal = false
      for (const m of ms) {
        const ev = stepMinute(m, Math.random, players)
        if (m === mine && ev.some(e => e.kind === 'goal')) goal = true
      }
      if (goal) setFlash(f => f + 1)
      setTick(t => t + 1)
      if (ms.every(m => m.done)) setPhase('end')
      else if (mine.minute === 45) setPhase('half')
    }, SPEEDS[speed][1])
    return () => clearInterval(id)
  }, [phase, speed, players, mine, ms])

  const skipToEnd = () => {
    for (const m of ms) while (!m.done) stepMinute(m, Math.random, players)
    setTick(t => t + 1)
    setPhase('end')
  }

  const side = mine.sides[s]
  const canSub = (phase === 'pause' || phase === 'half' || phase === 'pre') && side.subsLeft > 0 && !mine.done
  const doSub = (inId: number) => {
    if (outPick === null) return
    substitute(mine, s, outPick, inId, players)
    setOutPick(null)
    setTick(t => t + 1)
  }

  const [h, a] = mine.sides.map(x => game.teams[x.teamId])
  const clock = phase === 'pre' ? '0' : mine.minute > 90 ? `90+${mine.minute - 90}` : String(mine.minute)

  return (
    <main className="page live">
      <section className="board" aria-live="polite">
        <div className="board-team"><Crest team={h} size={30} /><span>{h.name}</span></div>
        <div className="board-score" key={flash}>
          <span className="led">{mine.sides[0].goals}</span>
          <span className="led-sep">:</span>
          <span className="led">{mine.sides[1].goals}</span>
        </div>
        <div className="board-team away"><span>{a.name}</span><Crest team={a} size={30} /></div>
        <div className="board-clock">
          <span className="led small">{clock}'</span>
          <span className="board-status">{phase === 'half' ? 'Intervallo' : phase === 'end' ? 'Finale' : phase === 'pause' ? 'In pausa' : phase === 'pre' ? 'Pre-partita' : 'In corso'}</span>
        </div>
        <div className="board-stats">Occasioni {mine.sides[0].shots} – {mine.sides[1].shots}</div>
      </section>

      <div className="controls">
        {phase === 'pre' && <button className="btn-play" onClick={() => setPhase('run')}>Calcio d'inizio</button>}
        {phase === 'run' && <button className="btn-solid" onClick={() => setPhase('pause')}>Pausa per i cambi</button>}
        {(phase === 'pause' || phase === 'half') && <button className="btn-play" onClick={() => { setOutPick(null); setPhase('run') }}>{phase === 'half' ? 'Inizia il secondo tempo' : 'Riprendi'}</button>}
        {phase === 'end' && <button className="btn-play" onClick={() => onDone(g => finishRound(g, ms, Math.random))}>Salva risultati e continua</button>}
        {phase !== 'end' && (
          <>
            <div className="seg small" role="radiogroup" aria-label="Velocità">
              {SPEEDS.map(([label], i) => (
                <button key={label} role="radio" aria-checked={speed === i} className={speed === i ? 'on' : ''} onClick={() => setSpeed(i)}>{label}</button>
              ))}
            </div>
            <button className="btn-ghost" onClick={skipToEnd}>Vai al risultato</button>
          </>
        )}
      </div>

      <div className="live-grid">
        <section className="feed">
          <h3>Cronaca</h3>
          {mine.events.length === 0 ? <p className="hint">{phase === 'pre' ? 'Controlla gli undici qui accanto, poi fischia l\'inizio.' : 'Ancora niente da segnalare.'}</p> : (
            <ol>
              {[...mine.events].reverse().map((e, i) => (
                <li key={mine.events.length - i} className={`ev ev-${e.kind} ${e.side === s ? 'us' : 'them'}`}>
                  <span className="ev-min">{e.min}'</span>
                  <span className="ev-ico" aria-hidden="true">{ICON[e.kind]}</span>
                  <span>{e.text} <small>{game.teams[mine.sides[e.side].teamId].short}</small></span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="lineup">
          <h3>I tuoi in campo <small>{side.subsLeft} cambi rimasti</small></h3>
          {canSub && <p className="hint">{outPick === null ? 'Scegli chi esce, poi chi entra.' : 'Ora scegli chi entra dalla panchina.'}</p>}
          {!canSub && phase === 'run' && <p className="hint">Metti in pausa per fare i cambi.</p>}
          <ul className="players">
            {side.onPitch.map(id => {
              const p = players.get(id)!
              return (
                <li key={id}>
                  <button disabled={!canSub} aria-pressed={outPick === id} onClick={() => setOutPick(outPick === id ? null : id)}>
                    <PosTag pos={p.pos} role={p.role} /> <span className="nm">{p.name}</span>
                    {side.booked.includes(id) && <span aria-label="ammonito">🟨</span>}
                    {side.injuredNow.includes(id) && <span aria-label="infortunato">✚</span>}
                    <b>{p.skill}</b>
                  </button>
                </li>
              )
            })}
          </ul>
          <h4>Panchina</h4>
          <ul className="players bench">
            {side.bench.map(id => {
              const p = players.get(id)!
              return (
                <li key={id}>
                  <button disabled={!canSub || outPick === null} onClick={() => doSub(id)}>
                    <PosTag pos={p.pos} role={p.role} /> <span className="nm">{p.name}</span><b>{p.skill}</b>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="others">
          <h3>{divName(meT)}</h3>
          <Scores list={sameDiv} game={game} />
          {otherDivs.map(({ d, list }) => (
            <details key={divKey(d)}>
              <summary>{divName(d)}</summary>
              <Scores list={list} game={game} />
            </details>
          ))}
        </section>
      </div>
    </main>
  )
}

function Scores({ list, game }: { list: MatchState[]; game: Game }) {
  return (
    <ul className="scores">
      {list.map(m => {
        const last = m.events.findLast(e => e.kind === 'goal')
        const fresh = last && m.minute - last.min <= 2 && !m.done
        return (
          <li key={m.fixture} className={fresh ? 'fresh' : ''}>
            <span className="sc-t">{game.teams[m.sides[0].teamId].name}</span>
            <span className="sc-n">{m.sides[0].goals}–{m.sides[1].goals}</span>
            <span className="sc-t r">{game.teams[m.sides[1].teamId].name}</span>
          </li>
        )
      })}
    </ul>
  )
}
