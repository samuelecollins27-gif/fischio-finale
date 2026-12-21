# Fischio Finale

Un gioco manageriale di calcio leggero, nel browser: scegli un club dei cinque grandi campionati europei, fai mercato
e segui la giornata minuto per minuto. Niente grafica pesante: classifica, rosa, mercato e un tabellone con la cronaca.

Squadre e giocatori sono veri: Serie A, Premier League, LaLiga, Bundesliga e Ligue 1 della stagione 2026-27, con le
rispettive serie cadette (198 club, circa 5.400 giocatori). Ruoli, età e overall vengono dalle valutazioni di
EA SPORTS FC 27 (ea.com, scaricate il 21 dicembre 2026). Valori di mercato, ingaggi e bilanci sono stime del gioco.

## Come si gioca

- **Inizio**: scegli un campionato e un club, anche dalla serie cadetta se vuoi partire dal basso.
- **Rosa**: scegli il modulo (4-4-2, 4-3-3, 3-5-2, 5-3-2, 4-5-1, 3-4-3) e i titolari, oppure lascia la formazione automatica.
  Infortunati e squalificati restano fuori da soli.
- **Partita**: tutte le partite della giornata si giocano insieme, minuto per minuto. Sul tabellone c'è la tua, accanto i risultati
  degli altri campi e degli altri campionati. Puoi mettere in pausa e fare fino a 5 cambi; all'intervallo il gioco si ferma da solo.
- **Classifica**: dieci campionati che si giocano in parallelo, andata e ritorno. Retrocedono le ultime tre (due in
  Bundesliga e Ligue 1) e salgono altrettante squadre dalla serie cadetta. Quando il tuo campionato riposa, la giornata si simula.
- **Mercato**: compra chi è in lista a prezzo di valore, gli altri costano di più. Metti in vendita i tuoi per ricevere offerte
  tra una giornata e l'altra, oppure cedili subito al 70%.
- **Club**: incassi, ingaggi, premi, notizie, albo d'oro e salvataggio.
- **Fine stagione**: premi in base alla posizione, i giovani migliorano, i trentenni calano, qualcuno si ritira e il vivaio
  riempie la rosa.

Tutto si salva nel browser (localStorage). Da Club puoi scaricare il salvataggio e caricarlo su un altro dispositivo.

## Come funziona il simulatore

Ogni minuto il centrocampo decide chi attacca (con un piccolo vantaggio per chi gioca in casa); un'occasione diventa gol
in base all'attacco contro difesa e portiere. Il peso dei ruoli dipende dal modulo, quindi un 4-3-3 attacca di più e copre meno.
Gialli, rossi, infortuni e recupero sono casuali. La media è di circa 2,7 gol a partita (verificata nei test).

Il codice del gioco è in `src/game/` (senza React, testato con Vitest); l'interfaccia in `src/ui/`.

## Aggiornare le rose

`data/fc27-rose.json` è l'export delle valutazioni FC 27 (per ogni giocatore: club, nome, overall, ruolo, anno di nascita).
`node scripts/import-fc27.mjs` lo trasforma in `src/data/fc27.json`, che il gioco carica. Nomi italiani, sigle e colori
dei club sono nello script.

## Sviluppo

```sh
npm install
npm run dev     # server locale
npm test        # test del motore: calendario, simulatore, stagione, mercato
npm run build   # sito statico in dist/
```

Ogni push su `main` esegue i test e pubblica `dist/` su GitHub Pages (`.github/workflows/deploy.yml`).
