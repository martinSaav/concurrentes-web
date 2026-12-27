# Concurrentes 🦀

An interactive study site for **Técnicas de Programación Concurrente** (FIUBA). It covers the whole course, from threads and locks to distributed systems, with Rust examples and step-by-step simulations you can play with. It also has solved past finals, final-exam style exercises and a quiz.

The site is written in Spanish (rioplatense), and every page, widget and quiz question also has an English version you can switch to.

![Home page](docs/home.jpg)

![The Petri net simulator](docs/petri-simulator.jpg)

## What's inside

**The summary**: 8 sections, 61 topics, 30 interactive widgets.

| Section | Topics | Widgets |
| --- | --- | --- |
| Concurrency and Rust | Definitions, concurrency models, processes vs threads, preemptive vs cooperative scheduling | Process memory map |
| Fork-Join and data parallelism | Fork-join, Rayon, work stealing, SIMD, GPUs | Fork-join mergesort, work stealing, SIMD vs scalar, GPU workgroups |
| Shared state: correctness and locks | Race conditions, `Mutex`, `Arc`, `RwLock`, poisoned locks | Race condition, mutex, `Rc` vs `Arc`, readers-writer lock |
| Synchronization | Semaphores, producer-consumer, condvars, monitors, barriers, deadlock, the banker's problem | Semaphore, condvar, barrier, dining philosophers |
| Petri nets | The model, reachability graphs, the course's lab models | Net simulator with 9 nets, reachability graph builder |
| Channels and actors | `mpsc`, message passing, RPC, Actix | Producers and consumers on a channel, actor mailbox |
| Async/await | Futures, executors, `Pin`, not blocking the executor | Sync vs async timeline, polling a future, executor |
| Distributed systems | Sockets, Lamport clocks, distributed mutual exclusion, leader election, 2PL, optimistic and timestamp concurrency control, 2PC, distributed deadlock | Sockets, Lamport clocks, central coordinator vs token ring, Ricart-Agrawala, bully and ring election, 2PL, optimistic control, 2PC, wait-for graph, wait-die/wound-wait |

**Practice**

- **Solved finals**: 12 past finals (2C 2024 to 2C 2026) plus a bank of other questions that came up. Each answer starts folded so you can try first. The answers include SVG diagrams (Petri nets, reachability graphs, message sequences, actor designs), and a table shows which topics come up again and again.
- **Final-exam style exercises**: problems on semaphores, monitors, Petri nets and Rust, each with hints and a worked solution.
- **Quiz**: 144 multiple-choice questions you can filter by section. Each one explains the trap behind the wrong answers.

**Around the content**

- **Search** with <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> across every topic title and text.
- **Rust popovers**: hover over (or tap) a Rust item such as `Arc`, `Mutex::lock` or `mpsc::Sender` to see what it is and a link to the official docs (114 items).
- **Glossary popovers**: jargon such as *starvation*, *livelock* or *2PC* is underlined the first time it shows up in a topic, with a short definition and a link to the topic that explains it (70 terms).
- **Language toggle** (ES/EN) in the sidebar, remembered between visits.
- Works on mobile, and the widgets load lazily as you scroll.

## Running it locally

You need Node.js and npm.

```bash
npm install
npm start
```

Then open <http://localhost:4200/>. The page reloads when you change a source file.

To build for production:

```bash
npm run build
```

The output goes to `dist/concurrentes/browser`.

## How it's built

An Angular 22 single-page app: standalone components, signals, zoneless change detection and `OnPush`. It has no UI library and no chart library. Every widget and diagram is hand-made SVG and CSS.

```text
src/
├── styles.css                  global styles and the classes used in topic HTML
└── app/
    ├── app.routes.ts           "/" (home) and "/s/:slug" (a section)
    ├── i18n.ts                 language signal, localStorage, injectText(es, en)
    ├── scroll.ts               where the page lands after navigating (widgets load late and move it)
    ├── pages/
    │   ├── home.ts             landing page with the list of sections
    │   └── section.ts          renders a section's topics and picks each topic's widget
    ├── components/
    │   ├── detail/             one component per widget (race-detail.ts, petri-detail.ts, ...)
    │   ├── kit/                shared widget pieces (event log, icons, net arcs, common texts)
    │   ├── info-tip.ts         Rust and glossary popovers
    │   ├── search.ts           the Ctrl+K search
    │   ├── load-error.ts       the notice shown when part of the page can't be downloaded
    │   └── refs.ts             "further reading" links under a topic
    └── data/
        ├── content.ts          the Spanish sections and topics (HTML strings)
        ├── content.en.ts       the English sections, loaded lazily
        ├── en/                 English topics, one file per section
        ├── finales.ts          solved finals (Spanish); en/finales.ts is the English one
        ├── finales-kit.ts      types and the builder for the finals section
        ├── diagrams.ts         SVG builders: seq() for sequences, petri() for nets, graph() for graphs
        ├── finales-diagrams.ts, ejercicios-diagrams.ts   the diagrams, labelled per language
        ├── glossary.ts         glossary terms (ES/EN)
        ├── rust-items.ts       Rust items for the popovers
        └── refs.ts             reference catalogue
```

## Adding or changing content

- **Both languages, always.** Spanish topics live in `data/content.ts`, and their English versions in `data/en/<slug>.ts`, with the same slugs and the same topic order. Widgets keep their texts in an `ES` object and an `EN` object read through `injectText(ES, EN)`.
- **Topics are HTML strings.** Besides plain HTML you can use `.tip` and `.warn` callouts, `.rust` code blocks, `.formula`, and `<div class="tablewrap"><table>` for tables that scroll on mobile.
- **Code and pseudocode are in English** on both versions of the site.
- **A new widget** is a standalone component in `components/detail/`. Register it in the `@switch` in `pages/section.ts` inside `@defer (on viewport; prefetch on idle)`, with the same `@placeholder` and `@error` as the others, then set `widget: '<name>'` on the topic.
- **A new Rust item** in a `<code>` tag needs an entry or alias in `data/rust-items.ts`, and **new jargon** goes in `data/glossary.ts`, so their popovers work.
- **A new topic** should come with quiz questions, in `components/detail/quiz-detail.ts` and `components/detail/quiz-questions.en.ts`.
- **A new final** is a `Final` entry in `data/finales.ts` and `data/en/finales.ts`. Tag each exercise with its themes (`k`) so it shows up in the "what repeats" table.
- **Diagrams** use the builders in `data/diagrams.ts`. Arrowheads are drawn as shapes (no `<marker>` ids), so the same diagram can appear more than once on a page.
- Code is formatted with Prettier (`.prettierrc`).

## Deployment

The repo is set up for Vercel. `vercel.json` runs `npm run build`, serves `dist/concurrentes/browser`, and rewrites every path to `index.html` so that links like `/s/petri` work on reload.

## Disclaimer

This is an unofficial study aid, not course material. The content is based on the course lectures and labs ([concurrentes-fiuba.github.io](https://concurrentes-fiuba.github.io/)) and on past finals.

## License

[MIT](LICENSE)
