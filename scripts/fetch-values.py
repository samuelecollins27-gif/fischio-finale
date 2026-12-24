"""Collect how the market value of the players moved over the years, from the public player pages of fotmob.com.

Usage: python3 scripts/fetch-values.py
Covers the big five with their second tiers, and the better or more promising players of the other leagues.
Writes src/data/values.json, {player id: [month, k€, month, k€, ...]}, months counted as year * 12 + month (January is 0),
a point every half year, or quarter in the last two years, up to the summer the game starts in; and src/data/talent.json,
{player id: k€}, the last value of the youngsters, which tells how much is expected of them.
Pages already read are kept in data/.values-cache.jsonl (not in git), so an interrupted run goes on from there.
"""
import importlib.util
import json
import threading
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('match_fotmob', ROOT / 'scripts' / 'match-fotmob.py')
fm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fm)

CACHE = ROOT / 'data' / '.values-cache.jsonl'
START = 2026 * 12 + 6  # July 2026: from here on the game decides
YOUNG = 2026 - 25


def wanted(club: dict, major: bool, p: list) -> bool:
    return major or p[1] >= 72 or (p[1] >= 64 and p[3] >= 2004)


def values(pid: int) -> list[list]:
    """[date, euro] as FotMob shows them on the player's page."""
    data = fm.page(f'/players/{pid}')['props']['pageProps'].get('data') or {}
    return [[v['date'][:10], v['value']] for v in (data.get('marketValues') or {}).get('values') or [] if v.get('value') and v.get('currency') == 'EUR']


def thin(points: list[list]) -> list[int]:
    """The last value of every half year, then of every quarter in the last two years, in k€."""
    out: dict[int, tuple[int, int]] = {}
    for date, euro in sorted(points):
        month = int(date[:4]) * 12 + int(date[5:7]) - 1
        if month <= START:
            out[(month - 1) // 3 if month > START - 24 else (month - 1) // 6 * 2] = (month, max(1, round(euro / 1000)))
    return [n for pair in out.values() for n in pair]


def main() -> None:
    clubs = [(c, f == 'fc27') for f in ('fc27', 'world') for c in json.loads((ROOT / f'src/data/{f}.json').read_text('utf8'))['clubs']]
    club_ids = json.loads(fm.CLUBS.read_text('utf8'))
    need = {str(club_ids[str(c['ea'])]) for c, major in clubs if str(c['ea']) in club_ids and any(p[4] > 0 and wanted(c, major, p) for p in c['players'] if len(p) > 4)}

    def squad(tid: str) -> list:
        try:
            return fm.squad((tid, 'club'))
        except (KeyError, TypeError, SystemExit):
            return []
    with ThreadPoolExecutor(4) as pool:
        squads = dict(zip(need, pool.map(squad, need)))
    everyone = defaultdict(set)
    for members in squads.values():
        for m in members:
            everyone[tuple(sorted(fm.words(m[1]))), m[2]].add(m[0])

    ids: dict[int, int] = {}
    born_in: dict[int, int] = {}
    lost = 0
    for c, major in clubs:
        for p in c['players']:
            ea = p[4] if len(p) > 4 else 0
            if not ea or not wanted(c, major, p):
                continue
            born_in[ea] = p[3]
            if ea < 0:
                ids[ea] = -ea
                continue
            near = [(fm.fits(p[0], m[1]), m[0]) for m in squads.get(str(club_ids.get(str(c['ea']))), []) if m[2] == str(p[3])]
            best = max((n for n, _ in near), default=0)
            hits = {i for n, i in near if n == best} if best else set()
            if len(hits) != 1 and len(fm.words(p[0])) > 1:
                hits = everyone[tuple(sorted(fm.words(p[0]))), str(p[3])]
            if len(hits) == 1:
                ids[ea] = next(iter(hits))
            else:
                lost += 1
    print(len(ids), 'players to read,', lost, 'not recognised', flush=True)

    seen: dict[int, list] = {}
    if CACHE.exists():
        seen = {r[0]: r[1] for r in map(json.loads, CACHE.read_text().splitlines())}
    lock = threading.Lock()
    with CACHE.open('a') as cache, ThreadPoolExecutor(4) as pool:
        def read(pid: int) -> None:
            try:
                got = values(pid)
            except (KeyError, TypeError, SystemExit):
                return
            with lock:
                seen[pid] = got
                cache.write(json.dumps([pid, got]) + '\n')
                cache.flush()
                if len(seen) % 500 == 0:
                    print(len(seen), flush=True)
        list(pool.map(read, [i for i in dict.fromkeys(ids.values()) if i not in seen]))

    history = {ea: h for ea, pid in sorted(ids.items()) if (h := thin(seen.get(pid, [])))}
    (ROOT / 'src/data/values.json').write_text(json.dumps(history, separators=(',', ':')) + '\n')
    talent = {ea: h[-1] for ea, h in history.items() if born_in[ea] >= YOUNG}
    (ROOT / 'src/data/talent.json').write_text(json.dumps(talent, separators=(',', ':')) + '\n')
    print(len(history), 'with a history,', len(talent), 'youngsters')


if __name__ == '__main__':
    main()
