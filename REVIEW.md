# Full-repo review

Reviewed from `main` at `d3e3e56`. This is a review only: no site file was changed.

**Scope:** `src/app/**` (widgets, glossary scanner and matcher, search, i18n, routing, accessibility), the ES and EN content, and the ES and EN quiz. `package-lock.json` and generated files were skipped.

**Reference:** Ben-Ari for the concurrency theory. Rust facts were checked against the `std` docs.

**Not flagged:** the conventions listed as not bugs (Spanish code comments, no em dashes, and so on).

| Severity        | Count |
| --------------- | ----- |
| Bug             | 11    |
| Content error   | 20    |
| ES/EN mismatch  | 1     |
| Nit             | 8     |

## How this was checked

- **Build:** `npm ci` and `npx ng build` both succeed with **no errors and no warnings**. The initial bundle is 496 kB, under the 900 kB budget.
- **Tests:** `npm test` does not work (see N7).
- **Browser crawl:** the built site was loaded in headless Chromium in ES and EN. No console errors appeared on any section. The crawl also listed every glossary mark the scanner inserts in each language.
- **ES/EN sync:** compared topic by topic.
  - Per topic: tag counts (`p`, `li`, `tr`, `td`, `table`, `pre`, ...), CSS classes, `widget`, and code blocks with identifiers stripped.
  - Per line: the numbers in the text, sentence counts and length ratios.
  - Everything matches except M1. The 9 sections, the topic order (refs are mapped by index) and all code blocks are in sync.
- **Quiz:** the 144 ES and 144 EN questions match in order, `sec`, option count and `correct` index. The EN `secs` map covers the three Spanish section keys. Every marked answer was checked; the problems found are listed below.
- **WGSL:** the shader on the site was compiled with Chromium's WebGPU compiler (Tint) to confirm C1.
- **Glossary links:** every glossary `topic` title resolves to an existing topic. No match form is shared by two terms.

---

## Bug

### B1. Semaphore widget: switching the consumer order mid-run corrupts the state
**Where:**
- `src/app/components/detail/sem-detail.ts:496` (`toggleOrder`)
- `:539` and `:543` (`firstSem` / `secondSem`)
- `:589` (`advancePhase`)
- The toggle at `:178-179` is enabled at all times.

**What:** `firstSem` and `secondSem` read `wrongOrder()` again at every phase, so an agent that changed mode between phase 1 and phase 2 takes the wrong pair of semaphores.

**Failing case 1, wrong order → right order:**
1. A consumer is blocked in phase 1 on `mutex`. Switch to "right order".
2. When the mutex is released, `release` hands it to the consumer (`mutexOwner = C`).
3. `advancePhase` then asks for `secondSem` = `mutex` again. `tryAcquire` fails because the owner is not `null`, so the consumer queues on a mutex it owns. That is a self-deadlock.
4. The message then blames the wrong semaphore.

**Failing case 2, right order → wrong order:** a consumer blocked on `llenos` takes `llenos` twice and never takes the mutex. At the end of phase 3 it runs `release('mutex')` on a mutex it does not own. That breaks mutual exclusion and leaves `llenos` off by one.

**Fix:** latch the order per agent when it starts phase 1 (`a.order = wrongOrder()`). Otherwise disable the toggle while running, or reset on toggle.

### B2. Wait-for graph: the probe follows only the first outgoing edge and gives false "no deadlock" results
**Where:** `src/app/components/detail/waitgraph-detail.ts:479-491` (`launchProbe`)

**What:** the code is `this.edges().find((e) => e.from === cur)`. It follows a single edge, starts from `blockedProcs()[0]`, and stops after 12 hops.

**Failing case 1:**
- Edges: P1→R2 and the cycle R2→P2→R3→P3→R2.
- The origin is P1. The probe goes round the cycle without ever returning to P1, and the 12-hop cap cuts it off at P3.
- It then shows the `stopped` message (`:91-92`): "El probe llegó a **P3** y ahí se corta la cadena (nadie más está esperando). **No hay ciclo** → no hay deadlock."
- That is wrong on three counts: P3 is waiting, the graph has a cycle (drawn in red), and P1 is blocked behind it.

**Failing case 2:**
- Add P1→R2, with R2 free, first. Then add P1→R3, R3→P2, P2→R1 and R1→P1.
- The probe takes the first edge, P1→R2, stops at R2 and shows the same "No hay ciclo → no hay deadlock" message, although P1→R3→P2→R1→P1 is a cycle.

**Fix:** forward the probe along every outgoing edge, as edge chasing does. At minimum, follow the edge that leads back to the origin, or launch from a node that is on the detected cycle. Say "no cycle through Px" instead of "no deadlock".

### B3. Wait-for graph: a stale timeout disables "Launch probe" for good
**Where:** `src/app/components/detail/waitgraph-detail.ts:523`

**What:** `setTimeout(() => this.probe.set(null), 1200)` is never stored or cleared.

**Failing case:**
1. A probe finishes and `running` becomes false.
2. Launch a new probe within 1.2 s.
3. The old timeout sets `probe` to `null` mid-flight. `tick` returns on `if (!p) return;` without clearing `running`.
4. The button (`[disabled]="running() || ..."`) stays disabled until a preset or Clear.

**Fix:** keep the handle and clear it in `launchProbe`, the reset paths and `ngOnDestroy`. Alternatively, drive the fade-out from the rAF clock.

### B4. Barrier widget: the "leader" is chosen from cumulative waiting time
**Where:** `src/app/components/detail/barrier-detail.ts:338` and `:345`

**What:** `waited` accumulates over all phases and is never reset, but the leader is chosen as `min(waited)`, the one assumed to be "the last to arrive".

**Failing case:**
1. In phase 1, let the slowest thread (say H1) arrive last. It waits 0 s; the others pile up several seconds each.
2. Click H1 to speed it up, so it arrives *first* in phase 2 and waits there for about 1 s.
3. When the last thread reaches the barrier in phase 2, H1 still has the smallest cumulative `waited` (about 1 s, against several seconds for the others).
4. H1 gets the "LÍDER" chip and the message "El último en llegar fue H1", although it arrived first in that phase.

**Fix:** record the arrival order (or the arrival time) per phase, and reset it when the barrier opens.

### B5. Async widget: switching back to `sleep().await` while the timer blocks freezes the simulation
**Where:**
- `src/app/components/detail/async-detail.ts:406-407` (tick)
- `:363` (`toggleBlocking`)
- The toggle at `:166-167` is enabled at all times.

**What:** the IO segment of task 2 advances only when `cpu || isBlockingIo`. `isBlockingIo` depends on the *current* `blocking()` value.

**Failing case:**
1. Choose `thread::sleep` and press Play.
2. While `timer` (id 2) is in its IO segment, which in this mode runs on the thread, switch back to `sleep().await`.
3. The task's state is still `running` (not `pending`), so neither branch advances it. `currentId` stays 2 forever and the ready queue starves.
4. The log line `setAsync` ("devuelve Pending y libera el hilo") is shown although nothing is released.

**Fix:** when the mode switches back to async, move a running IO task of id 2 to `pending` and free the thread. Otherwise latch the mode per segment, or disable the toggle while playing.

### B6. Leader election (ring): if the initiator dies mid-election, the message circulates forever
**Where:** `src/app/components/detail/leader-detail.ts:745-788` (`deliver`)

**What:** the lap ends only on `to === starter` (ELECTION) or `next === starter` (COORD). Messages to a dead node are rerouted with `nextAlive`, which skips the dead starter.

**Failing case:**
1. In ring mode, start an election at N2.
2. Kill N2 while `E[...]` is travelling.
3. The ELECTION never reaches N2. Every node appends itself again and the list grows without bound.
4. `electing` stays `true`, so new elections are refused (`startElection` returns early).
5. The same happens if the starter dies during the COORDINATOR lap.

**Fix:** treat "my own id is already in the list" as the end of the lap, which is how the ring algorithm handles a lost initiator. Alternatively, have the next alive node adopt the lap when the starter is dead.

### B7. 2PC widget: killing a READY participant while COMMIT is in flight loses the COMMIT, and the banner still claims atomicity
**Where:**
- `src/app/components/detail/twophase-detail.ts:387-388`: the kill button is enabled once `phase` is `'done'`.
- `:830-833`: `deliver` marks the message lost.
- `:734` (`togglePart`)
- `:398-399` and `:77`: the result banner.

**Failing case:**
1. All participants vote YES and the coordinator sends COMMIT (`FLIGHT` = 900 ms).
2. Kill P2 before its COMMIT arrives. The COMMIT is marked lost.
3. The banner reads "COMMIT global: los 3 aplicaron los cambios (atomicidad preservada)" although P2 never committed.
4. After revival, P2 stays "READY · INCIERTO" forever: there is no recovery path where it asks the coordinator for the decision.
5. The same happens with ABORT.

**Fix:** implement participant recovery: a revived participant in `ready` asks the coordinator, which answers from its log. Base the banner on the participants' actual states, or show the banner only after all ACKs arrive.

### B8. Distributed mutex (centralized): reviving the coordinator duplicates a pending REQUEST and leaves a phantom lock holder
**Where:** `src/app/components/detail/distmutex-detail.ts:951-958` (`clickNode`, revive branch)

**What:** on revival, the coordinator re-sends a REQ for every client in `want`. It does not check whether that client's REQ is still in `this.pending`.

**Failing case (between two steps, or within one 1.1 s step while playing):**
1. N1 clicks "wants". `REQ(N1)` is pending.
2. Kill the coordinator, then revive it before the next step. `pending` now holds `REQ(N1)` twice.
3. The first REQ grants N1. The second REQ queues N1.
4. When N1 exits, the REL hands the lock to N1 again, but N1 is idle, so `GRANT` changes nothing (`:860`).
5. `holder` stays N1 forever. Every later REQ queues behind it, and nobody ever enters again.

**Fix:** on revival, drop the pending `REQ`s to node 0 before re-sending them, or have the coordinator ignore a REQ from a node that is already the holder or already queued.

### B9. Accessibility: core SVG interactions cannot be used with the keyboard
**Where:**
- `src/app/components/detail/petri-detail.ts:545` (places) and `:565` (firing transitions: the main interaction)
- `src/app/components/detail/reach-detail.ts:268` (transitions)
- `src/app/components/detail/waitgraph-detail.ts:204` (nodes: the main interaction)
- `src/app/components/detail/deadlock-detail.ts:193` (philosophers)

**What:** each of these is a `<g (click)>` with no `tabindex`, no `role` and no key handler, so these widgets cannot be operated with the keyboard or announced by a screen reader.

**Fix:** add `tabindex="0"`, `role="button"`, an `aria-label` and `(keydown.enter)` / `(keydown.space)` handlers. `mutex-detail.ts:192-201` already has the pattern.

### B10. Accessibility: the mutex widget's thread buttons are hidden from assistive technology
**Where:** `src/app/components/detail/mutex-detail.ts:158` and `:198`

**What:** the thread tokens are `role="button"` elements inside `<svg role="img">`. In ARIA, `img` has presentational children, so screen readers flatten the tokens into the image's label and the buttons are not exposed.

**Fix:** drop `role="img"` from that `<svg>` (use `role="group"` with the same `aria-label`), or move the controls out of it.

### B11. Accessibility: the GPU widget's pixel buttons have no accessible name
**Where:** `src/app/components/detail/gpu-detail.ts:103-112`

**What:** each pixel is an empty `<button class="px">`, so a screen reader announces a long run of unnamed "button"s.

**Fix:** add `[attr.aria-label]` (for example "pixel (x, y), workgroup n") and `aria-pressed` for the selected one. Otherwise make the grid a single labelled control.

---

## Content error

### C1. The WGSL shader on the site does not compile
**Where:** `src/app/data/content.ts:304` and `src/app/data/en/forkjoin.ts:126`

**Quote:**
```wgsl
result[xy] = gray | gray << 8 | gray << 16;
```

**What:** WGSL has no precedence between `|` and `<<`. Chromium's WGSL compiler (Tint) rejects the line with `error: mixing '|' and '<<' requires parenthesis`.

**Fix:**
```wgsl
result[xy] = gray | (gray << 8) | (gray << 16);
```
With the parentheses, the same module compiles without errors.

### C2. "No dead markings" is presented as "the net is live"
**Where:**
- `src/app/data/content.ts:730`: "Si no existe ninguno y siempre se puede seguir disparando, la red es viva."
- `src/app/data/en/petri.ts:39`
- `src/app/components/detail/reach-detail.ts:145` and `:182`: `${d === 0 ? ', la red es viva' : ''}`.

**What:** absence of dead markings means *deadlock-free*. Liveness is stronger: every transition must be fireable again from every reachable marking.

**Counterexample:** places `p1` (1 token) and `p2` (0 tokens).
- Transition `t1` takes the token from `p1` and puts it back, so it is always enabled and the graph has no dead marking.
- Transition `t2` needs a token in `p2`, which never gets one, so `t2` is dead.
- The net is deadlock-free but not live.

The three bundled nets happen to be live, but the inference shown to students is wrong.

**Fix:** say "no deadlock (no dead marking)". For a bounded net, liveness can be checked on the graph: every terminal strongly connected component must contain an edge for every transition. Otherwise drop the claim.

### C3. "Readers-writers needs an inhibitor arc" is overstated
**Where:**
- `src/app/data/content.ts:746-747`
- `src/app/data/en/petri.ts:55`
- `src/app/components/detail/quiz-detail.ts:798` (ES explanation) and `quiz-questions.en.ts:792`

**What:** with a known maximum of k readers, readers-writers is a standard *general* net with no inhibitor arc:
- a place `free` holds k tokens;
- a reader takes 1 token and returns it;
- a writer takes k tokens (an arc of weight k) and returns them.

Only an unbounded number of readers needs a zero test.

**Fix:** "with an unbounded number of readers, it needs a zero test (inhibitor arc); with at most k readers, an arc of weight k is enough".

### C4. "With monitors, forgetting a signal cannot cause a deadlock" is wrong
**Where:** `src/app/data/content.ts:638` and `src/app/data/en/sincro.ts:195`

**Quote:** "si en un semáforo te olvidás de hacer signal(S), podés entrar en deadlock. Con monitores eso no ocurre, porque el objeto mismo se encarga de sincronizar".

**What:** a monitor automates *mutual exclusion* only. Condition signalling is still manual.

**Failing case:** in the bounded buffer shown on the same page, remove `signalC(notEmpty)` from `append`. Every `take` that found the buffer empty then waits on `notEmpty` forever.

**Fix:** "with monitors you cannot forget to release the mutual exclusion (it is automatic); a missing signalC still leaves processes blocked".

### C5. `OnceLock` does not return a guard
**Where:** `src/app/data/content.ts:386` and `src/app/data/en/estado.ts:70`

**Quote:** "Mutex, RwLock y OnceLock ... Todos devuelven una guarda que libera el lock por RAII."

**What:** `OnceLock::get_or_init` returns `&T`. There is no guard and nothing to release.

**Fix:** limit the sentence to `Mutex` and `RwLock`, and describe `OnceLock` separately.

### C6. `Arc<T>` is stated to be `Send + Sync` unconditionally, and the `Rc` error is blamed on the borrow checker
**Where:**
- `src/app/data/content.ts:414` and `src/app/data/en/estado.ts:98`: "Es Send + Sync."
- `src/app/components/detail/arc-detail.ts:89` and `:131`: "implementa Send y Sync".
- `arc-detail.ts:97` and `:139`: "Rc<T> no implementa Send, así que el borrow checker impide moverlo".

**What:**
- `Arc<T>` is `Send`/`Sync` only when `T: Send + Sync`. For example, `Arc<RefCell<i32>>` is neither.
- The `Rc` rejection is a trait-bound error (E0277 on the `F: Send` bound of `thread::spawn`), not a borrow-checker error.
- Quiz #9 states the condition correctly ("Arc<T> sí lo es si T lo es"), so the site contradicts itself.

**Fix:** "is `Send + Sync` when `T: Send + Sync`" and "the compiler rejects it (the `Send` bound on `thread::spawn`)".

### C7. Barrier: "the leader is the last thread to arrive" is not what `std` guarantees
**Where:**
- `src/app/data/content.ts:650` and `src/app/data/en/sincro.ts:207`
- `src/app/components/detail/barrier-detail.ts:25`, `:53`, `:67` and `:95`
- Quiz: `quiz-detail.ts:594-596` and `quiz-questions.en.ts:588-590`. The marked answer is "el último que llegó"; "el primer hilo que llegó" is marked wrong.

**What:** the `Barrier::wait` docs say "A single (arbitrary) thread will receive a `BarrierWaitResult` that returns `true` from `is_leader()`". "Last to arrive" is the current implementation, not the contract, so the quiz marks as wrong an answer the docs allow.

**Fix:** "exactly one thread (arbitrary; in today's implementation, the last to arrive)". Reword the quiz to "how many threads get `is_leader() == true`?".

### C8. Thread stack size is understated by about 20x to 100x
**Where:**
- `src/app/data/content.ts:959` ("típicamente ~100 kB, en Linux desde 20 kB") and the table row at `:963` ("~20–100 KB por thread")
- `src/app/data/en/async.ts:16` and `:20`

**What:** `std::thread::spawn` reserves a 2 MiB stack by default (the `std::thread` docs: "currently 2 MiB on all Tier-1 platforms"), and the Linux main thread gets 8 MiB. Only the touched pages are committed, which is why the resident size is small.

**Fix:** "each thread reserves its own stack (2 MiB by default in Rust; only the pages it touches use physical memory)".

### C9. `flush()` on a `TcpStream` does not make sure every byte was written
**Where:** `src/app/components/detail/sockets-detail.ts:117` and `:144`

**Quote:** "En Rust, write se acompaña de flush(): previene que el programa continúe sin haber escrito todos los bytes".

**What:** `TcpStream` has no user-space buffer; its `flush` is a no-op. `write` may write only part of the buffer. `write_all` is what loops until every byte is written. `flush` only matters with a `BufWriter`.

**Fix:** "use `write_all` (a bare `write` can write only part of the buffer); `flush` matters if you wrap the stream in a `BufWriter`".

### C10. TCP close: the text says 4 messages, but the animation draws 3
**Where:** `src/app/components/detail/sockets-detail.ts:120` and `:147` (text) vs `:90-92` (arrows: `close`, `ACK + close`, `ACK`)

**What:** the step says "Por eso son 4 mensajes: close → ACK ← close ← ACK →", but the drawing merges the server's ACK and FIN into one arrow.

**Fix:** draw 4 arrows, or say "3 or 4 segments (the ACK and the FIN can travel together)".

### C11. Petri producer-consumer: a disabled transition is called "dead"
**Where:** `src/app/components/detail/petri-detail.ts:83` ("t2 muere", "t3 muere") and `:404` ("t2 is dead")

**What:** in Petri net terms, a *dead* transition can never fire again from any reachable marking. Here `t2` is only temporarily disabled; it fires again after a consume.

**Fix:** "t2 queda deshabilitada (el productor se bloquea)" / "t2 is disabled".

### C12. Petri "Banquero" preset: the description does not describe the banker's algorithm
**Where:** `src/app/components/detail/petri-detail.ts:240` and `:442`

**Quote:** "pedir todo junto = estado siempre seguro, sin deadlock".

**What:** granting the whole claim at once is *prevention* (it removes hold-and-wait). The banker's algorithm is *avoidance*: it grants partial requests only when the resulting state is safe.

**Fix:** describe the net as all-at-once allocation that prevents hold-and-wait, or model the safe-state check.

### C13. The glossary "Banker's algorithm" popover links to a topic that does not explain it
**Where:** `src/app/data/glossary.ts:656-669` (`topic: { slug: 'sincro', title: 'Los otros clásicos' }`). It is shown on `petri` topic 2 ("Banquero") in both languages.

**What:**
- The popover defines Dijkstra's banker's algorithm (safe states, maximum claims).
- Its "Explained in" link goes to "Los otros clásicos: barbero, fumadores y banquero". That topic's "problema del banquero" is a different exercise: an investor split across fork-join, `Arc<Mutex>` and two barriers.
- The banker's algorithm itself is not explained anywhere on the site.

**Fix:** remove `topic` and link an external reference with `url`, or add a short paragraph on the algorithm to that topic.

### C14. The ring election is labelled "Chang-Roberts", but the widget runs a different algorithm
**Where:** `src/app/components/detail/leader-detail.ts:91`, `:143` and `:182`

**What:** the widget runs a different algorithm from the one it names:
- The widget, like the content at `content.ts` (distribuidos topic 5), collects the list of every live id and then runs a second COORDINATOR lap. That is the LeLann/Tanenbaum ring algorithm.
- Chang-Roberts forwards only the largest id seen and drops smaller ones.

**Fix:** "anillo (como `ring.rs`: junta los ids vivos)", or call it the LeLann ring.

### C15. GPU: the whole workgroup does not share one program counter
**Where:** `src/app/data/content.ts:292` and `src/app/data/en/forkjoin.ts:114`

**Quote:** "Cada workgroup ... de forma equivalente a un lane SIMD: se puede pensar que todos sus threads comparten el program counter".

**What:** the threads that execute in lockstep are a warp/subgroup (32 threads, as the next bullet says). A workgroup can hold many warps, which can be at different PCs. Each thread is the analogue of a SIMD *lane*, not each workgroup.

**Fix:** "each thread is like a SIMD lane; the threads of one warp/subgroup (32) share the program counter".

### C16. "When Moore's law stopped" mixes up Moore and Dennard
**Where:** `src/app/data/content.ts:260` and `src/app/data/en/forkjoin.ts:82`

**What:** transistor counts kept growing; what ended around 2005 was Dennard scaling, i.e. clock frequency. The glossary entry `moores-law` (`glossary.ts`) already says it correctly.

**Fix:** "cuando la frecuencia dejó de subir (fin del escalado de Dennard), los transistores extra se usaron para ...".

### C17. Rayon `par_iter()` does not create one task per element
**Where:** `src/app/data/content.ts:249` and `src/app/data/en/forkjoin.ts:71`

**What:** Rayon splits the range adaptively into chunks, and the splitting is balanced with work stealing. A task per element would defeat the point made two topics later about splitting too finely.

**Fix:** "parte el rango en pedazos y los reparte con work stealing".

### C18. The "lock vs semaphore" table says a lock polls
**Where:** `src/app/data/content.ts:556` and `src/app/data/en/sincro.ts:113`

**Quote:** "El thread interesado **está preguntando** si se liberó el lock" vs. the semaphore, which "notifica".

**What:** that describes a spinlock. `std::sync::Mutex` (like OS mutexes) parks the waiting thread and the unlocker wakes it. The intro topic of the same site says a busy `lock()` moves the process to *blocked*.

**Fix:** drop the row, or say "a spinlock keeps asking; a blocking lock and a semaphore both sleep and are woken up".

### C19. Exam exercise pseudocode: `liberar_vencidas()` runs without the seat lock
**Where:** `src/app/data/content.ts:1421-1422` and `src/app/data/en/distribuidos.ts:347-348`

**What:** this is the same check-then-act race the exercise is about. Every other operation takes `write_lock(asiento)`, but the periodic cleanup reads and writes the seat without it.

**Failing case:**
1. The cleanup reads `RESERVADO, vence < ahora`.
2. `pagar` commits `VENDIDO`.
3. The cleanup writes `LIBRE`.
4. The sold seat can now be reserved and sold again (overbooking).

**Fix:**
```
liberar_vencidas():
  for each asiento:
    write_lock(asiento)
    if asiento.estado == RESERVADO and asiento.vence < ahora:
      asiento.estado = LIBRE
    unlock(asiento)
```

### C20. The glossary defines semaphore `signal` as "increment and wake", which contradicts the formal definition and the quiz
**Where:** `src/app/data/glossary.ts:569` and `:574`

**What:**
- The popover says: "signal (lo incrementa y despierta a alguien)".
- The formal definition in `sincro` topic 0 says signal wakes one blocked process *or*, if L is empty, increments V.
- Quiz #42 (`quiz-detail.ts:537`, `quiz-questions.en.ts:531`) marks "Se incrementa en 1 y además despierta a uno" as the **wrong** answer.
- The popover appears on the same pages as that question's topic.

**Fix:** "signal: si hay bloqueados despierta a uno; si no, incrementa".

---

## ES/EN mismatch

### M1. Semaphore invariant: the ES explanation is wrong, the EN one is right
**Where:** `src/app/data/content.ts:482` vs `src/app/data/en/sincro.ts:39`

**Quote:**
- ES: "S.V = k + #signal(S) − #wait(S): ... más las señales realizadas, **menos los bloqueos**."
- EN: "... plus the signals performed, **minus the waits**."

**What:** in Ben-Ari's invariant, `#wait(S)` counts *completed* waits. A wait that blocks does not decrement V. The glossary entry `invariant` (`glossary.ts`) already says "menos los waits completados".

**Fix:** "menos los wait completados".

---

## Nit

### N1. Work stealing: "they never collide" / "no hay conflicto"
**Where:**
- `src/app/components/detail/workstealing-detail.ts:107` and `:141`
- `src/app/data/content.ts:224` and `:229`
- `src/app/data/en/forkjoin.ts:46` and `:51`
- Quiz: `quiz-detail.ts:192` and `quiz-questions.en.ts:186`

**What:** owner and thief do race for the *last* element of a deque. Real deques (Chase-Lev) resolve it with a CAS, so the owner's pop also needs synchronization in that case.

**Fix:** "casi nunca se pisan: solo compiten por el último elemento, y eso se resuelve con una operación atómica".

### N2. Ricart-Agrawala wording
**Where:**
- `src/app/components/detail/ricart-detail.ts:51` and `:99`: "Empates: gana el timestamp menor". A tie in timestamps is broken by process id; the lower timestamp wins in general, not on ties.
- `ricart-detail.ts:85` and `:133`: "Regla 2 en acción" for the exit action. P0 deferred P2 under rule 3, and sending the deferred OKs on exit is not one of the three rules.
- Quiz `quiz-detail.ts:1320` and `quiz-questions.en.ts:1314`: "el otro le responde OK y encola su propio pedido". It is the *winner* that queues the loser's request; the loser just waits for OKs.

### N3. Philosophers with channels: "un canal de booleanos de 5 elementos" vs "saca del canal i e i+1"
**Where:** `src/app/data/content.ts:859` and `src/app/data/en/mensajes.ts:60`

**What:** the first phrase reads as one buffered channel; the second (and quiz #90: "cada tenedor es un canal") needs five channels, one per fork. Also, `i+1` should be `(i+1) mod 5`.

**Fix:** "un arreglo de 5 canales de booleanos, uno por tenedor".

### N4. Spanish typo "animaciónes"
**Where:** `src/app/pages/home.ts:16`

**Quote:** `` `${n} animación${n > 1 ? 'es' : ''}` ``

**What:** for `n > 1` this renders "animaciónes"; the plural is "animaciones".

**Fix:** `` n === 1 ? 'animación' : 'animaciones' ``.

### N5. The burger button does not expose its state
**Where:** `src/app/app.html:47`

**What:** the burger has an `aria-label` but no `aria-expanded` or `aria-controls`, so screen readers cannot tell whether the menu is open.

**Fix:** add `[attr.aria-expanded]="menuOpen()"` and `aria-controls` pointing to the sidebar `id`.

### N6. Search shows "No results" for a one-letter query
**Where:** `src/app/components/search.ts:136` vs `:296`

**What:** `hits()` returns `[]` when `raw.length < 2`, but the template shows "Sin resultados para **a**. Probá con menos palabras..." whenever `term().length > 0`.

**Fix:** use `term().trim().length >= 2` in the empty-state condition.

### N7. `npm test` is broken
**Where:** `package.json:9` (`"test": "ng test"`)

**What:** `angular.json` has no `test` target, so `npm test` fails with "Cannot determine project or target for command."

**Fix:** remove the script or add a test target.

### N8. `npm audit` reports two dev-only advisories
**What:**
- `browserslist <=4.28.6` (high)
- `baseline-browser-mapping <2.11.0` (moderate, GHSA-w5vr-8v7q-w6rv)

Both come in through the build tooling; `npm audit --omit=dev` reports 0. `npm audit fix` resolves them.
