import { useEffect, useMemo, useState } from 'react'
import type { Fixture, Formation, Game, Mentality, Player, Pressing } from '../game/types'
import type { Nav } from '../App'
import { moveTo, clockOf, possession, setFormation, setMentality, setPressing, slotOf, stepMinute, substitute, surname, type MatchState } from '../game/engine'
import { DIVISIONS, divKey, divName, finishRound, lookup, startRound, strength } from '../game/season'
import { cupName, matchLabel } from '../game/cups'
import { finishFriendly, nextFriendly, startFriendly } from '../game/friendlies'
import { Bar, Face, Fit, OtherRoles, Ovr, PosTag, Voto } from './bits'
import { FORMATIONS } from '../game/players'
import { fitOf } from '../game/tactics'
import { DragGhost, Pitch, useSwapDrag } from './Pitch'
import { Icon } from './icons'
import { EV_ICON } from './format'
import { EventText, Scorers, TeamLink } from './links'

type Phase = 'pre' | 'run' | 'pause' | 'half' | 'end'
const SPEEDS = [['Lenta', 650], ['Normale', 260], ['Veloce', 60]] as const


export function Momentum({ values, events, minutes = 95 }: { values: number[]; events: { min: number; side: 0 | 1; kind: string }[]; minutes?: number }) {
  const w = Math.max(minutes, values.length)
  return (
    <svg className="momentum" viewBox={`0 0 ${w} 44`} preserveAspectRatio="none" role="img" aria-label="Andamento della partita: sopra la squadra di casa, sotto gli ospiti">
      <line x1="0" x2={w} y1="22" y2="22" className="m-axis" />
      <line x1="45" x2="45" y1="2" y2="42" className="m-half" />
      {values.map((v, i) => (
        <rect key={i} x={i + 0.1} width="0.8" y={v >= 0 ? 22 - v * 19 : 22} height={Math.max(0.4, Math.abs(v) * 19)} className={v >= 0 ? 'm-h' : 'm-a'} />
      ))}
      {events.filter(e => e.kind === 'goal').map((e, i) => (
        <circle key={i} cx={Math.min(w - 1, e.min - 0.5)} cy={e.side === 0 ? 3 : 41} r="1.6" className={e.side === 0 ? 'm-gh' : 'm-ga'} />
      ))}
    </svg>
  )
}

export function Match({ game, nav: appNav, onDone }: { game: Game; nav: Nav; onDone: (fn: (g: Game) => void) => void }) {
  const players = useMemo(() => lookup(game), [game])
  const [friendly] = useState(() => !!nextFriendly(game))
  // the round's matches are mutable simulation state; `tick` re-renders after each minute
  const [ms] = useState(() => friendly ? [startFriendly(game)] : startRound(game))
  const [, setTick] = useState(0)
  const [phase, setPhase] = useState<Phase>('pre')
  const [speed, setSpeed] = useState(1)
  const [assistant, setAssistant] = useState(true)
  const [outPick, setOutPick] = useState<number | null>(null)
  const [tab, setTab] = useState<'feed' | 'stats' | 'xi'>('feed')
  const [flash, setFlash] = useState(0)

  // reading a page takes time: the match waits
  const pause = () => setPhase(ph => ph === 'run' ? 'pause' : ph)
  const nav: Nav = { ...appNav, player: id => { pause(); appNav.player(id) }, team: id => { pause(); appNav.team(id) } }

  const mine = ms.find(m => m.sides.some(s => s.teamId === game.myTeam))!
  const s: 0 | 1 = mine.sides[0].teamId === game.myTeam ? 0 : 1
  const meT = game.teams[game.myTeam]
  const others = ms.filter(m => m !== mine)
  const inDiv = (m: MatchState, d: { league: string; tier: number }) => { const f = game.fixtures[m.fixture]; return f.league === d.league && f.tier === d.tier }
  const fx: Partial<Fixture> = friendly ? {} : game.fixtures[mine.fixture]
  const comp = (m: MatchState) => game.fixtures[m.fixture].comp
  const sameDiv = others.filter(m => fx.comp ? comp(m) === fx.comp : inDiv(m, meT))
  const otherDivs = [
    ...DIVISIONS.filter(d => fx.comp || !(d.league === meT.league && d.tier === meT.tier)).map(d => ({ key: divKey(d), name: divName(d), list: others.filter(m => inDiv(m, d)) })),
    ...[...new Set(others.map(comp))].filter(c => c && c !== fx.comp).map(c => ({ key: c!, name: cupName(c!), list: others.filter(m => comp(m) === c) })),
  ].filter(x => x.list.length)

  useEffect(() => {
    if (phase !== 'run') return
    const id = setInterval(() => {
      let goal = false
      for (const m of ms) {
        const ev = stepMinute(m, Math.random, players, m === mine ? assistant : true)
        if (m === mine && ev.some(e => e.kind === 'goal')) goal = true
      }
      if (goal) setFlash(f => f + 1)
      setTick(t => t + 1)
      if (ms.every(m => m.done)) setPhase('end')
      else if (mine.minute === 45) setPhase('half')
    }, SPEEDS[speed][1])
    return () => clearInterval(id)
  }, [phase, speed, players, mine, ms, assistant])

  const skipToEnd = () => {
    for (const m of ms) while (!m.done) stepMinute(m, Math.random, players, true)
    setTick(t => t + 1)
    setPhase('end')
  }

  const side = mine.sides[s]
  const live = phase !== 'end'
  const redraw = () => setTick(t => t + 1)
  const onField = (id: number) => side.onPitch.includes(id)
  /** Two on the pitch trade places, one on the pitch and one on the bench is a substitution. */
  const change = (a: number, b: number) => {
    if (!live) return
    if (onField(a) && onField(b)) moveTo(mine, s, a, side.slot[b])
    else if (onField(a)) substitute(mine, s, a, b, players)
    else if (onField(b)) substitute(mine, s, b, a, players)
    else return
    setOutPick(null)
    redraw()
  }
  const move = (id: number, slot: number) => {
    if (!live || !onField(id)) return
    moveTo(mine, s, id, slot)
    setOutPick(null)
    redraw()
  }
  const tap = (p: Player) => {
    if (!live) return
    if (phase === 'run') setPhase('pause')
    if (outPick === null) setOutPick(p.id)
    else if (outPick === p.id) setOutPick(null)
    else if (!onField(outPick) && !onField(p.id)) setOutPick(p.id)
    else change(outPick, p.id)
  }
  const { ghost, bind } = useSwapDrag((id, to) => {
    if (to.id !== undefined) change(id, to.id)
    else if (to.slot !== undefined) move(id, to.slot)
  }, id => live && (onField(id) || side.subsLeft > 0))
  const mentality = (m: Mentality) => { setMentality(mine, s, m); redraw() }

  // the bench, best fit for the selected player's place first
  const spot = outPick !== null && onField(outPick) ? slotOf(side, outPick).role : null
  const benchList = side.bench.map(id => players.get(id)!)
  if (spot) benchList.sort((x, y) => y.skill * fitOf(y, spot) - x.skill * fitOf(x, spot))

  // on a phone the match controls are a bar at the bottom: there this one sits with the team
  const helper = (cls: string) => <label className={`check ${cls}`}><input type="checkbox" checked={assistant} onChange={e => setAssistant(e.target.checked)} /> Il vice gestisce cambi e infortuni</label>

  const [h, a] = mine.sides.map(x => game.teams[x.teamId])
  const clock = phase === 'pre' ? '00' : mine.extraFrom !== undefined ? String(Math.min(120, clockOf(mine))) : mine.minute > 90 ? `90+${mine.minute - 90}` : String(mine.minute).padStart(2, '0')
  const [ph, pa] = possession(mine)
  const st = [mine.sides[0].stats, mine.sides[1].stats]
  const live6 = (sd: 0 | 1, id: number) => Math.max(3.5, Math.min(10, Math.round((mine.sides[sd].rt[id] ?? 6) * 2) / 2))
  const find = (id: number) => players.get(id)

  return (
    <div className={`match ${phase === 'pre' ? '' : 'playing'}`}>
      <section className="scoreboard" aria-live="polite">
        <div className="sb-team">
          <TeamLink team={h} nav={nav} size={64} className="nt"><b>{h.name}</b></TeamLink>
          <Scorers events={mine.events} side={0} find={find} nav={nav} />
        </div>
        <div className="sb-mid">
          <div className="led-board big" key={flash}>
            <span className="led-txt">{mine.sides[0].goals}</span><span className="led-sep">-</span><span className="led-txt">{mine.sides[1].goals}</span>
          </div>
          {(fx.comp || mine.pens) && <span className="sb-comp">{mine.pens ? `${mine.pens[0]} – ${mine.pens[1]} ai rigori` : matchLabel(fx as Fixture)}{mine.agg && fx.leg === 2 && ` · totale ${mine.sides[0].goals + mine.agg[0]} – ${mine.sides[1].goals + mine.agg[1]}`}</span>}
          <div className="sb-clock"><span className="led-board clock"><span className="led-txt">{clock}'</span></span>
            <span className="sb-phase">{phase === 'half' ? 'Intervallo' : phase === 'end' ? 'Finale' : phase === 'pause' ? 'In pausa' : phase === 'pre' ? 'Pre-partita' : mine.extraFrom !== undefined ? 'Supplementari' : 'In corso'}{friendly && ', amichevole'}</span>
          </div>
        </div>
        <div className="sb-team">
          <TeamLink team={a} nav={nav} size={64} className="nt"><b>{a.name}</b></TeamLink>
          <Scorers events={mine.events} side={1} find={find} nav={nav} />
        </div>
        {phase !== 'pre' && <Momentum values={mine.momentum} events={mine.events} />}
      </section>

      <div className="match-controls">
        {phase === 'pre' && <button className="btn-primary big" onClick={() => setPhase('run')}><Icon name="whistle" /> Calcio d'inizio</button>}
        {phase === 'run' && <button className="btn-quiet" onClick={() => setPhase('pause')}><Icon name="pause" /> Pausa</button>}
        {(phase === 'pause' || phase === 'half') && <button className="btn-primary" onClick={() => { setOutPick(null); setPhase('run') }}><Icon name="play" /> {phase === 'half' ? 'Secondo tempo' : 'Riprendi'}</button>}
        {phase === 'end' && <button className="btn-primary big" onClick={() => onDone(g => friendly ? finishFriendly(g, mine, Math.random) : finishRound(g, ms, Math.random))}>Pagelle e risultati <Icon name="arrow" /></button>}
        {live && (
          <>
            <div className="seg" role="radiogroup" aria-label="Velocità">
              {SPEEDS.map(([label], i) => (
                <button key={label} role="radio" aria-checked={speed === i} className={speed === i ? 'on' : ''} onClick={() => setSpeed(i)}>{label}</button>
              ))}
            </div>
            <button className="btn-quiet" onClick={skipToEnd}><Icon name="ffwd" /> Vai al risultato</button>
            {helper(phase === 'pre' ? '' : 'hide-s')}
          </>
        )}
        {phase === 'pre' && <button className="btn-quiet" onClick={() => nav.go('tactics')}><Icon name="tactics" /> Cambia formazione</button>}
      </div>

      {phase === 'pre' ? (
        <PreMatch game={game} m={mine} players={players} nav={nav} />
      ) : (
        <div className="match-grid">
          <section className="card match-main">
            <div className="seg full" role="tablist" aria-label="Dettagli">
              <button role="tab" aria-selected={tab === 'feed'} className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>Cronaca</button>
              <button role="tab" aria-selected={tab === 'stats'} className={tab === 'stats' ? 'on' : ''} onClick={() => setTab('stats')}>Statistiche</button>
              <button role="tab" aria-selected={tab === 'xi'} className={tab === 'xi' ? 'on' : ''} onClick={() => setTab('xi')}>Voti live</button>
            </div>
            {tab === 'feed' && (
              mine.events.length === 0 ? <p className="empty">Ancora niente da segnalare.</p> : (
                <ol className="feed">
                  {[...mine.events].reverse().map((e, i) => (
                    <li key={mine.events.length - i} className={`ev ev-${e.kind} ${e.side === 0 ? 'home' : 'away'}`}>
                      <span className="ev-min">{e.min}'</span>
                      <span className="ev-ico" aria-hidden="true">{EV_ICON[e.kind]}</span>
                      <span className="ev-txt"><EventText e={e} find={find} nav={nav} />{e.kind !== 'half' && <small> {game.teams[mine.sides[e.side].teamId].short}</small>}</span>
                    </li>
                  ))}
                </ol>
              )
            )}
            {tab === 'stats' && (
              <dl className="mstats">
                <div><dt>Possesso</dt><dd><Bar a={ph} b={pa} fmt={n => `${n}%`} /></dd></div>
                <div><dt>Tiri</dt><dd><Bar a={st[0].shots} b={st[1].shots} /></dd></div>
                <div><dt>Tiri in porta</dt><dd><Bar a={st[0].onTarget} b={st[1].onTarget} /></dd></div>
                <div><dt>Gol attesi (xG)</dt><dd><Bar a={Math.round(st[0].xg * 100) / 100} b={Math.round(st[1].xg * 100) / 100} fmt={n => n.toLocaleString('it-IT', { minimumFractionDigits: 2 })} /></dd></div>
                <div><dt>Calci d'angolo</dt><dd><Bar a={st[0].corners} b={st[1].corners} /></dd></div>
                <div><dt>Falli</dt><dd><Bar a={st[0].fouls} b={st[1].fouls} /></dd></div>
                <div><dt>Ammonizioni</dt><dd><Bar a={st[0].yellows} b={st[1].yellows} /></dd></div>
                <div><dt>Espulsioni</dt><dd><Bar a={st[0].reds} b={st[1].reds} /></dd></div>
              </dl>
            )}
            {tab === 'xi' && (
              <div className="live-ratings">
                {([0, 1] as const).map(sd => (
                  <ul key={sd}>
                    <li className="lr-head"><TeamLink team={game.teams[mine.sides[sd].teamId]} nav={nav} size={20}><span>{game.teams[mine.sides[sd].teamId].short}</span></TeamLink></li>
                    {mine.sides[sd].played.map(id => {
                      const p = players.get(id)!
                      const gone = !mine.sides[sd].onPitch.includes(id)
                      return <li key={id} className={gone ? 'gone' : ''}><PosTag pos={p.pos} role={p.role} /><button className="ll-name" onClick={() => nav.player(id)}>{surname(p)}</button><Voto value={live6(sd, id)} /></li>
                    })}
                  </ul>
                ))}
              </div>
            )}
          </section>

          <section className={`card bench-live ${ghost ? 'dragging' : ''}`} {...bind}>
            <header className="card-head"><h2>La tua squadra</h2><span className="pill">{side.subsLeft} cambi</span></header>
            <div className="seg full" role="radiogroup" aria-label="Atteggiamento">
              {(['difensiva', 'equilibrata', 'offensiva'] as Mentality[]).map(m => (
                <button key={m} role="radio" aria-checked={side.mentality === m} className={side.mentality === m ? 'on' : ''} disabled={!live} onClick={() => mentality(m)}>
                  {m === 'difensiva' ? 'Difesa' : m === 'equilibrata' ? 'Equilibrio' : 'Attacco'}
                </button>
              ))}
            </div>
            {live && helper('show-s')}
            <div className="live-opts">
              <label>Modulo
                <select value={side.formation} disabled={!live} onChange={e => { setFormation(mine, s, e.target.value as Formation, players); setOutPick(null); redraw() }}>
                  {FORMATIONS.map(f => <option key={f}>{f}</option>)}
                </select>
              </label>
              <label>Pressing
                <select value={side.pressing} disabled={!live} onChange={e => { setPressing(mine, s, e.target.value as Pressing); redraw() }}>
                  <option value="basso">Basso</option><option value="medio">Medio</option><option value="alto">Alto</option>
                </select>
              </label>
            </div>
            <Pitch compact formation={side.formation} colors={meT.colors} sel={outPick} onTap={tap} onSlot={slot => outPick !== null && move(outPick, slot)}
              tokens={side.onPitch.map(id => ({ p: players.get(id)!, slot: side.slot[id], cond: Math.round(side.cond[id] ?? 100) }))}
              badge={({ p }) => (
                <>
                  <Voto value={live6(s, p.id)} />
                  {side.booked.includes(p.id) && <i className="card-y" aria-label="ammonito" />}
                  {side.injuredNow.includes(p.id) && <i className="inj" aria-label="infortunato">+</i>}
                </>
              )} />
            <p className="hint">{!live ? 'Partita finita.' : outPick === null
              ? 'Tocca o trascina: due in campo si scambiano la posizione, uno in campo e uno in panchina fanno il cambio.'
              : onField(outPick) ? `${surname(players.get(outPick)!)}: tocca un compagno per scambiarli${side.subsLeft ? ' o chi entra dalla panchina' : ''}.` : `Entra ${surname(players.get(outPick)!)}: tocca chi esce.`}{outPick !== null && <> <button className="link" onClick={() => nav.player(outPick)}>Apri la scheda</button></>}</p>
            <h3>Panchina{side.subsLeft === 0 && ', cambi finiti'}</h3>
            <ul className="plist bench">
              {benchList.map(p => (
                <li key={p.id}>
                  <button data-pid={p.id} data-scroll="" disabled={!live || side.subsLeft === 0} aria-pressed={outPick === p.id} onClick={() => tap(p)}>
                    <PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span className="nm">{surname(p)} <OtherRoles p={p} /></span><Fit value={Math.round(side.cond[p.id] ?? 100)} /><Ovr value={p.skill} />
                  </button>
                </li>
              ))}
            </ul>
            <DragGhost ghost={ghost} player={ghost ? players.get(ghost.id) : undefined} />
          </section>

          {!friendly && <section className="card scores-card">
            <h2>{fx.comp ? cupName(fx.comp) : divName(meT)}</h2>
            <Scores list={sameDiv} game={game} nav={nav} />
            {otherDivs.map(({ key, name, list }) => (
              <details key={key}>
                <summary>{name}</summary>
                <Scores list={list} game={game} nav={nav} />
              </details>
            ))}
          </section>}
        </div>
      )}
    </div>
  )
}

function PreMatch({ game, m, players, nav }: { game: Game; nav: Nav; m: MatchState; players: ReturnType<typeof lookup> }) {
  const [h, a] = m.sides.map(x => game.teams[x.teamId])
  return (
    <div className="prematch">
      <section className="card">
        <h2>Confronto</h2>
        <dl className="mstats">
          <div><dt>Forza</dt><dd><Bar a={strength(game, h.id)} b={strength(game, a.id)} /></dd></div>
          <div><dt>Morale</dt><dd><Bar a={h.morale} b={a.morale} /></dd></div>
          <div><dt>Condizione media</dt><dd><Bar a={Math.round(m.sides[0].onPitch.reduce((s, id) => s + players.get(id)!.fitness, 0) / 11)} b={Math.round(m.sides[1].onPitch.reduce((s, id) => s + players.get(id)!.fitness, 0) / 11)} fmt={n => `${n}%`} /></dd></div>
        </dl>
      </section>
      {m.sides.map((sd, i) => (
        <section key={i} className="card">
          <header className="card-head"><h2><TeamLink team={game.teams[sd.teamId]} nav={nav} size={22} /></h2><span className="pill">{game.teams[sd.teamId].formation}</span></header>
          <ul className="plist">
            {sd.onPitch.map(id => { const p = players.get(id)!; return <li key={id}><button onClick={() => nav.player(id)}><PosTag pos={p.pos} role={p.role} /><Face p={p} size={28} /><span className="nm">{p.name}</span><Fit value={p.fitness} /><Ovr value={p.skill} /></button></li> })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Scores({ list, game, nav }: { list: MatchState[]; game: Game; nav: Nav }) {
  return (
    <ul className="scores">
      {list.map(m => {
        const last = m.events.findLast(e => e.kind === 'goal')
        const fresh = last && m.minute - last.min <= 2 && !m.done
        return (
          <li key={m.fixture} className={fresh ? 'fresh' : ''}>
            <TeamLink team={game.teams[m.sides[0].teamId]} nav={nav} className="sc-t r" />
            <span className="sc-n">{m.sides[0].goals} – {m.sides[1].goals}</span>
            <TeamLink team={game.teams[m.sides[1].teamId]} nav={nav} className="sc-t" />
          </li>
        )
      })}
    </ul>
  )
}
