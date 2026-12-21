# Fischio Finale

Un gioco manageriale di calcio leggero, nel browser: scegli un club, fai mercato e segui la giornata minuto per minuto.
Niente grafica pesante: classifica, rosa, mercato e un tabellone con la cronaca.

## Come si gioca

- **Inizio**: scegli un club tra due divisioni da 12 squadre. Club, città e giocatori sono inventati e cambiano a ogni nuova carriera.
- **Rosa**: scegli il modulo (4-4-2, 4-3-3, 3-5-2, 5-3-2, 4-5-1, 3-4-3) e i titolari, oppure lascia la formazione automatica.
  Infortunati e squalificati restano fuori da soli.
- **Partita**: tutte le partite della giornata si giocano insieme, minuto per minuto. Sul tabellone c'è la tua, accanto i risultati
  degli altri campi. Puoi mettere in pausa e fare fino a 5 cambi; all'intervallo il gioco si ferma da solo.
- **Classifica**: due divisioni, andata e ritorno (22 giornate). Le prime due della Seconda salgono, le ultime due della Prima scendono.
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

## Sviluppo

```sh
npm install
npm run dev     # server locale
npm test        # test del motore: calendario, simulatore, stagione, mercato
npm run build   # sito statico in dist/
```

Ogni push su `main` esegue i test e pubblica `dist/` su GitHub Pages (`.github/workflows/deploy.yml`).
