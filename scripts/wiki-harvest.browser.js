// Reads the current squads of the clubs from English Wikipedia, and the players' birth dates from Wikidata.
// Run it in a browser console on any https://en.wikipedia.org page (the API is same-origin there; Wikidata allows CORS).
// Progress survives a page reload: squads go to localStorage 'ffwp', birth dates to 'ffbd'. When both are done,
// call ffExport() to download wiki-rose.json, put it in data/, then run scripts/merge-wiki.mjs and scripts/import-fc27.mjs.
//
// CLUBS: [EA team id, search query]. A query starting with '=' is an exact article title (use it when the search
// picks the wrong page, e.g. a women's team or a season article).
const CLUBS = window.FF_CLUBS ?? [] // fill with e.g. [[131682, 'Inter Milan'], [66, '=Olympique Lyonnais'], ...]

const api = p => fetch('/w/api.php?format=json&formatversion=2&' + new URLSearchParams(p)).then(r => r.json())

/** Players in the first-team section: [pos GK|DF|MF|FW, article title, display name, nationality]. */
function squadOf(wikitext) {
  let on = false, depth = 0
  const out = []
  for (const ln of wikitext.split('\n')) {
    const h = ln.match(/^(={2,4})\s*(.*?)\s*\1\s*$/)
    if (h) {
      const t = h[2].toLowerCase()
      if (!on && /(first[- ]team|current squad|^squad$|first team squad|senior squad)/.test(t)) { on = true; depth = h[1].length; continue }
      if (on && (/loan|reserve|youth|academy|under-|b team|retired|former|notable|staff|management|records|women/.test(t) || h[1].length < depth)) break
      continue
    }
    if (!on) continue
    for (const m of ln.matchAll(/\{\{\s*(?:fs player|football squad player)\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}/gi)) {
      const f = {}
      for (const part of m[1].split('|')) { const i = part.indexOf('='); if (i > 0) f[part.slice(0, i).trim()] = part.slice(i + 1).trim() }
      const nm = (f.name || '').match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/)
      out.push([f.pos, nm ? nm[1] : null, nm ? (nm[2] || nm[1].replace(/\s*\(.*\)$/, '')) : (f.name || '').replace(/\[|\]/g, ''), f.nat])
    }
  }
  return out
}

async function harvestSquads() {
  const store = JSON.parse(localStorage.getItem('ffwp') || '{}')
  for (const [ea, q] of CLUBS) {
    if (store[ea]) continue
    const titles = q.startsWith('=') ? [q.slice(1)] : (await api({ action: 'query', list: 'search', srsearch: q + ' football club', srlimit: 6 })).query.search.map(r => r.title)
      .filter(t => !/season|women|femen|féminin|lyonnes|youth|under-|statistics|list of|history|records|stadium|ultras|derby/i.test(t))
      .filter(t => !(/ B$|B team|II$|Fortuna/.test(t) && !/ B$|Fortuna/.test(q)))
    for (const t of titles) {
      const p = await api({ action: 'parse', page: t, prop: 'wikitext', redirects: 1 })
      const s = squadOf(p.parse?.wikitext || '')
      if (s.length >= 12) { store[ea] = { t: p.parse.title, s }; break }
    }
    if (!store[ea]) console.warn('no squad for', ea, q)
    localStorage.setItem('ffwp', JSON.stringify(store))
  }
}

async function harvestBirthDates() {
  const store = JSON.parse(localStorage.getItem('ffwp'))
  const bd = JSON.parse(localStorage.getItem('ffbd') || '{"qid":{},"born":{},"step":"pp","i":0}')
  const save = () => localStorage.setItem('ffbd', JSON.stringify(bd))
  const links = [...new Set(Object.values(store).flatMap(c => c.s.map(p => p[1]).filter(Boolean)))]
  if (bd.step === 'pp') {
    for (let i = bd.i; i < links.length; i += 50) {
      const r = await api({ action: 'query', prop: 'pageprops', ppprop: 'wikibase_item', redirects: 1, titles: links.slice(i, i + 50).join('|') })
      const norm = {}, red = {}
      for (const n of r.query.normalized || []) norm[n.to] = n.from
      for (const n of r.query.redirects || []) red[n.to] = n.from
      for (const pg of r.query.pages) {
        if (!pg.pageprops) continue
        const chain = [pg.title]
        if (red[pg.title]) chain.push(red[pg.title])
        if (norm[chain[chain.length - 1]]) chain.push(norm[chain[chain.length - 1]])
        for (const c of chain) bd.qid[c] = pg.pageprops.wikibase_item
      }
      bd.i = i + 50; save()
    }
    bd.step = 'wd'; bd.i = 0
  }
  const qs = [...new Set(Object.values(bd.qid))]
  for (let i = bd.i; i < qs.length; i += 50) {
    const r = await fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&props=claims&format=json&origin=*&ids=' + qs.slice(i, i + 50).join('|')).then(r => r.json())
    for (const [id, e] of Object.entries(r.entities || {})) { const t = e.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time; if (t) bd.born[id] = t.slice(1, 11) }
    bd.i = i + 50; save()
  }
  bd.step = 'done'; save()
}

/** Download {eaTeamId: {t: article, s: [[pos, article, name, nat, birthDate|null]]}}. */
window.ffExport = () => {
  const store = JSON.parse(localStorage.getItem('ffwp'))
  const bd = JSON.parse(localStorage.getItem('ffbd'))
  const out = {}
  for (const [ea, c] of Object.entries(store)) out[ea] = { t: c.t, s: c.s.map(p => [...p, p[1] && bd.qid[p[1]] ? bd.born[bd.qid[p[1]]] ?? null : null]) }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }))
  a.download = 'wiki-rose.json'
  a.click()
}

await harvestSquads()
await harvestBirthDates()
console.log('done: call ffExport()')
