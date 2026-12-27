# DAVE 9001 — Istruzioni per Claude Code

> Questo file viene letto all'inizio di ogni sessione. È la memoria di progetto:
> va tenuto aggiornato quando cambiano lo stato, le convenzioni o le regole.

## Il progetto in breve

**DAVE 9001** rende visibile il lavoro degli agenti AI in azienda al personale non tecnico,
mostrandoli come colleghi accanto alle persone con cui collaborano. Risponde a quattro domande
concrete: *cosa c'è da fare, cosa si sta facendo, cosa è stato fatto, chi lavora con chi.*

- Progetto personale di Mormegil, **open source (MIT)**, **self-hosted** (`docker compose up`).
- Destinatari: **PMI che stanno introducendo i primi agenti AI**.
- Non è uno strumento di monitoraggio tecnico: è un cruscotto in linguaggio aziendale.
  Le metriche tecniche esistono, ma solo per il tecnico root.

Il nome è un omaggio a *2001: Odissea nello spazio*: questa volta è Dave a vedere cosa fa la macchina.

## Stato attuale

- **Fase:** Fase 0 in corso. Pronti lo scheletro del monorepo e, in `packages/contract`,
  gli schemi Zod della busta e dei 4 tipi di evento della fase 1, con i test e i JSON Schema
  generati (`pnpm schemas` li aggiorna). Pronti anche l'SDK emettitore, in `packages/sdk-node`,
  e la pagina iniziale, in `packages/web` (`pnpm dev` la avvia).
- **Metodo:** sviluppo progressivo a partire dall'interfaccia, un passo alla volta (D28). Simulatore rimandato.
- **Prossimo passo:** creazione dell'azienda da "Inizia ora", con il primo nucleo del server e PostgreSQL.
  Vedi `docs/decisioni.md`, sezione "Piano".
- **Punti aperti da chiudere con l'utente:** A1–A5 in `docs/decisioni.md`.

## Regole di collaborazione (vincolanti)

1. **Rispondi sempre in italiano**, anche nei riepiloghi dopo il lavoro con gli strumenti.
   Codice, nomi di file, identificatori e commenti nel codice in inglese.
2. **Un passo alla volta.** Prima proponi (cosa, perché, quali file), poi attendi
   l'approvazione esplicita, poi scrivi. Mai creare o modificare più file "di slancio".
3. **Se il gioco vale la candela.** Per ogni funzionalità proposta valuta costo e beneficio
   e dillo esplicitamente. Niente funzionalità "perché si può".
4. **Nessun valore fisso.** Ogni soglia, durata o dimensione è un parametro configurabile.
   Dove un valore sbagliato può compromettere il funzionamento o le prestazioni,
   il parametro ha limiti minimo e massimo **non modificabili**, verificati nel codice.
5. **Potenze di 2.** Le quantità si esprimono come potenze di 2 quando possibile
   (16, non 15; 32, non 30; 256, non 250). Preferibili le quantità relative.
6. **Semplice, elegante, professionale.** L'applicazione deve essere bella e funzionale,
   non minimale. Suggerisci opzioni utili quando esistono alternative valide.
7. **Divide et impera.** Moduli piccoli, confini netti, ogni parte sostituibile da sola.
8. **Proprietà del codice.** I metodi e le tecnologie appresi in altri progetti si riusano;
   il **codice** di altri progetti (in particolare dei repository EDG) **non si copia**.
9. **Git:** commit solo su richiesta esplicita.

## Documenti di riferimento

| File | Contenuto |
|---|---|
| `docs/decisioni.md` | **Fonte di verità.** Tutte le decisioni prese, con stato e motivazione, punti aperti, piano |
| `docs/modello-ruoli.md` | Operatore, admin, root; referente, delega, sostituzione, escalation; visibilità |
| `docs/contratto-eventi-v1.md` | Busta CloudEvents, vocabolario dei 16 tipi, regole di versioning e privacy |
| `docs/riferimenti/` | Documento di analisi originale e addendum (PDF). **Dove differiscono, prevale `decisioni.md`** |

Quando una decisione cambia, aggiorna `docs/decisioni.md` nello stesso passo.

## Architettura (sintesi)

- **Monolite modulare** in Node.js/Express: moduli `ingestion`, `projection`, `query`, `realtime`
  con confini netti, separabili in futuro se servisse. Nessun microservizio, nessun broker.
- **PostgreSQL:** registro eventi append-only (fonte di verità) + modelli di lettura.
  La proiezione è **sincrona**, nella stessa transazione dell'ingestione; il replay del registro
  ricostruisce i modelli di lettura. `LISTEN/NOTIFY` alimenta il tempo reale (WebSocket).
- **Frontend:** React + TypeScript + Vite + Tailwind.
- **Contratto degli eventi:** schemi Zod come fonte unica → tipi TypeScript + JSON Schema
  (per agenti scritti in altri linguaggi).

Struttura prevista del monorepo:

```
packages/
  contract/          schemi Zod, tipi, JSON Schema generati
  sdk-node/          libreria emettitore per agenti Node
  server/            monolite modulare
  web/               frontend
  simulator/         generatore di scenari aziendali realistici
  adapters/claude-code/   hooks di Claude Code → eventi
vocabularies/        template ICU MessageFormat per lingua e dominio
docker/              compose di esecuzione e sviluppo
docs/
```

## Principi di progetto da non tradire

- **Gli eventi li emette codice deterministico** (orchestratore, hook, SDK), mai l'LLM.
- **Esito dichiarato ≠ esito verificato.** La vista li distingue sempre.
- **Il silenzio è un'informazione:** un agente che smette di dare notizie va segnalato.
- **Traduzione deterministica:** le frasi nascono da template ICU, mai da un LLM a runtime.
- **Privacy tramite lo schema:** campi dichiarati per tipo, ciò che non è dichiarato va in quarantena.
- **Le persone stanno nel racconto, non sotto la lente:** nessuna metrica individuale di prestazione.
- **Marcatore `AI` sempre visibile** accanto agli agenti.
- **L'agente non sa chi approva:** chiede al proprio referente, DAVE instrada a referente e delegati.

## Convenzioni (riprese dal metodo maturato in EDG)

**Frontend — metodo Type-First**, in quest'ordine e con approvazione a ogni file:
`types → api → store → hooks → pages`.

- Cartelle in kebab-case; esportazioni nel barrel `index.ts` della cartella padre,
  non un `index.ts` per ogni componente.
- **Mai colori Tailwind fissi** (`text-gray-900`, `bg-white`…): solo variabili di tema
  (`text-text-primary`, `bg-bg-primary`, `border-border-default`…) e classi tipografiche
  dedicate, così il tema chiaro/scuro funziona ovunque.
- Le pagine vivono dentro il layout principale e non hanno un contenitore con dimensioni
  o padding propri: l'elemento radice è un fragment o un `div` semantico.
- **Tabelle:** l'intestazione segue l'allineamento dei valori (colonne numeriche a destra,
  intestazione compresa).
- **Spazio verticale:** limitare le barre di scorrimento; campi su più colonne,
  sfruttare le colonne libere.
- **Interfaccia bilingue** italiano/inglese fin dal primo componente: nessun testo
  scritto direttamente nel codice dei componenti.

**Backend**

- Autorizzazioni esplicite, principio *Deny First*: ciò che non è concesso è negato.
- Ogni azione di governance (admin o root) produce un evento di audit.

## Glossario

| Termine | Significato |
|---|---|
| **Pratica** | Unità di lavoro di business (una richiesta, un lotto di fatture). È il `subject` degli eventi |
| **Entità** | Persona o agente. Identificativo con prefisso: `agent:`, `human:`, `system:` |
| **Referente** | La persona che controlla e approva il lavoro di un agente. Uno solo per agente |
| **Delega** | Il referente (o l'admin) fa sostituire il referente da uno o più colleghi, per un periodo |
| **Sostituzione** | L'admin decide al posto del referente: atto esplicito, tracciato e notificato |
| **Escalation** | Un'approvazione ferma oltre la soglia compare anche all'admin |
| **Root** | Tecnico che configura e mantiene l'installazione, anche da remoto. Nessun potere di business |
| **Proiezione** | Codice che trasforma gli eventi nei modelli di lettura (stato agenti, pratiche, feed) |
| **Vocabolario** | Insieme di template che traducono eventi e metriche in frasi, per lingua e dominio |
| **Quarantena** | Tabella degli eventi non conformi, ispezionabile dal root |
