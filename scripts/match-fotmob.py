"""Find, for the players without an EA portrait, their FotMob id (whose portrait fetch-faces.py then downloads).
Players without an EA id get minus the FotMob id as their id: run import-fc27.mjs, then fetch-faces.py, afterwards.

Usage: python3 scripts/match-fotmob.py
Reads the squad pages of fotmob.com and the clubs in src/data, adds to data/fotmob-ids.json: {"name|birth year|club EA id": FotMob id}.
A match needs the same birth year and a name that fits, first inside the club, then anywhere (players who moved).
Also writes data/fotmob-club.json, the FotMob id of each club, for the crests EA doesn't have.
When in doubt the player keeps the silhouette, which is better than somebody else's face.
"""
import gzip
import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP = ROOT / 'data' / 'fotmob-ids.json'
CLUBS = ROOT / 'data' / 'fotmob-club.json'
# the big five with their second tiers, then the other top flights FotMob has a table of
LEAGUES = (55, 86, 47, 48, 87, 140, 54, 146, 53, 110,
           61, 40, 57, 71, 135, 122, 196, 46, 59, 136, 69, 38, 212, 64, 252, 67, 189, 441, 262, 127, 173, 270, 176, 182, 215, 126,
           118, 226, 267, 51, 225, 260, 231, 250, 249, 263, 228, 439, 248, 129, 229, 232, 116)
# clubs whose squad or spelling is too different to be recognised; 0 means FotMob doesn't have it
KNOWN = {
    'Dinamo Kiev': 8688, 'Karpaty Lviv': 8691, 'Zorya Luhansk': 7770, 'Obolon Kiev': 583129, 'Livyi Bereh': 1507991, 'Epitsentr': 1395678, 'Kryvbas Kryvyi Rih': 558259,
    'Neftçi': 4617, 'Sumgayit': 213987, 'Imishli': 1786024, 'Araz-Nax': 485832, 'Olimpia Lubiana': 7872, 'BKMA Yerevan': 1078402, 'Ararat Yerevan': 2212,
    'Gandzasar Kapan': 1388663, 'Daugavpils': 197864, 'Ordabasy': 2127, 'Okzhetpes': 2128, 'Elimai': 200281, 'Tobol': 7983, 'Jenis': 1614087, 'Kyzylzhar': 2120,
    'Kaspiy': 200279, 'Irtysh': 2539, 'Altai': 732295, 'Zhetysu': 2118, 'Kaisar': 2125, 'Teuta': 10037, 'Sheriff Tiraspol': 9729, 'Zimbru Chișinău': 8039,
    'Petrocub Hîncești': 561981, 'B36 Tórshavn': 8002, 'Vardar': 8041, 'Tikvesh': 206546, 'Shkëndija 77': 2009441, 'Bregalnica': 7867, 'Torpedo-BelAZ Zhodino': 10072,
    'Žalgiris': 4616, 'Banga': 169157, 'Džiugas': 624858, 'Šiauliai': 1099941, 'Samgurali Tsqaltubo': 316432, 'Meshakhte': 316427, 'Limavady United': 2205,
    'Mondorf-les-Bains': 205813, 'Käerjeng 97': 4526, 'Racing Union': 2110, 'F91 Dudelange': 4548, 'Hostert': 187906, 'Otrant-Olympic': 187983, 'Budućnost': 8627,
    'Dečić': 8100, 'Mladost Donja Gorica': 1264989, 'Barry Town United': 1603, 'Caernarfon Town': 2198, 'Haverfordwest County': 2194, 'Ħamrun Spartans': 4528,
    'La Fiorita': 163541, 'Virtus': 163539, "Atlètic Club d'Escaldes": 10044, 'FC Magpies': 1080103, "Rànger's": 0, 'Cosmos': 0,
}
SPECIAL = str.maketrans({'ø': 'o', 'ł': 'l', 'ß': 'ss', 'ı': 'i', 'ħ': 'h', 'ə': 'a', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'æ': 'ae', 'œ': 'oe'})


def get(url: str) -> str:
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 novantesimo-game', 'Accept-Encoding': 'gzip'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                raw = res.read()
                return (gzip.decompress(raw) if res.headers.get('Content-Encoding') == 'gzip' else raw).decode()
        except OSError:
            time.sleep(3)
    raise SystemExit(f'no answer from {url}')


def page(path: str) -> dict:
    return json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', get('https://www.fotmob.com' + path), re.S)[1])


def birth_year(pid: int) -> str:
    m = re.search(r'"birthDate":\s*"(\d{4})-', get(f'https://www.fotmob.com/players/{pid}'))
    return m[1] if m else ''


def suggest(name: str) -> list[tuple[int, str, str]]:
    """FotMob's search: (player id, name, team id)."""
    found = json.loads(get('https://apigw.fotmob.com/searchapi/suggest?lang=en&term=' + urllib.parse.quote(name)))
    options = [o for g in found.get('squadMemberSuggest') or [] for o in g['options'] if not o['payload'].get('isCoach')]
    return [(int(o['payload']['id']), o['text'].split('|')[0], str(o['payload'].get('teamId'))) for o in options]


def squad(team: tuple[str, str]) -> list[tuple[int, str, str]]:
    tid, slug = team
    data = page(f'/teams/{tid}/squad/{slug}')['props']['pageProps']['fallback'][f'team-{tid}']['squad']['squad'] or []
    return [(m['id'], m['name'], (m.get('dateOfBirth') or '')[:4]) for g in data if g['title'] != 'coach' for m in g['members'] or []]


def find_club(c: dict, mine: set) -> tuple[tuple[str, str], list] | None:
    """A club outside those leagues, by name: its FotMob id and squad, if it shares players with ours or has the very same name."""
    found = json.loads(get('https://apigw.fotmob.com/searchapi/suggest?lang=en&term=' + urllib.parse.quote(' '.join(words(c['name'])))))
    best, shared = None, 1
    for o in [o for g in found.get('teamSuggest') or [] for o in g['options']][:5]:
        team = (str(o['payload']['id']), '-'.join(words(o['text'].split('|')[0])))
        try:
            members = squad(team)
        except (KeyError, TypeError, SystemExit):
            members = []
        plain = [set(words(x)) - {'fc', 'fk', 'sc', 'sk', 'nk', 'cf', 'if', 'ff', 'kf', 'cs', 'ss', 'sp', 'as'} for x in (o['text'].split('|')[0], c['name'])]
        if best is None and plain[0] == plain[1]:
            best = (team, members)
        n = sum((tuple(sorted(words(m[1]))), m[2]) in mine for m in members)
        if n > shared:
            best, shared = (team, members), n
    return best


def words(name: str) -> list[str]:
    s = unicodedata.normalize('NFD', name.lower().translate(SPECIAL))
    return re.findall(r'[a-z]+', re.sub(r"[\u0300-\u036f'’]", '', s))


def fits(a: str, b: str) -> int:
    """2 the same name, 1 one name inside the other or same surname and initial, 0 different."""
    x, y = words(a), words(b)
    if sorted(x) == sorted(y) or ''.join(x) == ''.join(y):
        return 2
    if x and y and (set(x) <= set(y) or set(y) <= set(x)):
        return 1
    if len(x) > 1 and len(y) > 1 and x[-1] == y[-1] and x[0][0] == y[0][0]:
        return 1
    # nicknames and other spellings: Gorrotxa / Gorrotxategi, Al-Taamari / Al Tamari
    if len(x) == 1 and len(x[0]) > 3 and any(w.startswith(x[0]) for w in y):
        return 1
    if SequenceMatcher(None, ''.join(x), ''.join(y)).ratio() > 0.8:
        return 1
    return 0


def main() -> None:
    teams: dict[str, str] = {}
    for league in LEAGUES:
        teams.update(re.findall(r'"/teams/(\d+)/overview/([^"]+)"', json.dumps(page(f'/leagues/{league}/table'))))
    with ThreadPoolExecutor(4) as pool:
        squads = dict(zip(teams, pool.map(squad, teams.items())))

    clubs = [c for f in sorted((ROOT / 'src/data').glob('*.json')) if isinstance(d := json.loads(f.read_text('utf8')), dict) for c in d.get('clubs', [])]
    faces = set(json.loads((ROOT / 'src/data/faces.json').read_text()))
    ids: dict[str, int] = json.loads(MAP.read_text('utf8')) if MAP.exists() else {}
    everyone = defaultdict(list)
    for tid, members in squads.items():
        for m in members:
            everyone[tuple(sorted(words(m[1]))), m[2]].append(m)

    born_on = {m[0]: m[2] for members in squads.values() for m in members}
    club_ids: dict[str, int] = {}
    inside = moved = 0
    left = []
    for c in clubs:
        # the FotMob squad that shares the most players is this club
        mine = {(tuple(sorted(words(p[0]))), str(p[3])) for p in c['players']}
        common = {t: sum((tuple(sorted(words(m[1]))), m[2]) in mine for m in squads[t]) for t in squads}
        tid = max(squads, key=common.__getitem__)
        if c['name'] in KNOWN:
            tid = str(KNOWN[c['name']] or '')
            if tid and tid not in squads:
                squads[tid] = squad((tid, 'club'))
        elif common[tid] < 4:  # its league is not in LEAGUES
            found = find_club(c, mine)
            tid = found[0][0] if found else ''
            if found:
                squads[tid] = found[1]
        if tid:
            club_ids[str(c['ea'])] = int(tid)
        for name, _, _, born, ea in c['players']:
            key = f"{name}|{born}|{c['ea']}"
            if ea in faces or key in ids:
                continue
            near = [(fits(name, m[1]), m) for m in squads.get(tid, []) if m[2] == str(born)]
            best = max((n for n, _ in near), default=0)
            hits = {m[0] for n, m in near if n == best} if best else set()
            if len(hits) == 1:
                inside += 1
            else:
                # one-word names are too common to be looked up outside the club
                hits = {m[0] for m in everyone[tuple(sorted(words(name))), str(born)]} if len(words(name)) > 1 else set()
                if len(hits) != 1:
                    left.append((key, name, str(born), tid))
                    continue
                moved += 1
            ids[key] = hits.pop()

    CLUBS.write_text(json.dumps(club_ids, indent=0) + '\n', 'utf8')
    print(len(club_ids), 'clubs of', len(clubs), flush=True)

    def search(x: tuple[str, str, str, str]) -> int | None:
        _, name, born, tid = x
        same = [(pid, n) for pid, n, t in suggest(name) if fits(name, n) and (t == tid or len(words(name)) > 1 and (
            fits(name, n) == 2 or len(set(words(name)) & set(words(n))) > 1))][:6]
        hits = {pid for pid, _ in same if (born_on.get(pid) or birth_year(pid)) == born}
        return hits.pop() if len(hits) == 1 else None

    with ThreadPoolExecutor(6) as pool:
        searched = list(pool.map(search, left))
    ids.update({x[0]: pid for x, pid in zip(left, searched) if pid})
    missing = searched.count(None)
    MAP.write_text(json.dumps(ids, ensure_ascii=False, indent=0, sort_keys=True) + '\n', 'utf8')
    print(f'{inside} matched in their club, {moved} in another one, {len(left) - missing} with the search, {missing} not found')


if __name__ == '__main__':
    main()
