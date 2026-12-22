"""Collect the clubs and squads of the top flights outside the big five into data/europa.json.

Usage: python3 scripts/harvest-europe.py <buildId>
<buildId> is in the source of any ratings page on ea.com ("buildId":"..."). data/europa-club.json lists the clubs of each
league by the title of their page on English Wikipedia: update it when the season changes.
Ratings come from EA SPORTS FC, squads, kit colours and last season's position from Wikipedia, birth dates and positions
from Wikidata. Requests are batched and wait as long as the sites ask. Then run scripts/build-europe.py.
"""
import gzip
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'data'
UA = 'football-squad-import/1.0'
# EA's names of the leagues
EA_LEAGUES = {'1A Pro League':'BEL','3F Superliga':'DEN','Allsvenskan':'SWE','Brack Super League':'SUI','Česká Liga':'CZE','Ekstraklasa':'POL','Eliteserien':'NOR','Eredivisie':'NED','Finnliiga':'FIN','Hellas Liga':'GRE','Liga Azerbaijan':'AZE','Liga Bulgaria':'BUL','Liga Cyprus':'CYP','Liga Hrvatska':'CRO','Liga Portugal':'POR','Magyar Liga':'HUN','Ö. Bundesliga':'AUT','Scottish Prem':'SCO','SSE Airtricity PD':'IRL','SUPERLIGA':'ROU','Trendyol Süper Lig':'TUR','Ukrayina Liha':'UKR'}
# Wikidata positions precise enough to be useful
ROLE = {'Q90173132':'FB','Q268258':'CB','Q11681748':'W','Q18691898':'CDM','Q9731197':'ST','Q90326494':'CAM','Q6008848':'CM','Q1369558':'W','Q114358150':'RW','Q114358158':'LW','Q6037916':'W','Q114358123':'RM','Q124355618':'RB','Q2827965':'W','Q65658786':'LB','Q65658788':'RB','Q1201458':'CAM','Q124650007':'LB','Q1642283':'CAM','Q114358125':'LM','Q16501245':'WM','Q66115689':'LW'}


def get(url: str, data: dict | None = None, agent: str = UA) -> dict:
    body = urllib.parse.urlencode(data).encode() if data else None
    for attempt in range(8):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, data=body, headers={'User-Agent': agent, 'Accept-Encoding': 'gzip'}), timeout=70)
            raw = r.read()
            return json.loads(gzip.decompress(raw) if r.headers.get('Content-Encoding') == 'gzip' else raw)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
            time.sleep(int(e.headers.get('Retry-After') or 0) or 6 * (attempt + 1))
        except OSError:
            time.sleep(6 * (attempt + 1))
    raise SystemExit(f'no answer from {url}')


# ---------- EA ----------
def ea_page(build: str, query: str) -> dict:
    return get(f'https://www.ea.com/_next/data/{build}/en/games/ea-sports-fc/ratings.json?{query}&franchiseSlug=ea-sports-fc', agent='Mozilla/5.0')['pageProps']


def find_groups(node) -> list:
    """The list of leagues with their teams, wherever the page keeps it."""
    if isinstance(node, list):
        if node and isinstance(node[0], dict) and 'teams' in node[0]:
            return node
        return next((g for x in node if (g := find_groups(x))), [])
    if isinstance(node, dict):
        return next((g for x in node.values() if (g := find_groups(x))), [])
    return []


def ea_team(build: str, lg: str, t: dict) -> dict | None:
    items, page = [], 1
    while True:
        r = ea_page(build, f"team={t['id']}&page={page}")['ratingDetails']
        items += r['items']
        if not r['items'] or len(items) >= r.get('totalItems', 0):
            break
        page += 1
    rows = [[i['id'], (i.get('commonName') or f"{i['firstName']} {i['lastName']}").strip(), i['overallRating'], i['position']['shortLabel'],
             int(re.search(r'(\d{4}) ', i['birthdate'])[1])] for i in items if (i.get('gender') or {}).get('id') == 0]
    return {'lg': lg, 'id': t['id'], 'label': t['label'], 'img': t['imageUrl'], 'players': rows} if len(rows) > 10 else None


# ---------- Wikipedia ----------
def pages(titles: list[str]) -> dict[str, str]:
    """Wikitext of each page, following redirects."""
    out: dict[str, str] = {}
    for i in range(0, len(titles), 20):
        chunk, moved, got, cont = titles[i:i + 20], {}, {}, {}
        while True:
            d = get('https://en.wikipedia.org/w/api.php', {'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1,
                                                          'format': 'json', 'formatversion': 2, 'maxlag': 5, 'titles': '|'.join(chunk), **cont})
            q = d['query']
            moved.update({x['from']: x['to'] for x in q.get('normalized', []) + q.get('redirects', [])})
            got.update({x['title']: x['revisions'][0]['slots']['main']['content'] for x in q.get('pages', []) if x.get('revisions')})
            time.sleep(1.5)
            if 'continue' not in d:
                break
            cont = d['continue']
        for t in chunk:
            u = t
            for _ in range(4):
                u = moved.get(u, u)
            if u in got:
                out[t] = got[u]
    return out


PLAYER = re.compile(r'\{\{\s*(?:fs player|football squad player|fb si player|fs2 player|extended football squad player|efs player)\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}', re.I)
OTHERS = re.compile(r'women|reserve|youth|academy|under-|\bb team|retired|former|notable|on loan|out on|loaned|other players|coach')


def players_in(line: str) -> list[list]:
    """[position, page title or None, name] of every player template in a line."""
    out = []
    for m in PLAYER.finditer(line):
        f = {}
        for part in re.split(r'\|(?![^\[]*\]\])(?![^{]*\}\})', m[1]):
            key, eq, val = part.partition('=')
            if eq:
                f[key.strip().lower()] = val.strip()
        raw = f.get('name', '')
        link = re.search(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', raw)
        title = link[1].strip() if link else None
        name = (link[2] or link[1]) if link else raw
        if s := re.search(r'\{\{\s*sortname\s*\|([^|}]+)\|([^|}]+)', raw, re.I):
            name = f'{s[1].strip()} {s[2].strip()}'
            title = title or name
        name = re.sub(r"\{\{.*?\}\}|<ref.*?(/>|</ref>)|<[^>]*>|'''?|\[|\]", '', name)
        name = re.sub(r'\s*\(.*?\)', '', name).replace('&nbsp;', ' ').strip()
        pos = f.get('pos', '').upper()[:2]
        if name and pos in ('GK', 'DF', 'MF', 'FW'):
            out.append([pos, title, name])
    return out


def squad(text: str) -> list[list]:
    """The first team: players under a squad heading, or else the first run of player templates in the page."""
    listed, on = [], False
    for line in text.split('\n'):
        if h := re.match(r'^(={2,5})\s*(.*?)\s*\1\s*$', line):
            head = h[2].lower()
            on = not OTHERS.search(head) and bool(re.search(r'first[- ]team|squad|players', head))
        elif on:
            listed += players_in(line)
    if len(listed) < 14:
        run = []
        for line in text.split('\n'):
            if line.startswith('==') and len(run) >= 14:
                break
            run += players_in(line)
        listed = max(listed, run, key=len)
    return list({p[2]: p for p in reversed(listed)}.values())[::-1][:40]


def club(lg: str, title: str, name: str, text: str, born: dict[str, tuple[str, str]]) -> dict:
    m = re.search(r'\|\s*position\s*=(.*)', text)
    pos = re.sub(r'<ref.*', '', m[1]) if m else ''
    place = re.search(r'\b(\d+)(?:st|nd|rd|th)?\b(?=[^\d]*$|\s*(?:out )?of)', pos)
    of = re.search(r'of (\d+)', pos)
    img = re.search(r'\|\s*(?:image|logo)\s*=\s*(.*)', text)
    img = re.search(r'([^\[\]|:{}<>=]+\.(?:svg|png|jpe?g|gif|webp))', img[1], re.I) if img else None
    colors = [f'#{x[1].lower()}' if (x := re.search(k + r'\s*=\s*#?([0-9a-fA-F]{6})\b', text)) else None for k in ('body1', 'shorts1', 'leftarm1', 'body2')]
    players = []
    for p, article, who in squad(text):
        date, positions = born.get(article or '', ('', ''))
        role = next((ROLE[q] for q in positions.split(',') if q in ROLE), '')
        players.append([p, who, int(date[:4]) if date[:4].isdigit() else 0, int(bool(article)), role])
    return {'t': title, 'lg': lg, 'name': name, 'place': [int(place[1]) if place and int(place[1]) < 30 else 0, int(of[1]) if of else 0, int('promot' in pos.lower())],
            'crest': img[1].strip().replace('_', ' ') if img else '', 'colors': colors, 'players': players}


# ---------- Wikidata ----------
def births(titles: list[str]) -> dict[str, tuple[str, str]]:
    """Birth date and position ids of the people behind these Wikipedia pages."""
    out = {}
    titles = [t for t in titles if '"' not in t and '\\' not in t]
    for i in range(0, len(titles), 250):
        names = ' '.join(f'"{t}"@en' for t in titles[i:i + 250])
        q = ('SELECT ?n (MIN(?d) AS ?b) (GROUP_CONCAT(DISTINCT STRAFTER(STR(?p),"entity/");separator=",") AS ?r) WHERE { VALUES ?n {' + names + '} '
             '?a schema:name ?n; schema:isPartOf <https://en.wikipedia.org/>; schema:about ?i. OPTIONAL{?i wdt:P569 ?d} OPTIONAL{?i wdt:P413 ?p} } GROUP BY ?n')
        for x in get('https://query.wikidata.org/sparql', {'query': q, 'format': 'json'})['results']['bindings']:
            out[x['n']['value']] = (x.get('b', {}).get('value', '')[:10], x.get('r', {}).get('value', ''))
    return out


def main(build: str) -> None:
    clubs = json.loads((DATA / 'europa-club.json').read_text('utf8'))
    groups = find_groups(ea_page(build, 'page=1'))
    teams = [(EA_LEAGUES[g['label']], t) for g in groups if g['label'] in EA_LEAGUES for t in g['teams']]
    with ThreadPoolExecutor(4) as pool:
        ea = [x for x in pool.map(lambda a: ea_team(build, *a), teams) if x]
    text = pages([t for c in clubs.values() for t in c])
    linked = sorted({p[1] for w in text.values() for p in squad(w) if p[1]})
    born = births(linked)
    wiki = [club(lg, t, n, text[t], born) for lg, c in clubs.items() for t, n in c.items() if t in text]
    (DATA / 'europa.json').write_text(json.dumps({'ea': ea, 'wiki': wiki}, ensure_ascii=False, separators=(',', ':')), 'utf8')
    print(len(ea), 'club EA,', len(wiki), 'club da Wikipedia')


if __name__ == '__main__':
    main(sys.argv[1])
