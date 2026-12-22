#!/usr/bin/env python3
"""Secondary positions of every men's player in EA's ratings API -> src/data/roles.json.

Grouped by positions to stay small: {"RW,ST": [EA ids...]}. The API can lag a game behind the
ratings in fc27.json, so its main position is kept too: the game drops whatever equals the current one.
Usage: python3 scripts/fetch-roles.py
"""
import json, pathlib, time, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

API = 'https://drop-api.ea.com/rating/ea-sports-fc?locale=en&limit=100&gender=0&offset='
KNOWN = {'GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST'}

def page(offset):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(API + str(offset), timeout=30) as r:
                return json.load(r)
        except Exception:
            if attempt == 4: raise
            time.sleep(2 ** attempt)

first = page(0)
total = first['totalItems']
with ThreadPoolExecutor(4) as ex:
    pages = [first, *ex.map(page, range(100, total, 100))]
groups, seen = defaultdict(set), set()
for item in (i for p in pages for i in p['items']):
    if item['gender']['id'] != 0: continue
    seen.add(item['id'])
    roles = [item['position']['shortLabel'], *(a['shortLabel'] for a in item['alternatePositions'] or [])]
    roles = [r for r in dict.fromkeys(roles) if r in KNOWN]
    groups[','.join(roles)].add(item['id'])
out = pathlib.Path(__file__).parent.parent / 'src/data/roles.json'
out.write_text(json.dumps({k: sorted(v) for k, v in sorted(groups.items())}, separators=(',', ':')))
print(total, 'items', len(seen), 'men', len(groups), 'groups')
