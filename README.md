# DAVE 9001

**English** · [Italiano](README.it.md)

**See the work of AI agents the way you see the work of your colleagues.**

DAVE 9001 is a dashboard for small and medium-sized businesses adopting their first
AI agents. It shows agents alongside the people they work with and answers four
questions in plain business language:

- What needs to be done?
- What is being done?
- What has been done?
- Who is working with whom?

> **Status: design complete, development just started.**
> There is nothing to install yet. This repository contains the design documents
> and the initial code structure.

## What it will look like

An agent reports that a piece of work is finished. DAVE puts it this way:

> Vera `AI` has finished: 12 documents processed, ready for review by Luca `AI`.

## Core ideas

- **Every agent has a human owner**, who follows its work, approves the actions that
  need approval and can delegate to a colleague when away.
- **"Done" does not mean "verified".** What an agent declares and what has been
  checked are always kept apart.
- **Silence gets noticed.** If an agent stops reporting, DAVE flags it.
- **No AI writes what you read.** Sentences come from predefined templates, based on
  data sent by the software that runs the agents.
- **People are not measured.** They appear in the story of the work, never with
  individual performance metrics.

## How it will work

Agents send events in an open format based on [CloudEvents](https://cloudevents.io).
DAVE records them and turns them into a view anyone can read. It will be installed
on the company's own server with Docker Compose.

Planned stack: Node.js, PostgreSQL, React and TypeScript.

## Roadmap

| Phase | Scope |
|---|---|
| 0 · Foundations | Event format, library for agents, simulator |
| 1 · Core | Receiving, validating and recording events |
| 2 · First view | People, agents and work progress |
| 3 · Collaboration | Approvals, delegation, verification, Claude Code integration |
| 4 · Real time and map | Live updates, map of who works with whom |
| 5 · Governance | Technical console, overviews, sentence editor |

## Documents

The design documents are in Italian.

- [Decision log](docs/decisioni.md)
- [Role model](docs/modello-ruoli.md)
- [Event contract v1 (draft)](docs/contratto-eventi-v1.md)

## The name

A tribute to *2001: A Space Odyssey*. This time, Dave gets to see what the machine is doing.

## License

[MIT](LICENSE) © 2026 Mormegil
