"""Build src/data/world.json (the 48 top flights outside the big five) and src/data/euro2026.json.

Usage: python3 scripts/build-europe.py   (reads data/europa.json, see scripts/harvest-europe.py)
Players with an EA FC 27 card keep it. The others, known only from the squad lists on English Wikipedia,
get an estimated rating from the strength of their league (UEFA coefficient) and of their club (last season's
position, European football), and from their age. The estimate is the same at every run.
"""
import json
import math
import re
import unicodedata
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = json.loads((ROOT / 'data' / 'europa.json').read_text('utf8'))
MAIN = json.loads((ROOT / 'src' / 'data' / 'fc27.json').read_text('utf8'))
COEFF = {m[0]: float(m[1]) for m in re.findall(r"minor\('(\w+)',.*, ([\d.]+), \d+\)", (ROOT / 'src/game/leagues.ts').read_text('utf8'))}
FOTMOB = json.loads((ROOT / 'data' / 'fotmob-ids.json').read_text('utf8'))
YEAR = 2026
WIKI_ONLY = 900000  # ids of the clubs EA doesn't have start here

# ---------- names ----------
ITALIAN = {
    'Antwerp': 'Anversa', 'Club Brugge': 'Club Bruges', 'Cercle Brugge': 'Cercle Bruges', 'Standard Liège': 'Standard Liegi',
    'PSV Eindhoven': 'PSV', 'AZ': 'AZ Alkmaar', 'NEC': 'NEC Nimega', 'Slavia Prague': 'Slavia Praga', 'Sparta Prague': 'Sparta Praga',
    'AEK Athens': 'AEK Atene', 'Legia Warsaw': 'Legia Varsavia', 'Copenhagen': 'Copenaghen', 'AGF': 'AGF Aarhus', 'OB': 'Odense',
    'KFUM': 'KFUM Oslo', 'AEK Larnaca': 'AEK Larnaca', 'Olympiakos Nicosia': 'Olympiakos Nicosia', 'Krasava': 'Krasava Ypsonas',
    'Basel': 'Basilea', 'Zürich': 'Zurigo', 'Luzern': 'Lucerna', 'St. Gallen': 'San Gallo', 'Lausanne-Sport': 'Losanna', 'Grasshopper': 'Grasshoppers',
    'Austria Wien': 'Austria Vienna', 'Rapid Wien': 'Rapid Vienna', 'Red Bull Salzburg': 'Salisburgo', 'Kispest-Honvéd': 'Honvéd', 'ETO Győr': 'Győr',
    'Heart of Midlothian': 'Hearts', 'Dinamo Zagreb': 'Dinamo Zagabria', 'Hajduk Split': 'Hajduk Spalato', 'Rijeka': 'Rijeka',
    'Lokomotiva': 'Lokomotiva Zagabria', 'Dinamo București': 'Dinamo Bucarest', 'Rapid București': 'Rapid Bucarest', 'Csíkszereda Miercurea Ciuc': 'Csíkszereda',
    'Sepsi OSK Sfântu Gheorghe': 'Sepsi OSK', 'Dynamo Kyiv': 'Dinamo Kiev', 'Livyi Bereh Kyiv': 'Livyi Bereh', 'Obolon Kyiv': 'Obolon Kiev', 'Epitsentr Kamianets-Podilskyi': 'Epitsentr',
    'Beitar Jerusalem': 'Beitar Gerusalemme', 'Hapoel Jerusalem': 'Hapoel Gerusalemme', "Hapoel Be'er Sheva": "Hapoel Be'er Sheva", 'Olimpija Ljubljana': 'Olimpia Lubiana',
    'Red Star Belgrade': 'Stella Rossa', 'OFK Beograd': 'OFK Belgrado', 'Železničar': 'Železničar Pančevo', 'Mladost': 'Mladost Lučani', 'Radnik': 'Radnik Surdulica', 'Mačva': 'Mačva Šabac',
    'KA': 'KA Akureyri', 'KR': 'KR Reykjavík', 'FH': 'FH Hafnarfjörður', 'ÍA': 'ÍA Akranes', 'HJK': 'HJK Helsinki', 'SJK': 'SJK Seinäjoki', 'VPS': 'VPS Vaasa', 'TPS': 'TPS Turku',
    'Dynamo Brest': 'Dinamo Brest', 'Iberia 1999': 'Iberia 1999', 'HB': 'HB Tórshavn', 'AB': 'AB Argir', 'KÍ': 'KÍ Klaksvík', 'NSÍ': 'NSÍ Runavík', 'B36': 'B36 Tórshavn', 'B68': 'B68 Toftir',
    'Universitatea Craiova': 'Univ. Craiova', 'Universitatea Cluj': 'Univ. Cluj', 'Shakhtar Donetsk': 'Shakhtar Donetsk', 'Union SG': 'Union Saint-Gilloise',
    'Omonia': 'Omonia Nicosia', 'RFS': 'Rigas FS', 'Skopje': 'FK Skopje', 'Minsk': 'FK Minsk', 'IMT': 'IMT Belgrado', 'BKMA': 'BKMA Yerevan', 'Jagiellonia Białystok': 'Jagiellonia', 'Aris': 'Aris Salonicco', 'PAOK': 'PAOK Salonicco',
}
SHORT = {'Real Sireți': 'SIR', 'Slavia Praga': 'SLP', 'Sparta Praga': 'SPP', 'Club Bruges': 'BRU', 'Cercle Bruges': 'CER', 'PSV': 'PSV', 'Stella Rossa': 'CZV', 'Dinamo Zagabria': 'DZG'}
PREFIX = {'fc', 'fk', 'sc', 'ac', 'if', 'bk', 'ifk', 'ik', 'sv', 'scr', 'tsv', 'sk', 'afc', 'as', 'cf', 'ue', 'the', 'club', 'us', 'pec', 'gks', 'kaa'}


def ascii_(s: str) -> str:
    for a, b in (('ø', 'o'), ('Ø', 'O'), ('ł', 'l'), ('Ł', 'L'), ('ß', 'ss'), ('ı', 'i'), ('đ', 'd'), ('Đ', 'D'), ('ð', 'd'), ('Þ', 'Th'), ('þ', 'th'), ('æ', 'ae'), ('Æ', 'Ae'), ('ə', 'a')):
        s = s.replace(a, b)
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))


def norm(s: str) -> str:
    return ' '.join(re.sub('[^a-z ]', ' ', ascii_(re.sub(r'\s*\(.*\)\s*$', '', s)).lower()).split())


def shorts(names: list[str]) -> dict[str, str]:
    """A three-letter code for every club of a league, all different."""
    out: dict[str, str] = {}
    for n in names:
        w = [x for x in re.sub(r"[^A-Za-z0-9 ]", ' ', ascii_(n).replace("'", '')).upper().split()]
        core = [x for x in w if x.lower() not in PREFIX] or w
        tries = [SHORT.get(n, ''), core[0][:3] if len(core[0]) >= 3 else (''.join(core))[:3]]
        if len(core) > 1:
            tries += [core[0][:1] + core[1][:2], core[0][:2] + core[1][:1], core[1][:3]]
        full = ''.join(core)
        tries += [full[0] + full[i] + full[j] for i in range(1, len(full)) for j in range(i + 1, len(full))]
        out[n] = next(t for t in tries if len(t) >= 2 and t not in out.values())
    return out


# ---------- the same player on EA and on Wikipedia (same rules as merge-wiki.mjs, plus the birth year) ----------
def lev(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (x != y))
    return row[-1]


def same_word(a: str, b: str) -> bool:
    return a == b or (len(a) >= 6 and len(b) >= 6 and lev(a, b) <= 2)


def same(ea: str, wiki: str, unique: bool, y1: int, y2: int) -> bool:
    if y1 and y2 and abs(y1 - y2) > 1:
        return False
    a, b = norm(ea), norm(wiki)
    if not a or not b:
        return False
    if a == b:
        return True
    at, bt = a.split(), b.split()
    if len(at) == 1 or len(bt) == 1:
        return any(len(x) >= 4 and len(y) >= 4 and (same_word(x, y) or x.startswith(y) or y.startswith(x)) for x in at for y in bt)
    if set(at) <= set(bt) or set(bt) <= set(at):
        return True
    al, bl = at[-1], bt[-1]
    if not (same_word(al, bl) or al in bt or bl in at):
        return bool(y1 and y1 == y2 and same_word(at[0], bt[0]) and al[:3] == bl[:3])
    af, bf = at[0], bt[0]
    return af == bf or (len(af) >= 3 and bf.startswith(af)) or (len(bf) >= 3 and af.startswith(bf)) or unique or (y1 and y1 == y2 and af[0] == bf[0])


# ---------- clubs: EA id of each Wikipedia club ----------
EA_CLUB = {110751: 'Universitatea Cluj', 180: 'Dundee', 1893: 'Marítimo', 264: 'Omonia', 680: 'Sint-Truiden', 781: 'Austria Lustenau', 80: 'Heart of Midlothian', 322: 'Grasshopper'}
NOISE = {'fc', 'sk', 'if', 'bk', 'fk', 'sc', 'afc', 'cd', 'cf', 'de', 'da'}


def ea_clubs() -> dict[tuple[str, str], dict]:
    out: dict[tuple[str, str], dict] = {}
    for e in SRC['ea']:
        clubs = [c for c in SRC['wiki'] if c['lg'] == e['lg']]
        words = set(norm(e['label']).split()) - NOISE

        def score(c: dict) -> int:
            return len(words & set(norm(c['name'] + ' ' + c['t']).split())) + len(words & set(norm(c['name']).split()))
        name = EA_CLUB.get(e['id']) or max(clubs, key=score)['name']
        assert (e['lg'], name) not in out, (e['label'], name)
        out[e['lg'], name] = e
    return out


# ---------- strength of the clubs EA doesn't have ----------
# order of the clubs where Wikipedia doesn't say last season's position: an estimate
ORDER = {
    'CYP': ['Pafos', 'Omonia', 'AEK Larnaca', 'APOEL', 'Aris Limassol', 'Apollon Limassol', 'AEL Limassol', 'Anorthosis Famagusta', 'Omonia Aradippou', 'Krasava', 'Olympiakos Nicosia', 'Omonia 29M', 'Nea Salamis Famagusta', 'Karmiotissa'],
    'ISR': ["Hapoel Be'er Sheva", 'Maccabi Tel Aviv', 'Beitar Jerusalem', 'Maccabi Haifa', 'Hapoel Tel Aviv', 'Maccabi Netanya', 'Hapoel Haifa', 'Hapoel Petah Tikva', 'Ironi Kiryat Shmona', 'Bnei Sakhnin', 'Ironi Tiberias', 'Hapoel Jerusalem', 'Maccabi Petah Tikva', 'Hapoel Ramat Gan'],
    'KOS': ['Drita', 'Ballkani', 'Malisheva', 'Gjilani', 'Prishtina', 'Llapi', 'Dukagjini', 'Drenica', 'Feronikeli', 'Vushtrria'],
    'WAL': ['The New Saints', "Connah's Quay Nomads", 'Penybont', 'Haverfordwest County', 'Caernarfon Town', 'Cardiff Met', 'Barry Town United', 'Briton Ferry Llansawel', 'Colwyn Bay', 'Flint Town United', 'Llandudno', 'Airbus UK Broughton', 'Holywell Town', 'Ammanford', 'Cambrian United', 'Trefelin BGC'],
    'LUX': ['Differdange 03', 'F91 Dudelange', 'UNA Strassen', 'Racing Union', 'Atert Bissen', 'Progrès Niederkorn', 'Swift Hesperange', 'Jeunesse Esch', 'Mondorf-les-Bains', 'Victoria Rosport', 'Hostert', 'Käerjeng 97', 'Wiltz 71', 'Résidence Walferdange', 'Etzella Ettelbruck', 'US Rumelange'],
}

# European league phases 2026-27, in the order of the draw pots
EURO = {
    'UCL': '''Paris Saint-Germain|Bayern Monaco|Real Madrid|Liverpool|Inter|Manchester City|Arsenal|Barcellona|Atlético Madrid
Borussia Dortmund|Roma|Sporting CP|Aston Villa|Porto|Manchester United|Club Bruges|Real Betis|PSV
Feyenoord|Lille|Bodø/Glimt|Napoli|RB Lipsia|Villarreal|Fenerbahçe|Shakhtar Donetsk|Galatasaray
Slavia Praga|Slovan Bratislava|Stoccarda|AEK Atene|LASK|Como|Lens|Viking|Sabah''',
    'UEL': '''Bayer Leverkusen|Benfica|Juventus|Milan|Lione|AZ Alkmaar|Olympiacos|Real Sociedad|Marsiglia
Ferencváros|Viktoria Plzeň|Union Saint-Gilloise|Dinamo Zagabria|Salisburgo|Celtic|Sparta Praga|Rennes|Anderlecht
Sturm Graz|Lech Poznań|Crystal Palace|Bournemouth|Sunderland|Celje|Jagiellonia|Omonia Nicosia|Celta Vigo
Hoffenheim|Beşiktaş|Torreense|Hapoel Be'er Sheva|NEC Nimega|OFI|Lillestrøm|Levski Sofia|Ararat-Armenia''',
    'UECL': '''Atalanta|Braga|Ajax|Friburgo|Monaco|Copenaghen
Midtjylland|Stella Rossa|Gent|Panathinaikos|Pafos|Brighton
Lugano|Getafe|KuPS|Twente|Lincoln Red Imps|Borac Banja Luka
Sint-Truiden|Brann|Hearts|Kairat|Trabzonspor|Univ. Craiova
Riga|Hajduk Spalato|Jablonec|Nordsjælland|AGF Aarhus|Inter Club d'Escaldes
Thun|CSKA Sofia|Kauno Žalgiris|Mjällby AIF|Iberia 1999|Egnatia''',
}
EURO = {k: [n for row in v.split('\n') for n in row.split('|')] for k, v in EURO.items()}
BOOST = {'UCL': 2.5, 'UEL': 1.5, 'UECL': 1}


def top_of(lg: str) -> float:
    """Level of a league's best club, fitted on the leagues whose clubs are rated by EA."""
    return 53 + 5.1 * math.log(COEFF[lg])


def level(c: dict, name: str, size: int, cap: float | None) -> float:
    if c['lg'] in ORDER:
        f = ORDER[c['lg']].index(c['name']) / (size - 1)
    else:
        pos, of, up = c['place']
        f = 0.9 if up or not pos else (pos - 1) / (max(of, size, pos) - 1)
    best, spread = top_of(c['lg']), 8 if size > 10 else 7
    lv = best - spread * f ** 0.8 + max([BOOST[k] for k, v in EURO.items() if name in v] or [0]) * (1 - 0.5 * (cap is not None))
    return min(lv, cap) if cap is not None else lv


# ---------- estimated players ----------
def rnd(*key) -> float:
    return zlib.crc32('|'.join(map(str, key)).encode()) / 2 ** 32


ROLES = {'GK': ['GK'], 'DF': ['CB', 'CB', 'RB', 'LB', 'CB', 'RB', 'LB', 'CB'], 'MF': ['CM', 'CDM', 'CAM', 'CM', 'LM', 'RM', 'CM', 'CDM'], 'FW': ['ST', 'RW', 'LW', 'ST']}
KNOWN = {'DF': {'CB', 'RB', 'LB', 'FB'}, 'MF': {'CDM', 'CM', 'CAM', 'RM', 'LM', 'WM', 'W', 'RW', 'LW'}, 'FW': {'ST', 'RW', 'LW', 'W', 'CAM'}, 'GK': set()}
SIDES = {'FB': ('RB', 'LB'), 'W': ('RW', 'LW'), 'WM': ('RM', 'LM')}


def born_year(name: str, y: int, club: str) -> int:
    # no date, or one that can't be a player's (the link went to a namesake): a squad player in his early twenties
    return y if 1984 <= y <= 2010 else 2001 + int(rnd('y', name, club) * 6)


def with_roles(players: list[list], club: str) -> list[list]:
    """[pos, name, year, linked, role] -> [name, role, year, linked], spreading generic positions over the pitch."""
    count = {k: 0 for k in ROLES}
    side = 0
    out = []
    for pos, name, year, linked, role in players:
        pos = pos if pos in ROLES else 'MF'
        if role in KNOWN[pos]:
            if role in SIDES:
                role = SIDES[role][side % 2]
                side += 1
        else:
            role = ROLES[pos][count[pos] % len(ROLES[pos])]
            count[pos] += 1
        out.append([name, role, born_year(name, year, club), linked])
    return out


def estimate(players: list[list], lv: float, club: str) -> list[list]:
    """Ratings for a squad nobody has rated, so that its best sixteen average `lv`."""
    def order(p: list) -> float:
        age = YEAR - p[2]
        return (1.5 if p[3] else 0) - (2.5 if age <= 18 else 1.5 if age <= 20 else 0.6 if age <= 22 else 0) - (0.6 if age >= 34 else 0) + 2.4 * rnd('q', p[0], club)
    # the first keeper is a regular, the others are his deputies
    gks = sorted((p for p in players if p[1] == 'GK'), key=order, reverse=True)
    field = sorted((p for p in players if p[1] != 'GK'), key=order, reverse=True)
    ranked = field[:5] + gks[:1] + field[5:17] + gks[1:2] + field[17:] + gks[2:]
    raw = [5 - 0.62 * i - max(0, i - 15) * 0.15 for i in range(len(ranked))]
    mean = sum(raw[:16]) / max(1, len(raw[:16]))
    return [[p[0], max(38, min(80, round(lv + r - mean + rnd('n', p[0], club) - 0.5))), p[1], p[2], 0] for p, r in zip(ranked, raw)]


# ---------- colours ----------
COLORS: dict[str, tuple[str, str]] = json.loads((ROOT / 'data' / 'europa-colori.json').read_text('utf8'))


def far(a: str, b: str) -> bool:
    return sum(abs(int(a[i:i + 2], 16) - int(b[i:i + 2], 16)) for i in (1, 3, 5)) > 130


def colors(c: dict) -> list[str]:
    if c['t'] in COLORS:
        return list(COLORS[c['t']])
    cs = [x for x in c['colors'] if x]
    a = cs[0]
    return [a, next((x for x in cs[1:] if far(a, x)), '#ffffff' if far(a, '#ffffff') else '#1a1a1a')]


def main() -> None:
    ea = ea_clubs()
    cards: dict[str, list] = {}  # every EA card of the game, by surname
    for c in MAIN['clubs']:
        for p in c['players']:
            cards.setdefault(norm(p[0]).split(' ')[-1], []).append((p[0], p[3]))
    for e in SRC['ea']:
        for p in e['players']:
            cards.setdefault(norm(p[1]).split(' ')[-1], []).append((p[1], p[4]))
    clubs, crests, stats, seen = [], {}, {'ea': 0, 'stimati': 0}, set()
    next_id = WIKI_ONLY
    leagues = list(COEFF)
    for lg in leagues:
        mine = [c for c in SRC['wiki'] if c['lg'] == lg]
        names = {c['t']: ITALIAN.get(c['name'], c['name']) for c in mine}
        rated = [sum(sorted((p[2] for p in ea[lg, c['name']]['players']), reverse=True)[:16]) / 16 for c in mine if (lg, c['name']) in ea]
        cap = min(rated) - 0.5 if rated else None
        extra = [c for c in SRC['wiki'] if c['lg'] == 'POR2'] if lg == 'POR' else []  # Torreense: second tier, but in Europa League
        for c in extra:
            names[c['t']] = c['name']
        short = shorts([names[c['t']] for c in mine + extra])
        for c in sorted(mine, key=lambda c: names[c['t']]) + extra:
            name, e = names[c['t']], ea.get((lg, c['name']))
            next_id += 1
            cid = e['id'] if e else next_id
            crests[cid] = {'ea': e['img']} if e else {'wiki': c['crest']}
            squad = []
            wiki = with_roles(c['players'], name)
            for p in e['players'] if e else []:
                squad.append([p[1], p[2], p[3], p[4], p[0]])
                stats['ea'] += 1
            fresh = []
            for p in wiki:
                key = (norm(p[0]), p[2])
                sur = norm(p[0]).split(' ')[-1]
                y = next(q[2] for q in c['players'] if q[1] == p[0])
                if e and any(same(q[1], p[0], sum(norm(r[1]).split(' ')[-1] == sur for r in e['players']) == 1 and norm(q[1]).split(' ')[-1] == sur, q[4], y) for q in e['players']):
                    continue
                if key in seen or (y and any(yy == y and same(n, p[0], False, yy, y) for n, yy in cards.get(sur, []))):
                    continue  # EA has him at another club
                seen.add(key)
                fresh.append(p)
            if e:
                low = sorted(p[1] for p in squad)[len(squad) // 5]
                room = max(0, 34 - len(squad))
                more = []
                for n, role, y, _ in fresh:
                    age = YEAR - y
                    more.append([n, max(42, min(80, round(low - 2 - (8 if age <= 19 else 4 if age <= 21 else 0) - (2 if age >= 34 else 0)))), role, y, 0])
                squad += sorted(more, key=lambda p: -p[1])[:room]
            else:
                lv = level(c, name, len(mine), cap) if lg != 'POR' or c not in extra else 66
                squad = estimate(fresh, lv, name)[:34]
            best = {}
            for p in sorted(squad, key=lambda p: (-(p[4] > 0), -p[1])):
                best.setdefault(p[0], p)  # the same name listed twice
            squad = sorted(best.values(), key=lambda p: -p[1])
            stats['stimati'] += sum(p[4] == 0 for p in squad)
            # a club whose squad isn't known only gets its level: the game makes up the players
            clubs.append({'ea': cid, 'name': name, 'short': short[name], 'league': lg, 'tier': 2 if c in extra else 1, 'colors': colors(c), 'players': squad,
                          **({} if squad else {'level': round(level(c, name, len(mine), cap))})})
    # players without an EA card get minus their FotMob id, from match-fotmob.py: it leads to their portrait
    for c in clubs:
        for p in c['players']:
            p[4] = p[4] or -FOTMOB.get(f"{p[0]}|{p[3]}|{c['ea']}", 0)
    ids = [c['ea'] for c in clubs] + [c['ea'] for c in MAIN['clubs']]
    assert len(ids) == len(set(ids)), 'duplicate club ids'
    by_name = {c['name']: c['ea'] for c in clubs}
    by_name.update({c['name']: c['ea'] for c in MAIN['clubs'] if c['tier'] == 1})
    euro = {k: [by_name[n] for n in v] for k, v in EURO.items()}
    assert len({i for v in euro.values() for i in v}) == 108
    euro['holders'] = [by_name['Paris Saint-Germain'], by_name['Aston Villa']]
    out = lambda p, d: (ROOT / p).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), 'utf8')
    out('src/data/world.json', {'source': 'squadre e rose da Wikipedia, date di nascita da Wikidata (CC BY-SA), valutazioni EA SPORTS FC 27 dove esistono', 'clubs': clubs})
    out('src/data/euro2026.json', euro)
    out('data/europa-stemmi.json', crests)
    print(len(clubs), 'club', stats)
    for lg in leagues:
        print(lg, ', '.join(f"{c['name']} {c['short']} {round(sum(sorted((p[1] for p in c['players']), reverse=True)[:16]) / 16)}/{len(c['players'])}" for c in clubs if c['league'] == lg))


if __name__ == '__main__':
    main()
