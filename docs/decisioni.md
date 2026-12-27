# DAVE 9001 — Registro delle decisioni

> Fonte di verità del progetto. Dove il documento di analisi originale o l'addendum
> (in `docs/riferimenti/`) dicono cose diverse, prevale questo registro.
>
> **Stati**
> - **Deciso** — confermato esplicitamente da Mormegil.
> - **Proposto** — emerso dall'analisi e non contestato, ma non ancora confermato in modo esplicito.
>   Va confermato alla prima occasione utile, prima di scrivere il codice che ne dipende.
> - **Aperto** — richiede una decisione.

Ultimo aggiornamento: 27 dicembre 2026.

---

## Identità del progetto

**D01 — Progetto personale, open source, licenza MIT** · *Deciso*
Progetto personale di Mormegil, sviluppato nel tempo libero, separato da qualsiasi attività EDG.
Licenza MIT: la più semplice e la più adatta a favorire l'adozione.
Titolare del copyright: **Mormegil** (nickname da sviluppatore).

**D02 — Distribuzione self-hosted** · *Deciso*
L'azienda lo installa sul proprio server con `docker compose up`. Pochi container, nessun broker,
configurazione da file `.env` con valori predefiniti sensati e limiti min/max dove servono.

**D03 — Destinatari: PMI che introducono i primi agenti AI** · *Deciso*
Scala attesa: da pochi agenti a qualche decina, centinaia di pratiche al giorno.

**D04 — Nome: DAVE 9001** · *Deciso*
Pacchetti npm con scope `@dave9001/…`; prefisso dei tipi di evento `dave9001.`.
Al 16 dicembre 2026 il nome risulta libero su npm, sia senza scope sia come scope.

**D05 — Lingue** · *Deciso*
Codice e identificatori in inglese. Interfaccia, documentazione pubblica e vocabolari
in italiano e inglese fin dal primo giorno. I documenti di progetto interni (questa cartella `docs/`)
sono in italiano.

## Tecnologia e architettura

**D06 — Database PostgreSQL** · *Deciso*
`JSONB` indicizzabile per i payload; `LISTEN/NOTIFY` per il tempo reale senza broker;
standard di fatto dei progetti self-hosted.

**D07 — Stack: Node.js/Express e React/TypeScript/Vite/Tailwind** · *Deciso*
Lo stack in cui Mormegil ha più esperienza. ORM: vedi A4.

**D08 — Monolite modulare** · *Proposto*
Moduli `ingestion`, `projection`, `query`, `realtime` con confini netti, in un solo servizio.
Motivo: qualche migliaio di eventi al giorno non giustifica microservizi; il documento di analisi
stesso indica nella "complessità spontanea" il rischio principale.

**D09 — Registro eventi + modelli di lettura, proiezione sincrona** · *Proposto*
Il registro append-only è la fonte di verità; la proiezione aggiorna i modelli di lettura
nella stessa transazione dell'ingestione (niente consistenza eventuale). Il replay del registro
ricostruisce i modelli. Non è "event sourcing" in senso stretto: gli eventi arrivano da sistemi
esterni, il registro è di integrazione e di audit.
Il registro si protegge a livello di database: l'utente applicativo ha solo `INSERT` e `SELECT`.

**D10 — Monorepo** · *Deciso*
Pacchetti `contract`, `sdk-node`, `server`, `web`, `simulator`, `adapters/claude-code`;
cartelle `vocabularies`, `docker`, `docs`. Il contratto è l'unica dipendenza condivisa.

**D11 — Contratto degli eventi: busta CloudEvents 1.0, schemi Zod come fonte unica** · *Deciso*
CloudEvents rende DAVE interoperabile con strumenti esistenti. Da Zod si generano i tipi TypeScript
e i JSON Schema per agenti scritti in altri linguaggi. Dettagli in `contratto-eventi-v1.md`.

**D27 — pnpm e Node.js 24 o successivo** · *Deciso*
pnpm gestisce i workspace del monorepo e impedisce a un pacchetto di usare dipendenze non dichiarate;
la versione è fissata in `package.json` (`packageManager`), uguale per tutti.
Node.js 24 è il minimo perché il supporto della 22 termina il 30 aprile 2027; consigliata la 26.

## Principi

**D12 — Gli eventi li emette codice deterministico, mai l'LLM** · *Deciso*
Orchestratori, hook e SDK emettono gli eventi. Se fosse il modello a "dichiarare" i propri progressi,
il non-determinismo rientrerebbe nella vista.

**D13 — Esito dichiarato ≠ esito verificato** · *Deciso*
`work.completed` porta l'esito dichiarato dall'agente; `work.verified` quello verificato da una persona
o da un controllo automatico. La vista li distingue, per evitare fiducia cieca nelle autodichiarazioni.

**D14 — Il silenzio è un'informazione** · *Deciso*
Un agente che non dà notizie oltre una soglia viene segnalato ("nessuna notizia da Vera da 32 minuti").
Soglia parametrica con limiti.

**D15 — Traduzione semantica deterministica con ICU MessageFormat** · *Deciso*
Le frasi nascono da template (gestione di plurali e genere in italiano), mai da un LLM a runtime.
Un LLM può aiutare a scrivere le bozze dei template. I template sono dati, non codice, fin dal primo
giorno; l'editor visuale dei vocabolari (il "Semantic CMS" dell'addendum) è rimandato alla fase 5.
I template sono versionati e ogni modifica è un evento di governance.

**D16 — Privacy tramite lo schema; quarantena** · *Deciso*
Ogni tipo di evento dichiara i propri campi; un evento con campi non dichiarati o malformato non viene
scartato ma finisce in **quarantena** con l'errore di validazione. La quarantena è visibile solo al root,
ha conservazione breve e ogni accesso è tracciato.
Eccezione: le estensioni CloudEvents sconosciute nella busta non causano quarantena; vengono scartate
e nel registro ne resta solo il nome.

**D17 — Primo agente reale: Claude Code; simulatore per le demo** · *Deciso*
L'adattatore per gli hook di Claude Code fornisce un agente vero da osservare (lo sviluppo stesso di DAVE).
Il simulatore genera scenari aziendali realistici (reparti, consegne, approvazioni) per sviluppo, demo e test.

**D18 — Le persone stanno nel racconto, non sotto la lente** · *Deciso*
Le persone compaiono con nome e ruolo nel lavoro (chi chiede, chi approva, chi riceve), mai con metriche
individuali di prestazione. L'assenza si vede solo tramite la delega, mai tramite rilevamento di presenza.
Motivo anche normativo: art. 4 dello Statuto dei Lavoratori, L. 132/2025 art. 11, GDPR.

**D19 — Marcatore `AI` sempre visibile** · *Proposto*
Gli agenti possono avere nomi propri, ma sono sempre distinguibili dalle persone.

## Modello dei ruoli (dettagli in `modello-ruoli.md`)

**D20 — Tre ruoli: operatore, admin, root. Nessun "responsabile di reparto"** · *Deciso*
Per una PMI ai primi agenti un terzo ruolo aziendale aggiunge regole senza valore: deleghe e admin
coprono i suoi casi. I reparti restano come etichetta per filtrare e raggruppare.
Reintroducibile in futuro come aggiunta.

**D21 — Ogni agente ha un solo referente; il referente può delegare** · *Deciso*
Regole della delega: la crea il referente o l'admin; aggiunge poteri, non li toglie; nessuna catena
(il delegato non può delegare); con più delegati vale la prima decisione; tutto è tracciato.

**D22 — L'agente non sa chi approva** · *Deciso*
L'agente chiede l'approvazione "al proprio referente"; DAVE la instrada a referente e delegati attivi.
Ferie e cambi di ruolo non richiedono mai di riconfigurare un agente.

**D23 — L'admin vede tutto e può sostituirsi al referente** · *Deciso*
La sostituzione è un atto esplicito con conferma, tracciato ("deciso da Giulia (admin) in sostituzione
di Marco") e notificato al referente.

**D24 — Escalation all'admin** · *Deciso*
Un'approvazione senza decisione oltre la soglia compare anche all'admin.
Parametro aziendale impostato dall'admin: default 4 ore, minimo 1, massimo 64.

**D25 — L'operatore vede anche gli agenti dei colleghi, in sola lettura** · *Deciso*
Agisce solo sui propri agenti e su quelli ricevuti in delega.

**D26 — Root: tecnico senza poteri di business** · *Deciso*
Configura e mantiene l'installazione, anche da remoto. Non approva, non sostituisce, non compare
nella mappa organizzativa. Vede contenuti aziendali **solo dove serve tecnicamente**, sempre tracciato;
gli admin vedono le azioni del root nel registro di audit.

---

## Punti aperti

**A1 — Un solo tipo per la decisione di approvazione** · *Aperto*
Proposta: `approval.decided` con campo `decision` (`granted` · `denied` · `changes_requested`)
invece di due tipi separati. La terza opzione è frequente nella realtà e così si aggiunge senza nuovi tipi.

**A2 — Heartbeat fuori dal registro eventi** · *Aperto*
Proposta: endpoint leggero che aggiorna solo l'ultimo contatto dell'agente, senza riempire il registro.
Il rilevamento dei silenzi (D14) si basa su quel valore.

**A3 — Claude Code: un prompt = una pratica** · *Aperto*
Proposta di mappatura degli hook in `contratto-eventi-v1.md`, sezione "Adattatore Claude Code".

**A4 — ORM** · *Aperto*
Sequelize è il candidato naturale (esperienza EDG, supporto PostgreSQL completo).
Alternative da valutare solo se emergono limiti concreti.

**A5 — Accesso remoto del root** · *Aperto*
Proposta: area separata della stessa applicazione, autenticazione a due fattori obbligatoria,
restrizione opzionale a reti specifiche (parametro). Primo root creato da riga di comando
all'installazione; lo stesso strumento serve per le emergenze (reset dell'admin).
Se il root è esterno all'azienda, la PMI lo nomina responsabile del trattamento (art. 28 GDPR):
modello da fornire nella documentazione, da verificare con un consulente.

---

## Piano

**D28 — Sviluppo progressivo a partire dall'interfaccia** · *Deciso*
Le funzionalità si definiscono un passo alla volta, partendo da ciò che si vede. L'azienda inventata
si costruisce dall'interfaccia; il simulatore è rimandato e ne userà reparti e persone.
Primi passi, che anticipano parti delle fasi 1 e 2:

1. Pagina iniziale: "DAVE 9001" con il nome dell'azienda, oppure "Inizia ora" se non è stata creata
2. Creazione dell'azienda, con il primo nucleo del server e PostgreSQL
3. Reparti: aggiungere, rinominare, togliere
4. Persone: nome, reparto e ruolo

I passi successivi si decidono insieme. Le fasi qui sotto restano il riferimento per i contenuti,
non per l'ordine.

Ogni fase produce valore utilizzabile anche se il progetto si fermasse lì.
Iterazioni di 2 settimane.

| Fase | Contenuto | Criterio di uscita |
|---|---|---|
| **0 · Fondamenta** | Monorepo, pacchetto `contract` (4 tipi della fase 1), SDK emettitore, simulatore minimo | Il simulatore produce eventi validi secondo lo schema |
| **1 · Nucleo** | Ingestione con validazione, registro, quarantena, proiezione sincrona dello stato delle pratiche | Eventi persistenti e interrogabili; nessun campo non dichiarato nel registro |
| **2 · Prima vista** | Persone, ruoli, referenti; scheda agente; tracciamento della pratica; primi vocabolari IT/EN | Un utente non tecnico legge lo stato del lavoro senza spiegazioni |
| **3 · Collaborazione** | Inbox approvazioni con motivo del rifiuto, deleghe, sostituzione, escalation, verifiche, silenzi; adattatore Claude Code | Il ciclo richiesta → approvazione funziona interamente in DAVE |
| **4 · Tempo reale e mappa** | WebSocket, mappa dei collaboratori con regole anti-gomitolo, feed filtrabile | La vista si aggiorna da sola; la mappa resta leggibile |
| **5 · Governance** | Console root completa, viste aggregate per admin, editor dei vocabolari, conservazione dei dati | Admin e root operano senza toccare file di configurazione |
