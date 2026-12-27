# DAVE 9001 — Modello dei ruoli e delle responsabilità

> Riferimenti nel registro: D18–D26, A5.

## In una frase

> **Ogni agente ha un referente umano. Il referente può farsi sostituire.
> L'admin può sostituire chiunque. Il tecnico root fa funzionare la macchina, ma non entra nel lavoro.**

Il modello deve restare comprensibile a operatori e admin senza competenze informatiche:
tutto ciò che è tecnico, delicato o difficile da gestire appartiene al root.

---

## I tre ruoli

| | Operatore | Admin | Root |
|---|:---:|:---:|:---:|
| Vedere il lavoro dei propri agenti | ✓ | ✓ | — |
| Vedere gli agenti dei colleghi (sola lettura) | ✓ | ✓ | — |
| Vedere tutta l'organizzazione | — | ✓ | — |
| Approvare, rifiutare, chiedere modifiche | propri e delegati | in sostituzione | — |
| Delegare | i propri agenti | per chiunque | — |
| Assegnare i referenti, gestire le persone, confermare gli agenti | — | ✓ | — |
| Impostare i parametri aziendali (es. soglia di escalation) | — | ✓ | — |
| Vedere il registro di audit | — | ✓ | ✓ |
| Credenziali degli agenti, vocabolari, quarantena, soglie tecniche, conservazione, backup, aggiornamenti | — | — | ✓ |
| Dettagli tecnici (errori, costi, diagnostica) | — | riepilogo | ✓ |

**Operatore** — lavora con i propri agenti come con dei colleghi: segue le loro pratiche, approva,
rifiuta, delega quando è assente. Vede anche gli agenti dei colleghi, come in ufficio vede
i colleghi al lavoro, ma agisce solo sui propri e su quelli ricevuti in delega.

**Admin** — governa l'organizzazione ibrida: persone, agenti, referenti, deleghe, parametri aziendali.
Vede tutto e può sostituirsi a qualsiasi referente.

**Root** — tecnico che installa, configura e mantiene DAVE, anche da remoto. Non ha poteri di business:
non approva, non sostituisce, non compare nella mappa organizzativa. Vede contenuti aziendali solo
dove serve tecnicamente (per esempio la quarantena) e ogni sua azione è nel registro di audit,
consultabile dagli admin: **l'azienda vede cosa fa il tecnico.**

Non esiste un ruolo "responsabile di reparto" (D20). I reparti sono un'etichetta di agenti e persone,
usata per filtrare e raggruppare.

---

## Il referente

- Ogni agente ha **un solo referente**, assegnato dall'admin.
- Una persona può essere referente di più agenti.
- Il referente controlla il lavoro dell'agente e approva le azioni che richiedono un sì umano.
- Un agente appena comparso (primo evento ricevuto) resta **"da confermare"** finché l'admin non gli
  assegna un referente e ne conferma il profilo. Le sue richieste di approvazione, nel frattempo,
  vanno agli admin.

### L'agente non sa chi approva (D22)

L'agente emette `approval.requested` **senza indicare una persona**: la richiesta va
"al proprio referente". DAVE la instrada al referente e ai delegati attivi in quel momento.
Un approvatore specifico può essere indicato solo come eccezione esplicita.

Conseguenza: ferie, malattie, cambi di ruolo e nuove assunzioni non richiedono mai di riconfigurare
un agente. La governance sta nella dashboard, non negli agenti.

---

## La delega (D21)

| Elemento | Regola |
|---|---|
| Chi la crea | Il referente, oppure l'admin (chi si ammala all'improvviso non può delegare da casa) |
| A chi | Uno o più colleghi con ruolo operatore o admin |
| Per quanto | Da una data a un'altra, oppure fino a revoca |
| Per quali agenti | Di default tutti quelli del referente; si possono restringere |
| Effetto sul referente | **Nessuno:** la delega aggiunge poteri, non li toglie |
| Catene | **Vietate:** il delegato non può delegare a sua volta |
| Più delegati attivi | Vale la **prima** decisione; gli altri vedono "già approvato da Anna" |
| Revoca | Il referente o l'admin, in qualsiasi momento |
| Tracciabilità | "Approvato da Anna per delega di Marco" |

Nella scheda dell'agente la delega è visibile: *"Referente: Marco · sostituito da Anna fino al 31/12"*.
È l'unico modo in cui DAVE mostra l'assenza di una persona.

---

## La sostituzione da parte dell'admin (D23)

- Pulsante esplicito **"Decidi al posto del referente"**, con richiesta di conferma.
- Traccia: *"Deciso da Giulia (admin) in sostituzione di Marco"*.
- Il referente riceve una notifica.
- Mai silenziosa: nessuno deve scoprire a posteriori che qualcuno ha deciso al suo posto.

## L'escalation (D24)

Un'approvazione senza decisione oltre la soglia compare **anche** agli admin
(il referente e i delegati continuano a vederla e possono decidere).

| Parametro | Default | Minimo | Massimo | Chi lo imposta |
|---|---:|---:|---:|---|
| `approval_escalation_hours` | 4 | 1 | 64 | Admin |

Se l'agente indica una scadenza propria (`deadline` in `approval.requested`) ed è più vicina,
prevale la scadenza dell'agente.

---

## Visibilità

| Vista | Operatore | Admin | Root |
|---|---|---|---|
| **I miei agenti** | Propri + delegati (marcati "per conto di Marco") | Tutti | — |
| **Agenti dei colleghi** | Sola lettura | Tutti, con azioni | — |
| **Pratiche** | Proprie agenti, delegati, colleghi, e quelle in cui è coinvolto | Tutte | Solo diagnostica |
| **Da approvare** | Proprie e delegate | Tutte le escalation + sostituzione su qualsiasi | — |
| **Mappa dei collaboratori** | Il proprio reparto | Completa | — |
| **Audit** | — | Completo | Completo |
| **Console tecnica** | — | — | Completa |

### Le persone nella vista (D18, D19)

Le persone sono colleghe degli agenti e compaiono **nel racconto del lavoro**:

> Richiesta da **Laura** → **Vera** `AI` ha preparato 12 fatture → **Luca** `AI` ha verificato →
> in attesa di approvazione di **Marco** → consegnata all'amministrazione

- Nome e ruolo *nel lavoro*: chi chiede, chi approva, chi riceve.
- **Mai** metriche individuali di prestazione (tempi di risposta per persona, classifiche).
  Le viste aggregate per gli admin mostrano i flussi (pratiche in attesa, tempi di attraversamento),
  non le persone.
- L'assenza si vede solo tramite la delega, mai con un rilevamento di presenza.
- Il marcatore `AI` è sempre visibile accanto agli agenti.

---

## Eventi di governance

Ogni azione di admin e root produce un evento di sistema (`source: /system`) nello stesso registro.
È il meta-audit dell'addendum, con un vocabolario preciso. Proposta:

| Tipo | Quando |
|---|---|
| `dave9001.governance.owner_assigned` | L'admin assegna o cambia il referente di un agente |
| `dave9001.governance.agent_confirmed` | L'admin conferma il profilo di un agente (o lo dismette) |
| `dave9001.governance.delegation_granted` | Viene creata una delega |
| `dave9001.governance.delegation_revoked` | Una delega viene revocata (la scadenza naturale non genera evento) |
| `dave9001.governance.approval_escalated` | Un'approvazione supera la soglia e passa anche agli admin |
| `dave9001.governance.person_changed` | Una persona viene creata, cambia ruolo o viene disattivata |
| `dave9001.governance.settings_changed` | Cambia un parametro, un vocabolario o una regola (con l'area interessata) |
| `dave9001.governance.quarantine_resolved` | Il root corregge, reinvia o scarta un evento in quarantena |

La decisione su un'approvazione resta `dave9001.approval.decided`, con il campo `authority`
(`owner` · `delegate` · `admin`) che rende visibile deleghe e sostituzioni.

---

## Entità dei dati (prima stesura)

| Entità | Attributi principali |
|---|---|
| **ENTITY** | `id` (con prefisso `agent:` / `human:` / `system:`), `display_name`, `kind`, `department`, `active` |
| **PERSON** | `entity_id`, `role` (`operator` · `admin`), `email`, `locale`, credenziali |
| **AGENT** | `entity_id`, `role_description` (linguaggio naturale, per lingua), `owner_id` → PERSON, `autonomy_level`, `status`, `confirmed_at`, `last_seen_at` |
| **DELEGATION** | `id`, `owner_id`, `delegate_id`, `agent_ids` (vuoto = tutti), `valid_from`, `valid_to` (vuoto = fino a revoca), `created_by`, `revoked_at`, `revoked_by` |
| **TECH_ACCOUNT** | Account root: fuori dall'organigramma, autenticazione a due fattori obbligatoria |
| **SETTING** | `key`, `value`, limiti min/max definiti nel codice, `updated_by`, `updated_at` |

Persone e agenti condividono ENTITY, così mappa, pratiche e permessi trattano allo stesso modo
qualsiasi relazione. Gli attributi specifici stanno nelle tabelle di estensione (PERSON, AGENT),
come suggerito dall'addendum.
