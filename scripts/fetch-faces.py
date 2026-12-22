"""Download the portraits of every player in src/data and shrink them to public/faces/<id>.webp.

EA's come first; for who has none, the FotMob one found by match-fotmob.py, framed like EA's.

Usage: python3 scripts/fetch-faces.py   (needs Pillow; skips the faces already there)
Also writes src/data/faces.json, the ids that have a portrait, so the game never asks for a missing one.
"""
import http.client
import io
import json
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'faces'
EA = 'https://ratings-images-prod.pulse.ea.com/FC25/full/player-portraits/p{}.png'
FOTMOB = 'https://images.fotmob.com/image_resources/playerimages/{}.png'
FOTMOB_SCALE = 0.8  # FotMob crops closer to the head than EA
SIZE = 144


def wanted() -> dict[int, int | None]:
    """Player id -> FotMob id, if known."""
    fotmob = json.loads((ROOT / 'data' / 'fotmob-ids.json').read_text('utf8'))
    ids: dict[int, int | None] = {}
    for f in (ROOT / 'src' / 'data').glob('*.json'):
        data = json.loads(f.read_text('utf8'))
        if isinstance(data, dict):
            for c in data.get('clubs', []):
                for p in c['players']:
                    if len(p) > 4 and p[4]:
                        ids[p[4]] = -p[4] if p[4] < 0 else fotmob.get(f"{p[0]}|{p[3]}|{c['ea']}")
    return ids


def download(url: str) -> Image.Image | None:
    """The picture, or None if the site has none."""
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as res:
                return Image.open(io.BytesIO(res.read())).convert('RGBA')
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return None
        except (OSError, http.client.HTTPException):
            pass
        time.sleep(2)
    raise RuntimeError(f'no answer from {url}')


def fetch(player: tuple[int, int | None]) -> str:
    pid, fotmob = player
    out = OUT / f'{pid}.webp'
    if out.exists():
        return 'have'
    img = download(EA.format(pid)) if pid > 0 else None
    if img:
        img = img.resize((SIZE, SIZE), Image.LANCZOS)
    elif fotmob and (src := download(FOTMOB.format(fotmob))):
        side = round(SIZE * FOTMOB_SCALE)
        img = Image.new('RGBA', (SIZE, SIZE))
        img.paste(src.resize((side, side), Image.LANCZOS), ((SIZE - side) // 2, SIZE - side))
    else:
        return 'missing'
    img.save(out, 'WEBP', quality=78, method=4)
    return 'new'


OUT.mkdir(parents=True, exist_ok=True)
ids = wanted()
with ThreadPoolExecutor(16) as pool:
    res = list(pool.map(fetch, ids.items()))
for kind in ('have', 'new', 'missing'):
    print(kind, res.count(kind))
have = sorted(int(f.stem) for f in OUT.glob('*.webp') if re.fullmatch(r'-?\d+', f.stem))
(ROOT / 'src' / 'data' / 'faces.json').write_text(json.dumps(have, separators=(',', ':')))
