# DAVE 9001

[English](README.md) · **Italiano**

**Vedere il lavoro degli agenti AI come si vede quello dei colleghi.**

DAVE 9001 è un cruscotto per le piccole e medie imprese che stanno introducendo
i primi agenti AI. Mostra gli agenti accanto alle persone con cui lavorano e
risponde, in linguaggio aziendale, a quattro domande:

- Cosa c'è da fare?
- Cosa si sta facendo?
- Cosa è stato fatto?
- Chi lavora con chi?

> **Stato: progettazione completata, sviluppo appena iniziato.**
> Non c'è ancora nulla da installare. Questo repository contiene i documenti di progetto
> e la struttura iniziale del codice.

## Come si presenterà

Un agente comunica che un lavoro è finito. DAVE lo racconta così:

> Vera `AI` ha completato: 12 documenti elaborati, pronti per la revisione di Luca `AI`.

## Le idee di fondo

- **Ogni agente ha un referente umano**, che ne segue il lavoro, approva le azioni
  che lo richiedono e può delegare un collega quando è assente.
- **"Fatto" non significa "verificato".** Ciò che l'agente dichiara e ciò che è stato
  controllato restano sempre distinti.
- **Il silenzio si nota.** Se un agente smette di dare notizie, DAVE lo segnala.
- **Nessuna AI scrive ciò che leggi.** Le frasi nascono da modelli predefiniti,
  a partire dai dati inviati dal software che gestisce gli agenti.
- **Le persone non vengono misurate.** Compaiono nel racconto del lavoro, mai con
  metriche individuali di prestazione.

## Come funzionerà

Gli agenti inviano eventi in un formato aperto, basato su
[CloudEvents](https://cloudevents.io). DAVE li registra e li trasforma in una vista
leggibile da tutti. Si installerà sul server dell'azienda con Docker Compose.

Tecnologie previste: Node.js, PostgreSQL, React e TypeScript.

## Piano

| Fase | Contenuto |
|---|---|
| 0 · Fondamenta | Formato degli eventi, libreria per gli agenti, simulatore |
| 1 · Nucleo | Ricezione, controllo e registrazione degli eventi |
| 2 · Prima vista | Persone, agenti e avanzamento del lavoro |
| 3 · Collaborazione | Approvazioni, deleghe, verifiche, collegamento con Claude Code |
| 4 · Tempo reale e mappa | Aggiornamento automatico, mappa dei collaboratori |
| 5 · Governance | Console tecnica, viste d'insieme, editor delle frasi |

## Documenti

- [Registro delle decisioni](docs/decisioni.md)
- [Modello dei ruoli](docs/modello-ruoli.md)
- [Contratto degli eventi v1 (bozza)](docs/contratto-eventi-v1.md)

## Il nome

Un omaggio a *2001: Odissea nello spazio*. Questa volta è Dave a vedere cosa fa la macchina.

## Licenza

[MIT](LICENSE) © 2026 Mormegil
