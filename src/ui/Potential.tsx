import type { Player } from '../game/types'
import { potText, scouted } from '../game/growth'

function verdict(p: Player, high: number): string {
  const room = high - p.skill
  if (p.age >= 31) return 'Ha dato il meglio: da qui in avanti può solo calare.'
  if (room <= 0) return 'È al massimo del suo livello.'
  if (high >= 90) return 'Può diventare uno dei più forti al mondo.'
  if (high >= 85) return 'Ha i numeri per diventare un campione.'
  if (room >= 10) return 'Ha grandi margini di crescita.'
  if (room >= 4) return 'Può ancora crescere.'
  return 'È vicino al suo massimo.'
}

/** What he is and what he can become, on one bar. */
export function Potential({ p, mine }: { p: Player; mine: boolean }) {
  const range = scouted(p, mine)
  const [low, high] = range
  // from 40 up, or the differences that matter would be a few pixels
  const at = (v: number) => `${Math.max(2, (v - 40) / 59 * 100)}%`
  return (
    <section className="pp-sec pot">
      <h3>Potenziale</h3>
      <div className="pot-row">
        <div className="pot-bar" role="img" aria-label={`Oggi ${p.skill}, potenziale ${low === high ? low : `tra ${low} e ${high}`}`}>
          <span className="pot-max" style={{ width: at(high) }} />
          <span className="pot-now" style={{ width: at(p.skill) }} />
        </div>
        <span className="pot-n"><small>oggi</small> {p.skill}{high > p.skill && <> <small>può arrivare a</small> <b>{potText(range)}</b></>}</span>
      </div>
      <p className="hint">{verdict(p, high)}{low !== high && ' È una stima degli osservatori: il numero esatto lo sai solo dei tuoi.'}{mine && p.age <= 24 && high > p.skill && ' Giocando cresce più in fretta; con una grande stagione il potenziale può salire, in panchina può scendere.'}</p>
    </section>
  )
}
