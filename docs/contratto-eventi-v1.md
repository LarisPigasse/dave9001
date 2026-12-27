# DAVE 9001 — Contratto degli eventi v1 (bozza)

> Riferimenti nel registro: D11–D16, A1–A3.
> Stato: **validati** (27 dicembre 2026) la busta e i 4 tipi della fase 1 — `work.created`,
> `work.started`, `work.completed`, `work.failed`. Gli altri tipi restano **in bozza**.
>
> Il contratto è il cuore del progetto open source: chi scrive un agente deve poterlo seguire
> senza conoscere DAVE dall'interno.

## Principi

1. **Busta CloudEvents 1.0.** Librerie e strumenti CloudEvents esistenti si possono riusare; gli eventi
   vanno però compilati secondo questo contratto, che rende obbligatori `subject` e `dataschema`
   (facoltativi in CloudEvents) e le estensioni `actorid` e `correlationid`.
2. **Vocabolario di business.** Gli eventi descrivono fatti del lavoro (una pratica è iniziata,
   è stata consegnata, attende un'approvazione), non meccanismi interni degli agenti.
3. **Gli agenti non scrivono frasi.** Mandano dati strutturati; le frasi le producono i vocabolari.
4. **Emissione deterministica.** Gli eventi li emette il codice che orchestra l'agente, mai il modello.
5. **Versioni solo additive.** Nuovi campi facoltativi o nuovi tipi; mai rimozioni o cambi di significato.

---

## La busta

| Campo | Obbl. | Formato | Significato |
|---|:---:|---|---|
| `specversion` | ✓ | `"1.0"` | Versione di CloudEvents |
| `id` | ✓ | UUIDv7 | Identificativo unico, ordinato nel tempo. È la **chiave di idempotenza**: un reinvio con lo stesso `id` viene ignorato |
| `source` | ✓ | URI-reference, massimo 256 caratteri, senza spazi | Chi emette tecnicamente: `/orchestrators/fatturazione`, `/adapters/claude-code` |
| `type` | ✓ | `dave9001.<famiglia>.<azione>` | Tipo di evento (vedi vocabolario) |
| `time` | ✓ | RFC 3339 | Quando il fatto è **accaduto** |
| `subject` | ✓ | stringa | Identificativo della **pratica**, unico per `source` |
| `dataschema` | ✓ | `urn:dave9001:schema:<tipo>:<maggiore>.<minore>` | Schema e versione del contenuto. URN e non URL: non dipende da un dominio |
| `datacontenttype` | — | `application/json` | Sempre JSON; se assente si assume JSON |
| `actorid` | ✓ | `agent:…` · `human:…` · `system:…` | **Chi ha compiuto l'azione**. Il prefisso unifica persone e agenti e determina il marcatore `AI` |
| `correlationid` | ✓ | UUID | Catena di lavoro: lo genera chi crea la pratica e si propaga a ogni evento successivo e a ogni pratica figlia |
| `causationid` | — | UUID | L'`id` dell'evento che ha causato questo |
| `traceparent` | — | W3C Trace Context | Estensione standard CloudEvents: collega l'evento alle tracce OpenTelemetry |
| `data` | ✓ | oggetto | Contenuto specifico del tipo |

**Convenzioni di nome.** Le estensioni della busta seguono la regola CloudEvents (minuscole, senza
separatori: `actorid`, `correlationid`); i campi dentro `data` sono in `snake_case`.

**`source` e `actorid` sono distinti** perché chi emette spesso non coincide con chi agisce:
l'adattatore di Claude Code (`source`) emette per conto di `agent:claude-code` (`actorid`),
e DAVE stesso (`source: /system`) emette la decisione presa da `human:marco`.

**Campi aggiunti dal server**, mai inviati dagli agenti: ora di ricezione, numero di sequenza,
esito della validazione, nomi delle estensioni scartate.

**Estensioni sconosciute.** CloudEvents permette a chi emette di aggiungere estensioni proprie alla busta.
DAVE accetta l'evento ma **scarta** quelle non elencate qui sopra: nel registro resta solo il nome
dell'estensione, mai il valore. La tolleranza vale solo per la busta: dentro `data` ogni campo
non dichiarato manda l'evento in quarantena.

### Identificativi

| Elemento | Regola |
|---|---|
| Entità | `^(agent\|human\|system):[a-z0-9][a-z0-9-]{0,62}$` |
| Pratica (`subject`) | Lettere, cifre, `. _ : -`; lunghezza massima 128 |
| Codici (`reason_code`, `category`, chiavi delle metriche) | `snake_case`, tradotti dai vocabolari. Le chiavi delle metriche hanno al massimo 63 caratteri |

---

## Vocabolario: 16 tipi

| Famiglia | Tipo | Chi lo emette | Fase |
|---|---|---|:---:|
| **Pratica** | `work.created` | Agente · orchestratore | 1 |
| | `work.scheduled` | Pianificatore | 2 |
| | `work.assigned` | Orchestratore | 2 |
| | `work.started` | Agente | 1 |
| | `work.progressed` | Agente | 3 |
| | `work.blocked` | Agente | 3 |
| | `work.unblocked` | Agente | 3 |
| | `work.handed_off` | Agente | 3 |
| | `work.completed` | Agente | 1 |
| | `work.verified` | Persona (via DAVE) · controllo automatico | 3 |
| | `work.failed` | Agente | 1 |
| | `work.cancelled` | Agente · persona (via DAVE) | 2 |
| **Approvazione** | `approval.requested` | Agente | 3 |
| | `approval.decided` | DAVE (decisione presa nell'interfaccia) | 3 |
| **Agente** | `agent.registered` | SDK all'avvio dell'agente | 2 |
| | `agent.status` | Agente · orchestratore | 2 |

Il contratto definisce subito tutti i tipi, così il vocabolario resta stabile per chi scrive agenti;
il server li implementa fase per fase. Gli eventi di governance, emessi solo da DAVE, sono descritti
in `modello-ruoli.md`.

---

## Contenuto di ogni tipo

Legenda: **grassetto** = obbligatorio. I campi di testo libero sono brevi per costruzione
(vedi "Limiti"): gli spazi all'inizio e alla fine vengono tolti e un testo vuoto non è valido.

### Pratica

| Tipo | Campi di `data` |
|---|---|
| `work.created` | **`title`**, `description`, `requested_by` (entità), `priority` (`low` · `normal` · `high` · `urgent`, default `normal`), `due_at`, `depends_on` (elenco di `subject`), `department` |
| `work.scheduled` | **`scheduled_for`**, `note` |
| `work.assigned` | **`assignee`** (entità), **`role`** (`executor` · `reviewer` · `approver`) |
| `work.started` | `expected_items` (per mostrare l'avanzamento) |
| `work.progressed` | **`done`**, `total`, `metrics`, `note` |
| `work.blocked` | **`reason_code`** (`waiting_data` · `waiting_dependency` · `waiting_external` · `other`), `blocked_by` (`subject`), `note` |
| `work.unblocked` | `note` |
| `work.handed_off` | **`to`** (entità, oppure `owner` = il referente dell'agente), `role`, `note` |
| `work.completed` | **`outcome`** (`success` · `partial`), `summary`, `metrics`, `artifacts` (`{label, ref}`), `next` (`{to, role}`, entrambi obbligatori; `to` è un'entità oppure `owner`) |
| `work.verified` | **`result`** (`passed` · `failed`), `reason_code`, `note` |
| `work.failed` | **`category`** (`missing_data` · `external_service` · `permission_denied` · `timeout` · `internal_error` · `other`), **`retryable`**, `summary`, `metrics` |
| `work.cancelled` | `reason_code`, `note` |

`work.completed` porta l'**esito dichiarato**; `work.verified` l'**esito verificato** (D13).
Il dettaglio tecnico di un errore (stack, codici HTTP, costi) **non** va in `data`: lo raccoglie
l'SDK in un canale tecnico separato, visibile solo al root.

### Approvazione

| Tipo | Campi di `data` |
|---|---|
| `approval.requested` | **`summary`** (cosa si chiede di approvare), `approver` (entità; **eccezione**: di default è il referente), `deadline`, `metrics`, `artifacts` |
| `approval.decided` | **`decision`** (`granted` · `denied` · `changes_requested`), **`authority`** (`owner` · `delegate` · `admin`), `on_behalf_of` (entità, con `delegate` e `admin`), `reason_code` (**obbligatorio** se non `granted`: `wrong_data` · `policy_violation` · `missing_context` · `other`), `note`, `request_id` (l'`id` di `approval.requested`) |

### Agente

| Tipo | Campi di `data` |
|---|---|
| `agent.registered` | **`display_name`**, `role_description` (`{it, en}`), `department` (*suggerito*: lo conferma l'admin), `sdk_version` |
| `agent.status` | **`status`** (`active` · `paused` · `maintenance` · `retired`), `note` |

Con `agent.registered` l'agente **suggerisce** il proprio profilo. Referente, reparto definitivo
e livello di autonomia li decide l'admin: un agente non può assegnarsi privilegi.

---

## Esempi

Pratica completata dall'agente:

```json
{
  "specversion": "1.0",
  "id": "0193d2a1-7c4e-7b2a-9d41-3e8f5a6b7c8d",
  "source": "/orchestrators/fatturazione",
  "type": "dave9001.work.completed",
  "time": "2026-12-16T10:32:11Z",
  "subject": "fatture-novembre-batch-07",
  "dataschema": "urn:dave9001:schema:work.completed:1.0",
  "actorid": "agent:vera",
  "correlationid": "0193d2a0-1111-7aaa-8bbb-ccccdddd0001",
  "causationid": "0193d2a0-9e2d-7c11-a3b4-5c6d7e8f9a0b",
  "data": {
    "outcome": "success",
    "summary": "Fatture di novembre emesse",
    "metrics": { "documents_processed": 12 },
    "artifacts": [{ "label": "Lotto 07", "ref": "fatture/novembre/lotto-07.pdf" }],
    "next": { "to": "agent:luca", "role": "reviewer" }
  }
}
```

Richiesta di approvazione **senza indicare la persona** (va al referente e ai suoi delegati):

```json
{
  "specversion": "1.0",
  "id": "0193d2b4-2f10-7d3e-8a55-1b2c3d4e5f60",
  "source": "/orchestrators/fatturazione",
  "type": "dave9001.approval.requested",
  "time": "2026-12-16T10:41:02Z",
  "subject": "bolla-4471-annullamento",
  "dataschema": "urn:dave9001:schema:approval.requested:1.0",
  "actorid": "agent:luca",
  "correlationid": "0193d2a0-1111-7aaa-8bbb-ccccdddd0001",
  "data": {
    "summary": "Annullamento della bolla 4471",
    "deadline": "2026-12-16T16:00:00Z"
  }
}
```

Frase prodotta dal vocabolario italiano per il primo esempio:
*"Vera `AI` ha completato: 12 documenti elaborati, pronti per la revisione di Luca `AI`."*

---

## Regole

### Invio
Gli eventi si inviano con `POST /api/v1/events`, **uno per richiesta**, in formato
`application/cloudevents+json` e con la credenziale nell'intestazione `Authorization: Bearer`.

| Risposta | Significato | Cosa fa chi invia |
|---|---|---|
| `2xx` | Evento accettato, oppure duplicato già ricevuto | Prosegue |
| `422` | Evento in quarantena | Lo segnala, non lo rimanda |
| `408`, `429`, `5xx` o nessuna risposta | Problema temporaneo | Riprova con lo stesso `id` |
| Altre, per esempio `401` | Richiesta non accettata | Lo segnala, non lo rimanda |

Per gli agenti in Node.js se ne occupa l'SDK (`packages/sdk-node`): un problema di DAVE
non interrompe mai il lavoro dell'agente.

### Validazione e quarantena
- Ogni evento è validato contro lo schema del proprio `type` e della propria versione (`dataschema`).
- Campi non dichiarati in `data`, campi obbligatori mancanti, tipi errati, limiti superati → l'evento va
  in **quarantena** con l'errore, non viene scartato. Il mittente riceve una risposta che lo segnala.
- Le estensioni sconosciute della busta non causano quarantena: vengono scartate (vedi "La busta").
- La quarantena è visibile solo al root, ha conservazione breve e ogni accesso è tracciato (D16).

### Idempotenza e ordine
- Un evento con un `id` già ricevuto viene riconosciuto come duplicato e ignorato senza errore.
- Gli eventi possono arrivare fuori ordine. La proiezione ordina per `time` (a parità, per sequenza
  di ricezione) e **non fa mai tornare indietro** lo stato di una pratica: un `work.started` arrivato
  dopo un `work.completed` aggiorna lo storico ma non riapre la pratica.

### Versioni
- Modifiche **solo additive** all'interno di una versione maggiore (`1.0` → `1.1`).
- Una modifica non compatibile richiede una nuova versione maggiore (`2.0`); il server accetta
  entrambe per un periodo di transizione configurabile.
- Un evento con una versione che il server non conosce, per esempio `1.1` quando il server arriva
  a `1.0`, va in quarantena con l'errore specifico **"versione non supportata"**. Dopo l'aggiornamento
  di DAVE il root può reinviarlo, finché non scade la conservazione della quarantena.

### Limiti

Parametri impostati dal root, con limiti verificati nel codice:

| Parametro | Default | Minimo | Massimo |
|---|---:|---:|---:|
| `event_text_max_length` (caratteri per campo di testo) | 256 | 64 | 1024 |
| `event_max_size_kib` (dimensione dell'evento) | 16 | 4 | 64 |
| `event_list_max_items` (elementi in `artifacts`, `depends_on`) | 16 | 4 | 64 |
| `event_metrics_max_keys` (chiavi in `metrics`) | 16 | 4 | 64 |

### JSON Schema
Per gli agenti scritti in altri linguaggi, `packages/contract/schemas/<versione>/` contiene un JSON Schema
per ogni tipo di evento già implementato, completo di busta e `data`. I file sono generati dagli schemi Zod
con `pnpm schemas`: non si modificano a mano, e un test segnala se non sono aggiornati.

L'ultima parola resta al server, che in due casi può rispondere diversamente:
- **Limiti:** i file riportano i valori predefiniti; il root può averli cambiati.
- **Spazi esterni:** il server li toglie prima di misurare un testo, il JSON Schema li conta.

### Metriche
Chiavi tecniche in `snake_case`, valori numerici. I vocabolari le traducono con ICU MessageFormat,
gestendo plurale e genere: `documents_processed: 1` → "1 documento elaborato",
`12` → "12 documenti elaborati" / "12 documents processed".

---

## Stato della pratica (proiezione)

| Stato mostrato | Origine |
|---|---|
| Da fare | `work.created`, `work.scheduled` |
| Assegnata | `work.assigned` |
| In corso | `work.started`, `work.progressed`, `work.unblocked` |
| Ferma | `work.blocked` (con il motivo) |
| In attesa di approvazione | `approval.requested` senza decisione |
| Completata — da verificare | `work.completed` |
| Completata — verificata | `work.verified` con `passed` |
| Fallita | `work.failed`, oppure `work.verified` con `failed` |
| Annullata | `work.cancelled` |

Se un agente con pratiche "in corso" non dà notizie oltre la soglia di silenzio, la pratica mostra
l'avviso *"nessuna notizia da Vera da 32 minuti"* (D14).

---

## Proposta A2 — Heartbeat fuori dal registro

Il "sono vivo" non è un fatto di business. Proposta: un endpoint leggero
(`POST /api/v1/agents/{id}/heartbeat`) che aggiorna solo `last_seen_at` dell'agente,
senza scrivere nel registro. Anche qualsiasi evento ricevuto aggiorna `last_seen_at`.

| Parametro | Default | Minimo | Massimo | Chi lo imposta |
|---|---:|---:|---:|---|
| `agent_silence_threshold_minutes` | 32 | 4 | 1024 | Root |

## Proposta A3 — Adattatore Claude Code

Claude Code esegue gli *hooks* in modo deterministico a ogni momento della sessione: sono codice,
non decisioni del modello (D12). Proposta di mappatura, **un prompt = una pratica**:

| Momento della sessione (hook) | Evento DAVE |
|---|---|
| Inizio sessione | `agent.status` → `active` (+ heartbeat) |
| Invio di un prompt | `work.created` (`actorid: human:<utente>`) seguito da `work.started` (`actorid: agent:claude-code`) |
| Dopo l'uso di uno strumento di modifica o esecuzione | `work.progressed` con metriche (`files_modified`, `commands_run`), **raggruppate**: al massimo un evento ogni N secondi |
| Avvio di un subagente | `work.handed_off` verso il subagente, con una pratica figlia sulla stessa `correlationid` |
| Fine di un subagente | `work.completed` della pratica figlia |
| Richiesta di permesso all'utente | `approval.requested` |
| Fine della risposta | `work.completed` (esito dichiarato) |
| Fine sessione | Nessun evento: si ferma l'heartbeat |

Note:
- **Privacy:** il testo del prompt **non** viene inviato di default (parametro `include_prompt_text`,
  default `false`); il titolo della pratica è generico ("Richiesta n. 12") salvo diversa configurazione.
- Il raggruppamento di `work.progressed` evita di riempire il registro: parametro
  `progress_min_interval_seconds`, default 16, minimo 4, massimo 256.
- I nomi esatti degli hook e i dati che ricevono vanno verificati sulla documentazione di Claude Code
  al momento dell'implementazione.
- **Idea per il futuro:** un hook che *attende* la decisione presa in DAVE prima di consentire
  un'azione trasformerebbe DAVE in un vero punto di approvazione per Claude Code.
  Da valutare dopo la Fase 3.
