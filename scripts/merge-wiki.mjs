// Completes the EA FC 27 squads with the current squad lists on English Wikipedia.
// Usage: node scripts/merge-wiki.mjs  (reads data/fc27-rose.json and data/wiki-rose.json, writes data/rose-complete.json)
// Players found on both keep their EA rating; those only on Wikipedia get an estimated rating from their club and age.
import { readFileSync, writeFileSync } from 'node:fs'

const ea = JSON.parse(readFileSync(new URL('../data/fc27-rose.json', import.meta.url)))
const wiki = JSON.parse(readFileSync(new URL('../data/wiki-rose.json', import.meta.url)))

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/ı/g, 'i')
  .toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
const POS = { GK: 'GK', DF: 'CB', MF: 'CM', FW: 'ST' }

// EA rows: [teamId, name, ovr, pos, year, eaId]
const byTeam = new Map()
const allEa = new Map()
for (const r of ea.rows) {
  if (!byTeam.has(r[0])) byTeam.set(r[0], [])
  byTeam.get(r[0]).push(r)
  allEa.set(norm(r[1]), r[0])
}

function matches(eaName, wName) {
  const a = norm(eaName), b = norm(wName)
  if (a === b) return true
  const at = a.split(' '), bt = b.split(' ')
  if (at.length === 1) return bt.includes(at[0])
  // same surname, compatible first name or initial
  if (at[at.length - 1] === bt[bt.length - 1] && (at[0][0] === bt[0][0])) return true
  // EA sometimes drops a middle name or a second surname
  return at.every(t => bt.includes(t)) || bt.every(t => at.includes(t))
}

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
    if (list.some(r => matches(r[1], name))) { matched++; continue }
    const other = allEa.get(norm(name))
    if (other !== undefined && other !== teamId) continue // EA has him at another club
    const year = born ? Number(born.slice(0, 4)) : 2005
    const age = 2026 - year
    const ovr = Math.max(45, Math.min(80, Math.round(low - 2 - (age <= 19 ? 5 : age <= 21 ? 2 : 0) - (age >= 34 ? 2 : 0))))
    extra.push([teamId, name, ovr, POS[pos] ?? 'CM', String(year), 0])
  }
  // keep squads believable: at most 36 players, dropping the weakest extras first
  extra.sort((x, y) => y[2] - x[2])
  extra = extra.slice(0, Math.max(0, 36 - list.length))
  added += extra.length
  rows.push(...extra)
}

writeFileSync(new URL('../data/rose-complete.json', import.meta.url), JSON.stringify({ rows, teams: ea.teams }))
console.log(`EA ${ea.rows.length}, ritrovati su Wikipedia ${matched}, aggiunti ${added}, totale ${rows.length}`)
