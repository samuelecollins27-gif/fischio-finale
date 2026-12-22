"""Download the EA portraits of every player in src/data and shrink them to public/faces/<eaId>.webp.

Usage: python3 scripts/fetch-faces.py   (needs Pillow; skips the faces already there)
Also writes src/data/faces.json, the ids that have a portrait, so the game never asks for a missing one.
"""
import http.client
import io
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'faces'
URL = 'https://ratings-images-prod.pulse.ea.com/FC25/full/player-portraits/p{}.png'
SIZE = 144


def wanted() -> list[int]:
    ids: set[int] = set()
    for f in (ROOT / 'src' / 'data').glob('*.json'):
        data = json.loads(f.read_text('utf8'))
        if isinstance(data, dict):
            for c in data.get('clubs', []):
                ids.update(p[4] for p in c['players'] if len(p) > 4 and p[4])
    return sorted(ids)


def fetch(ea: int) -> str:
    out = OUT / f'{ea}.webp'
    if out.exists():
        return 'have'
    for attempt in range(4):
        try:
            raw = urllib.request.urlopen(URL.format(ea), timeout=30).read()
            img = Image.open(io.BytesIO(raw)).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS)
            img.save(out, 'WEBP', quality=78, method=4)
            return 'new'
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return 'missing'
            time.sleep(2)
        except (OSError, http.client.HTTPException):
            time.sleep(2)
    return 'failed'


OUT.mkdir(parents=True, exist_ok=True)
ids = wanted()
with ThreadPoolExecutor(16) as pool:
    res = list(pool.map(fetch, ids))
for kind in ('have', 'new', 'missing', 'failed'):
    print(kind, res.count(kind))
have = sorted(int(f.stem) for f in OUT.glob('*.webp') if re.fullmatch(r'\d+', f.stem))
(ROOT / 'src' / 'data' / 'faces.json').write_text(json.dumps(have, separators=(',', ':')))
sys.exit(1 if 'failed' in res else 0)
