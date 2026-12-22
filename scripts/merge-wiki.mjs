// Completes the EA FC 27 squads with the current squad lists on English Wikipedia.
// Usage: node scripts/merge-wiki.mjs  (reads data/fc27-rose.json and data/wiki-rose.json, writes data/rose-complete.json)
// Players found on both keep their EA rating; those only on Wikipedia get an estimated rating from their club and age.
import { readFileSync, writeFileSync } from 'node:fs'

const ea = JSON.parse(readFileSync(new URL('../data/fc27-rose.json', import.meta.url)))
const wiki = JSON.parse(readFileSync(new URL('../data/wiki-rose.json', import.meta.url)))

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/ı/g, 'i')
  .toLowerCase().replace(/['’‘`]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
const POS = { GK: 'GK', DF: 'CB', MF: 'CM', FW: 'ST' }

// EA rows: [teamId, name, ovr, pos, year, eaId]
const byTeam = new Map()
const allEa = new Map()
for (const r of ea.rows) {
  if (!byTeam.has(r[0])) byTeam.set(r[0], [])
  byTeam.get(r[0]).push(r)
  allEa.set(norm(r[1]), r[0])
}

const ALIAS = { 'vini jr': 'vinicius junior', 'vini jr ': 'vinicius junior' }
const clean = s => { const n = norm(s.replace(/\s*\(.*\)\s*$/, '')); return ALIAS[n] ?? n }
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
const sameWord = (a, b) => a === b || (a.length >= 6 && b.length >= 6 && lev(a, b) <= 2)

/** Whether an EA name and a Wikipedia name are the same player (accents, nicknames, transliterations, dropped names). */
function matches(eaName, wName, surnameUnique = false) {
  const a = clean(eaName), b = clean(wName)
  if (a === b) return true
  const at = a.split(' '), bt = b.split(' ')
  if (at.length === 1 || bt.length === 1) return at.some(x => bt.some(y => x.length >= 4 && y.length >= 4 && (sameWord(x, y) || x.startsWith(y) || y.startsWith(x))))
  if (at.every(t => bt.includes(t)) || bt.every(t => at.includes(t))) return true
  const al = at[at.length - 1], bl = bt[bt.length - 1]
  // surname anywhere in the other name (Spanish double surnames, EA dropping one)
  const sur = sameWord(al, bl) || bt.includes(al) || at.includes(bl)
  if (!sur) return false
  const af = at[0], bf = bt[0]
    if (af === bf || (af.length >= 3 && bf.startsWith(af)) || (bf.length >= 3 && af.startsWith(bf))) return true
  return surnameUnique
}
const lastOf = n => clean(n).split(' ').at(-1)
const eaBySurname = new Map()
for (const r of ea.rows) { const k = lastOf(r[1]); if (!eaBySurname.has(k)) eaBySurname.set(k, []); eaBySurname.get(k).push(r) }

const rows = []
let added = 0, matched = 0
for (const [teamId, list] of byTeam) {
  const w = wiki[teamId]
  for (const r of list) rows.push([r[0], r[1], r[2], r[3], r[4], r[5]])
  if (!w) continue
  const ovrs = list.map(r => r[2]).sort((x, y) => x - y)
  const low = ovrs[Math.floor(ovrs.length * 0.2)] ?? 60
  let extra = []
  for (const [pos, , name, , born] of w.s) {
    if (!name) continue
    const shared = list.filter(r => lastOf(r[1]) === lastOf(name)).length === 1
    if (list.some(r => matches(r[1], name, shared && lastOf(r[1]) === lastOf(name)))) { matched++; continue }
    if (allEa.has(clean(name)) || (eaBySurname.get(lastOf(name)) ?? []).some(r => matches(r[1], name))) continue // EA has him at another club
    // no date, or a date that can't be a player's (the link pointed to a namesake): assume a young squad player
    const y = born ? Number(born.slice(0, 4)) : 0
    const year = y >= 1985 && y <= 2012 ? y : 2005
    const age = 2026 - year
    const ovr = Math.max(45, Math.min(80, Math.round(low - 2 - (age <= 19 ? 8 : age <= 21 ? 4 : 0) - (age >= 34 ? 2 : 0))))
    extra.push([teamId, name.replace(/\s*\(.*\)\s*$/, ''), ovr, POS[pos] ?? 'CM', String(year), 0])
  }
  // Wikipedia can list a player twice under two spellings (Franck/Franky Tchaouna): same surname, year and first letters
  extra = extra.filter((x, i) => !extra.slice(0, i).some(y => y[4] === x[4] && lastOf(y[1]) === lastOf(x[1]) && clean(y[1]).slice(0, 4) === clean(x[1]).slice(0, 4)))
  // keep squads believable: at most 36 players, dropping the weakest extras first
  extra.sort((x, y) => y[2] - x[2])
  extra = extra.slice(0, Math.max(0, 36 - list.length))
  added += extra.length
  rows.push(...extra)
}

writeFileSync(new URL('../data/rose-complete.json', import.meta.url), JSON.stringify({ rows, teams: ea.teams }))
console.log(`EA ${ea.rows.length}, ritrovati su Wikipedia ${matched}, aggiunti ${added}, totale ${rows.length}`)
