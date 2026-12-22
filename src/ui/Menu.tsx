import { useEffect, useMemo, useRef, useState } from 'react'
import type { Game, Team } from '../game/types'
import { newGame, randomSeed, DATA_SOURCE } from '../game/generate'
import { cloneGame } from '../game/clone'
import { money, squadOf } from '../game/market'
import { isMajor, LEAGUES, leagueOf, MAJORS, type LeagueId } from '../game/leagues'
import { divName, objectiveFor, seasonLabel, strength } from '../game/season'
import { slotLabel } from '../game/calendar'
import { planFriendlies } from '../game/friendlies'
import { news } from '../game/news'
import { deleteCareer, listCareers, persistent, readFile, type CareerMeta } from '../save'
import { Crest, Face, Ovr, PosTag } from './bits'
import { Icon } from './icons'
import logo from './logo.svg'

type Step = 'home' | 'name' | 'league' | 'club'

export function Menu({ onOpen, onCreate }: { onOpen: (id: string) => void; onCreate: (g: Game) => void }) {
  const [step, setStep] = useState<Step>('home')
  const [careers, setCareers] = useState<CareerMeta[]>(() => listCareers())
  const [name, setName] = useState('')
  const [league, setLeague] = useState<LeagueId>('ITA')
  const [tier, setTier] = useState<1 | 2>(1)
  const [picked, setPicked] = useState<number | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const [world, setWorld] = useState<Game | null>(null)
  useEffect(() => { window.scrollTo(0, 0) }, [step])
  const begin = () => { if (!world) setWorld(newGame(randomSeed())); setStep('name') }

  const sign = (teamId: number) => {
    const g = cloneGame(world!)
    g.myTeam = teamId
    g.manager = name.trim() || 'Mister'
    for (const p of g.players) if (p.teamId === teamId) p.forSale = false
    g.objective = objectiveFor(g, teamId)
    planFriendlies(g, Math.random)
    news(g, `Benvenuto, ${g.manager}. La società ti affida il ${g.teams[teamId].name}: l'obiettivo è ${g.objective.label.toLowerCase()}.`, 'club')
    onCreate(g)
  }

  const remove = async (id: string) => {
    await deleteCareer(id)
    setCareers(listCareers())
    setSure(null)
  }

  const importFile = async (f: File) => {
    const g = await readFile(f)
    if (!g) { setError('Questo file non è un salvataggio di Novantesimo.'); return }
    onCreate(g)
  }

  return (
    <div className="menu">
      <header className="menu-top">
        <button className="brand" onClick={() => { setStep('home'); setPicked(null) }} aria-label="Novantesimo, menu principale">
          <img className="brand-mark" src={logo} alt="" width={40} height={40} />
          <span className="brand-name">Novantesimo</span>
        </button>
        {step !== 'home' && (
          <ol className="steps" aria-label="Nuova carriera">
            {(['name', 'league', 'club'] as Step[]).map((s, i) => (
              <li key={s} className={step === s ? 'on' : (['name', 'league', 'club'].indexOf(step) > i ? 'done' : '')}>
                <span className="step-n">{i + 1}</span>{s === 'name' ? 'Allenatore' : s === 'league' ? 'Campionato' : 'Squadra'}
              </li>
            ))}
          </ol>
        )}
      </header>

      {step === 'home' && (
        <main className="menu-home">
          <section className="hero">
            <h1>Prendi una panchina vera.</h1>
            <p>Oltre 800 club di 53 Paesi e più di 20.000 giocatori, con campionati, coppe nazionali, Champions, Europa e Conference League. Scegli la squadra, costruisci la rosa, prepara la partita e vivila minuto per minuto.</p>
            <div className="hero-cta">
              <button className="btn-primary big" onClick={begin}><Icon name="plus" /> Nuova carriera</button>
              <button className="btn-quiet" onClick={() => file.current?.click()}><Icon name="upload" /> Carica da file</button>
              <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => e.target.files?.[0] && importFile(e.target.files[0])} />
            </div>
            {error && <p className="warn">{error}</p>}
          </section>

          <section className="careers" aria-labelledby="careers-h">
            <h2 id="careers-h">Le tue carriere</h2>
            {careers.length === 0 ? (
              <p className="empty">Ancora nessuna carriera. Creane una: si salva da sola dopo ogni azione.</p>
            ) : (
              <ul>
                {careers.map(c => (
                  <li key={c.id} className="career">
                    <button className="career-open" onClick={() => onOpen(c.id)}>
                      <Crest team={{ ea: c.ea, colors: ['#555', '#999'] } as Team} size={44} />
                      <span className="career-main">
                        <b>{c.team}</b>
                        <span>{c.manager}, {divName({ league: c.league.slice(0, 3) as LeagueId, tier: Number(c.league[3]) as 1 | 2 })}</span>
                      </span>
                      <span className="career-when">
                        <b>{seasonLabel(c.season)}</b>
                        <span>{c.pre ? 'precampionato' : c.round === 0 ? 'prima giornata' : slotLabel(c.round, c.season)}</span>
                      </span>
                      <span className="career-go"><Icon name="arrow" /></span>
                    </button>
                    {sure === c.id ? (
                      <span className="career-del">
                        <button className="btn-danger small" onClick={() => remove(c.id)}>Elimina</button>
                        <button className="btn-quiet small" onClick={() => setSure(null)}>Annulla</button>
                      </span>
                    ) : (
                      <button className="icon-btn" aria-label={`Elimina la carriera con ${c.team}`} onClick={() => setSure(c.id)}><Icon name="trash" size={18} /></button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!persistent && <p className="warn">Questo browser non permette di salvare: la carriera resta finché tieni aperta la pagina. Scarica il file per conservarla.</p>}
          </section>
          <footer className="menu-foot">Dati: {DATA_SOURCE}. Stemmi e nomi appartengono ai rispettivi club; Novantesimo è un progetto amatoriale senza scopo di lucro.</footer>
        </main>
      )}

      {step === 'name' && (
        <main className="wizard narrow">
          <h1>Come ti chiami, mister?</h1>
          <p className="lede">Il nome compare sui giornali e nei messaggi della società.</p>
          <form onSubmit={e => { e.preventDefault(); setStep('league') }}>
            <input className="big-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Nome e cognome" maxLength={28} aria-label="Nome dell'allenatore" />
            <div className="wizard-nav">
              <button type="button" className="btn-quiet" onClick={() => setStep('home')}><Icon name="back" /> Indietro</button>
              <button type="submit" className="btn-primary">Scegli il campionato <Icon name="arrow" /></button>
            </div>
          </form>
        </main>
      )}

      {step === 'league' && world && (
        <main className="wizard">
          <h1>Dove vuoi allenare?</h1>
          <p className="lede">Puoi partire dalla prima divisione o ricostruire una squadra in serie cadetta.</p>
          <div className="leagues">
            {MAJORS.map(l => {
              const top = world.teams.filter(t => t.league === l.id && t.tier === 1).sort((a, b) => b.rep - a.rep).slice(0, 4)
              return (
                <button key={l.id} className={`league-card lc-${l.id}`} onClick={() => { setLeague(l.id); setTier(1); setStep('club') }}>
                  <span className="lc-country">{l.country}</span>
                  <span className="lc-name">{l.name}</span>
                  <span className="lc-crests">{top.map(t => <Crest key={t.id} team={t} size={34} />)}</span>
                  <span className="lc-meta">{world.teams.filter(t => t.league === l.id && t.tier === 1).length} squadre, poi {l.lower}</span>
                </button>
              )
            })}
          </div>
          <h2 className="mt others-h">Il resto d'Europa</h2>
          <p className="hint">Solo la prima divisione, in ordine di ranking UEFA. Da qui si arriva in Europa passando dalle qualificazioni.</p>
          <ul className="others">
            {LEAGUES.filter(l => !isMajor(l.id)).map(l => {
              const clubs = world.teams.filter(t => t.league === l.id && t.tier === 1)
              const best = clubs.length ? clubs.reduce((a, b) => a.rep >= b.rep ? a : b) : null
              return best && (
                <li key={l.id}><button onClick={() => { setLeague(l.id); setTier(1); setStep('club') }}>
                  <Crest team={best} size={28} /><span><b>{l.country}</b><small>{l.name}, {clubs.length} squadre</small></span>
                </button></li>
              )
            })}
          </ul>
          <div className="wizard-nav"><button className="btn-quiet" onClick={() => setStep('name')}><Icon name="back" /> Indietro</button></div>
        </main>
      )}

      {step === 'club' && world && (
        <ClubPick world={world} league={league} tier={tier} setTier={t => { setTier(t); setPicked(null) }}
          picked={picked} setPicked={setPicked} onBack={() => { setPicked(null); setStep('league') }} onSign={sign} />
      )}
    </div>
  )
}

function ClubPick({ world, league, tier, setTier, picked, setPicked, onBack, onSign }: {
  world: Game; league: LeagueId; tier: 1 | 2; setTier: (t: 1 | 2) => void
  picked: number | null; setPicked: (id: number | null) => void; onBack: () => void; onSign: (id: number) => void
}) {
  const l = leagueOf(league)
  const clubs = useMemo(() => world.teams
    .filter(t => t.league === league && t.tier === tier)
    .map(t => ({ t, r: strength(world, t.id), obj: objectiveFor(world, t.id) }))
    .sort((a, b) => b.r - a.r || b.t.rep - a.t.rep), [world, league, tier])
  const sel = picked !== null ? clubs.find(c => c.t.id === picked) : undefined
  const stars = sel ? squadOf(world, sel.t.id).sort((a, b) => b.skill - a.skill).slice(0, 5) : []

  return (
    <main className="wizard wide">
      <div className="wizard-head">
        <div>
          <h1>Scegli la squadra</h1>
          <p className="lede">Ordinate dalla più forte. La società ti darà un obiettivo in base alla rosa.</p>
        </div>
        {l.lower !== null && <div className="seg" role="radiogroup" aria-label="Divisione">
          <button role="radio" aria-checked={tier === 1} className={tier === 1 ? 'on' : ''} onClick={() => setTier(1)}>{l.name}</button>
          <button role="radio" aria-checked={tier === 2} className={tier === 2 ? 'on' : ''} onClick={() => setTier(2)}>{l.lower}</button>
        </div>}
      </div>
      <div className={`pick-layout ${sel ? 'has-sel' : ''}`}>
        <ul className="club-grid">
          {clubs.map(({ t, r, obj }) => (
            <li key={t.id}>
              <button className={`club-card ${picked === t.id ? 'on' : ''}`} aria-pressed={picked === t.id} onClick={() => setPicked(t.id)}
                style={{ '--c1': t.colors[0], '--c2': t.colors[1] } as React.CSSProperties}>
                <Crest team={t} size={56} />
                <span className="cc-name">{t.name}</span>
                <span className="cc-row"><Ovr value={r} /><span>{money(t.budget)}</span></span>
                <span className="cc-obj">{obj.label}</span>
              </button>
            </li>
          ))}
        </ul>
        {sel && (
          <aside className="club-detail" aria-label={`Scheda ${sel.t.name}`}>
            <button className="icon-btn close" aria-label="Chiudi la scheda" onClick={() => setPicked(null)}><Icon name="close" /></button>
            <div className="cd-head" style={{ '--c1': sel.t.colors[0] } as React.CSSProperties}>
              <Crest team={sel.t} size={96} />
              <h2>{sel.t.name}</h2>
              <p>{tier === 1 ? l.name : l.lower}, {l.country}</p>
            </div>
            <dl className="facts">
              <div><dt>Forza</dt><dd><Ovr value={sel.r} /></dd></div>
              <div><dt>Budget</dt><dd>{money(sel.t.budget)}</dd></div>
              <div><dt>Pubblico</dt><dd>{sel.t.fans.toLocaleString('it-IT')}</dd></div>
            </dl>
            <p className="cd-obj"><span>Obiettivo della società</span><b>{sel.obj.label}</b></p>
            <h3>I migliori</h3>
            <ul className="cd-stars">
              {stars.map(p => <li key={p.id}><PosTag pos={p.pos} role={p.role} /><Face p={p} size={30} /><span>{p.name}</span><small>{p.age} anni</small><Ovr value={p.skill} /></li>)}
            </ul>
            <button className="btn-primary big full" onClick={() => onSign(sel.t.id)}>Firma con il {sel.t.name}</button>
          </aside>
        )}
      </div>
      <div className="wizard-nav"><button className="btn-quiet" onClick={onBack}><Icon name="back" /> Cambia campionato</button></div>
    </main>
  )
}
