"""Download the crests listed in data/europa-stemmi.json into public/crests/<id>.webp.

Usage: python3 scripts/fetch-crests.py   (needs Pillow and resvg_py; skips the crests already there)
EA crests come from drop-assets.ea.com, the others from FotMob (ids found by match-fotmob.py) and, for the clubs it doesn't
know, from the club's page on English Wikipedia, slowly: Wikimedia limits the requests. Clubs left without an image get a shield drawn in their colours by the game.
"""
import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import resvg_py
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'crests'
FOTMOB = 'https://images.fotmob.com/image_resources/logo/teamlogo/{}.png'
UA = {'User-Agent': 'football-squad-tool/1.0'}
SIZE = 128


def get(url: str, tries: int = 6) -> bytes:
    for attempt in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                raise
            time.sleep(int(e.headers.get('Retry-After') or 0) or 5 * (attempt + 1))
        except OSError:
            time.sleep(3)
    raise OSError(url)


def save(cid: str, raw: bytes) -> None:
    if b'<svg' in raw[:4000]:
        raw = bytes(resvg_py.svg_to_bytes(svg_string=raw.decode('utf8', 'replace'), width=256))
    img = Image.open(io.BytesIO(raw)).convert('RGBA')
    box = img.getbbox()
    img = img.crop(box) if box else img
    img.thumbnail((SIZE, SIZE), Image.LANCZOS)
    page = Image.new('RGBA', (SIZE, SIZE))
    page.paste(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2))
    page.save(OUT / f'{cid}.webp', 'WEBP', quality=82, method=6)


def one(job: tuple[str, str]) -> str | None:
    try:
        save(job[0], get(job[1]))
        return None
    except Exception as e:  # noqa: BLE001 - report it and go on with the others
        return f'{job[0]} {job[1]} {e}'


def wiki_urls(files: list[str]) -> dict[str, str]:
    """File name -> address of a original."""
    out: dict[str, str] = {}
    for i in range(0, len(files), 50):
        q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url',
                                    'titles': '|'.join('File:' + f for f in files[i:i + 50])})
        r = json.loads(get('https://en.wikipedia.org/w/api.php?' + q))['query']
        back = {n['to']: n['from'] for n in r.get('normalized', [])}
        for p in r['pages'].values():
            if 'imageinfo' in p:
                info = p['imageinfo'][0]
                out[back.get(p['title'], p['title']).removeprefix('File:')] = info['url']
    return out


crests = {k: v for k, v in json.loads((ROOT / 'data' / 'europa-stemmi.json').read_text('utf8')).items() if not (OUT / f'{k}.webp').exists()}
ea = [(k, v['ea']) for k, v in crests.items() if v.get('ea')]
clubs = json.loads((ROOT / 'data' / 'fotmob-club.json').read_text('utf8'))
fotmob = [(k, FOTMOB.format(clubs[k])) for k, v in crests.items() if not v.get('ea') and k in clubs]
files = {k: v['wiki'] for k, v in crests.items() if v.get('wiki') and k not in clubs}
with ThreadPoolExecutor(8) as pool:
    bad = [x for x in pool.map(one, ea + fotmob) if x]
urls = wiki_urls(sorted(set(files.values())))
wiki = [(k, urls[f]) for k, f in files.items() if f in urls]
for job in wiki:
    bad += [x for x in [one(job)] if x]
    time.sleep(1.5)
print(len(ea), 'EA,', len(fotmob), 'FotMob,', len(wiki), 'Wikipedia,', len(files) - len(wiki), 'not found')
print('\n'.join(bad))
