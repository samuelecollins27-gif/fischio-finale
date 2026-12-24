# Novantesimo

Un gioco manageriale di calcio leggero, nel browser: scegli un club di una delle 53 prime divisioni d'Europa, fai mercato,
prepara la partita e seguila minuto per minuto, tra campionato, coppa nazionale e coppe europee.

Squadre e giocatori sono veri: Serie A, Premier League, LaLiga, Bundesliga e Ligue 1 della stagione 2026-27, con le
rispettive serie cadette (198 club, circa 6.000 giocatori). Ruoli, età e overall vengono dalle valutazioni di
EA SPORTS FC 27 (ea.com, scaricate il 21 dicembre 2026). Le rose sono completate con gli elenchi della prima squadra
su Wikipedia e le date di nascita di Wikidata (CC BY-SA, 22 dicembre 2026): chi non ha la carta EA riceve un overall
stimato dal livello della sua squadra e dall'età (`scripts/wiki-harvest.browser.js`, poi `scripts/merge-wiki.mjs` e
`scripts/import-fc27.mjs`). Valori di mercato, ingaggi e bilanci sono stime del gioco. Gli stemmi vengono da EA SPORTS FC e, per Inter, Milan e
Atalanta, da Wikimedia Commons; nomi e stemmi appartengono ai club. È un progetto amatoriale senza scopo di lucro.

Le altre 48 prime divisioni d'Europa (tutte quelle dei Paesi ammessi alle coppe UEFA, 623 club e circa 17.000 giocatori)
hanno la carta EA dove esiste, 213 club; gli altri vengono da Wikipedia e Wikidata, con overall stimati dal ranking UEFA del
Paese, dalla posizione del club nell'ultima stagione e dall'età. Andorra e San Marino usano l'elenco dei club del 2025-26.
Champions, Europa e Conference League partono con le vere partecipanti del 2026-27.

## Come si gioca

- **Carriere**: la prima schermata elenca le tue carriere salvate. "Nuova carriera" chiede il nome dell'allenatore, il campionato
  e la squadra (con stemma, forza, budget, migliori giocatori e obiettivo della società). Puoi tenere più carriere insieme.
- **Panoramica**: prossima partita con confronto di forza, morale e forma, ultimo risultato, obiettivo e fiducia della società,
  classifica, stato della rosa e notizie.
- **Rosa**: valutazione, condizione fisica, ultimi voti, gol, assist e media voto; tocca un giocatore per la sua scheda
  (contratto, rinnovo, lista trasferimenti, prestito, svincolo, offerte).
- **Tattica**: campo con dieci moduli. Tocca due giocatori, o trascina uno sull'altro, per scambiarli: due titolari, un titolare e
  una riserva, panchina e tribuna. Ogni posto ha un ruolo e chi gioca fuori posizione rende meno; prima di scambiare vedi quanto
  guadagni o perdi. Chi sa fare più ruoli li ha indicati accanto al principale (dati EA) e lì rende quasi uguale. Da ogni
  giocatore si apre la scheda. Atteggiamento, pressing, rigorista e annulla. Se un titolare si fa male cambia solo il suo posto.
- **Partita**: tutte le partite del turno si giocano insieme, minuto per minuto, sul tabellone a matrice di punti. Cronaca,
  statistiche live (possesso, tiri, xG, angoli, falli, cartellini), voti live, grafico dell'andamento, cambi, scambi di
  posizione, modulo, pressing e atteggiamento in corsa. Alla fine pagelle, migliore in campo e altri risultati.
- **Coppe**: coppa nazionale e supercoppa in ogni Paese (in Inghilterra anche la League Cup), Champions, Europa e Conference
  League con fase campionato a 36, playoff e tabellone, Supercoppa UEFA. Supplementari e rigori. Dalla seconda stagione i posti
  dipendono dalle classifiche e dal ranking UEFA, che si aggiorna con i risultati, e si passa dalle qualificazioni estive.
- **Classifiche, calendario, mercato, finanze, notizie**: 58 campionati in parallelo, con promozioni e retrocessioni nei cinque
  Paesi che hanno anche la serie cadetta,
  marcatori, assist e medie voto; bilancio; messaggi di direzione, staff, medico e mercato.
- **Mercato**: finestra estiva e invernale. Per chi non è in lista non c'è un prezzo: si manda un'offerta e il club accetta,
  rilancia o rifiuta, finché ha pazienza; poi si tratta ingaggio e durata con il giocatore, che può non voler venire. Chi è in
  lista ha un prezzo richiesto. Prestiti in entrata e in uscita con quota di ingaggio e diritto di riscatto. I propri giocatori
  non si vendono all'istante: si mettono in lista e si aspettano le offerte (accetta, rilancia, rifiuta), oppure si svincolano
  pagando metà degli ingaggi residui. Contratti con scadenza e rinnovo; gli svincolati firmano tutto l'anno. Anche gli altri
  club comprano, prestano e svincolano. Durata dei contratti e cifre sono stime del gioco.
- **Fine stagione**: premi, giudizio sull'obiettivo, i giovani crescono, i trentenni calano, qualcuno si ritira.

Le carriere si salvano nel browser (IndexedDB). Da "Carriera e salvataggi" scarichi il file per spostarla su un altro dispositivo.

## Come funziona il simulatore

Ogni minuto il centrocampo decide chi ha il pallone (con un piccolo vantaggio in casa); chi attacca può costruire un tiro, con
un valore di gol atteso che dipende da attacco contro difesa. Il rendimento di ogni giocatore cambia con la condizione fisica
(cala durante la partita e si recupera in settimana, quindi il turnover conta), il morale del club e la forma recente.
L'atteggiamento sposta l'equilibrio tra attacco e difesa. Le panchine dell'IA cambiano chi è stanco e cambiano atteggiamento
quando perdono o vincono. In media: circa 2,7 gol, 26 tiri, 10 angoli e 3,5 ammonizioni a partita (verificato nei test).

Il codice del gioco è in `src/game/` (senza React, testato con Vitest); l'interfaccia in `src/ui/`.

## Aggiornare le rose

`python3 scripts/fetch-roles.py` riscarica i ruoli secondari dall'API delle valutazioni EA in `src/data/roles.json`.

`data/fc27-rose.json` è l'export delle valutazioni FC 27 (per ogni giocatore: club, nome, overall, ruolo, anno di nascita).
`node scripts/import-fc27.mjs` lo trasforma in `src/data/fc27.json`, che il gioco carica. Nomi italiani, sigle e colori
dei club sono nello script.

Gli altri campionati: `scripts/harvest-europe.py` raccoglie club e rose in `data/europa.json`, `scripts/build-europe.py` li
trasforma in `src/data/world.json` e `src/data/euro2026.json`, `scripts/match-fotmob.py` cerca club e giocatori su FotMob, `scripts/fetch-crests.py` scarica gli stemmi (chi non ne ha uno usa uno scudo con i colori sociali).

I ritratti dei giocatori vengono da EA SPORTS FC e, per chi lì non ce l'ha, da FotMob; stanno in `public/faces/<id>.webp`
(l'id è negativo per chi ha solo quello di FotMob). Dopo aver cambiato le rose: `python3 scripts/match-fotmob.py` cerca su
FotMob chi è senza faccia, `node scripts/import-fc27.mjs` riporta gli id nei dati e `python3 scripts/fetch-faces.py` (serve
Pillow) scarica i ritratti nuovi. Chi non si trova con certezza appare con una sagoma.

## Sviluppo

```sh
npm install
npm run dev     # server locale
npm test        # test del motore: calendario, simulatore, stagione, mercato
npm run build   # sito statico in dist/
```

Ogni push su `main` esegue i test e pubblica `dist/` su GitHub Pages (`.github/workflows/deploy.yml`).

Storico del valore: `python3 scripts/fetch-values.py` legge le pagine pubbliche dei giocatori su FotMob (circa mezz'ora) e scrive
`src/data/values.json` (andamento reale fino all'estate 2026, caricato solo aprendo una scheda) e `src/data/talent.json` (ultimo valore dei
giovani, da cui si stima il potenziale). Potenziale, crescita e aggiornamenti del valore sono in `src/game/growth.ts`.
