import type { Section } from '../content';
import { Final, FinalesText, WORKED, answerWith, finalesTopics, part, parts, sub, topicLink as L } from '../finales-kit';
import { finalesDiagrams } from '../finales-diagrams';

/*
 * Solved finals, English version. Same shape as ../finales.ts: the same finals, the
 * same exercises, in the same order, so that links between them and the table of
 * repeated topics stay the same in both languages.
 */

const ans = answerWith('📖 In the summary:');

/** los diagramas (SVG), con los rótulos en este idioma */
const DG = finalesDiagrams('en');

/** summary topics the answers link to */
const R = {
  correcto: L('estado', 0, 'What does "correct" mean?'),
  race: L('estado', 1, 'Race condition'),
  sc: L('estado', 2, 'Critical section and its properties'),
  sem: L('sincro', 0, 'Semaphores'),
  prodcons: L('sincro', 1, 'Producer-consumer'),
  condvar: L('sincro', 3, 'Condition variables'),
  monitor: L('sincro', 4, 'Monitors'),
  coffman: L('sincro', 6, 'Deadlock and Coffman'),
  modelos: L('intro', 2, 'The concurrency models'),
  fj: L('forkjoin', 0, 'The fork-join model'),
  ws: L('forkjoin', 1, 'Work stealing'),
  petri: L('petri', 0, 'Petri nets (with simulator)'),
  grafo: L('petri', 1, 'Reachability graph'),
  inhib: L('petri', 2, 'Lab models: inhibitor arc'),
  carga: L('finales', WORKED.carga, 'Solved exercise: charging station'),
  mensajes: L('mensajes', 0, 'Classifying communication'),
  mpsc: L('mensajes', 1, 'Channels'),
  actores: L('mensajes', 3, 'Actor model'),
  actix: L('mensajes', 4, 'Actix'),
  asyncT: L('async', 0, 'Async vs threads'),
  executor: L('async', 4, 'Executors'),
  largos: L('async', 5, 'Long computations'),
  dist: L('distribuidos', 3, 'What changes when distributing'),
  sockets: L('distribuidos', 4, 'Sockets and the OSI model'),
  lamport: L('distribuidos', 5, 'Lamport clocks'),
  em: L('distribuidos', 6, 'Distributed mutual exclusion'),
  ricart: L('distribuidos', 7, 'Ricart-Agrawala'),
  eleccion: L('distribuidos', 8, 'Leader election'),
  acid: L('distribuidos', 9, 'Transactions: ACID'),
  impl: L('distribuidos', 10, 'Private workspace and write-ahead log'),
  twopl: L('distribuidos', 11, '2PL'),
  occ: L('distribuidos', 12, 'Optimistic and timestamps'),
  elegir: L('distribuidos', 13, 'Which one to choose'),
  twopc: L('distribuidos', 14, 'Two-phase commit'),
  pasajes: L('finales', WORKED.pasajes, 'Solved exercise: plane tickets'),
  dl: L('distribuidos', 15, 'Distributed deadlock'),
  waitdie: L('distribuidos', 16, 'Wait-die and wound-wait'),
  entidades: L('distribuidos', 0, 'Entities and behaviour'),
  axiomas: L('distribuidos', 1, 'Axioms, restrictions and complexity'),
  eventos: L('distribuidos', 2, 'Time, events and knowledge'),
};

/* ================================================================ */
/* Answer bank                                                      */
/* ================================================================ */

const A = {
  /* ---------- Critical section and correctness ---------- */
  scDef: part(
    `<p>N processes each run an <strong>infinite loop</strong>. Part of that code accesses a shared resource: the <strong>critical section</strong> (CS). The problem is to design a <strong>pre-protocol</strong> (what runs to get in) and a <strong>post-protocol</strong> (what runs on the way out) that make the resource be used in an orderly way, without race conditions.</p>
<p><strong>Model program:</strong></p>
<span class="rust">loop
    non-critical section
    pre-protocol
    critical section
    post-protocol
end loop</span>
<p><strong>Assumptions of the model:</strong></p>
<ul>
<li>The CS <strong>makes progress</strong>: a process that gets in eventually gets out.</li>
<li>The non-critical section does <strong>not</strong> need to progress: a process may terminate there or loop forever without affecting the others.</li>
<li>Nothing is assumed about the relative speed of the processes: the protocol must work under <strong>any interleaving</strong>.</li>
<li>The protocol's variables are only used in the pre- and post-protocol.</li>
</ul>
<p><strong>Correctness specifications</strong> (the three properties):</p>
<ul>
<li><strong>Mutual exclusion</strong>: two processes are never in their CS at the same time. <em>(safety)</em></li>
<li><strong>Freedom from deadlock</strong>: if several processes try to get in, one of them succeeds. <em>(safety)</em></li>
<li><strong>Freedom from starvation</strong>: if a process tries to get in, it eventually succeeds. <em>(liveness)</em></li>
</ul>
<span class="warn">The course classifies freedom from deadlock as <strong>safety</strong>: a deadlock happens at a concrete instant (the state in which everybody is waiting for everybody). Starvation is <strong>liveness</strong>: it only shows up in an infinite execution.</span>`,
    R.sc,
    R.correcto,
  ),

  scImportancia: part(
    `<p>Correctness criteria are the protocol's <strong>specification</strong>: without them, "it works" means nothing. They matter because:</p>
<ul>
<li><strong>Testing is not enough.</strong> A concurrent program is non-deterministic: the same code produces different interleavings on every run, and a bug may show up once in a million. A thousand successful runs prove nothing; you have to <strong>reason about every interleaving</strong>, and for that you need to know what to prove.</li>
<li><strong>They say what to prove and how.</strong> A safety property is proved with an <strong>invariant</strong> that holds in every state (for example <span class="formula">#processes in CS ≤ 1</span>, or <span class="formula">S.V ≥ 0</span> for a semaphore) and refuted with a finite counterexample. A liveness property forces you to reason about infinite executions.</li>
<li><strong>Both families are needed.</strong> A program that lets nobody in satisfies mutual exclusion trivially: liveness is what demands progress. And one that always lets the same processes in makes progress but starves another one.</li>
<li><strong>They let you compare solutions.</strong> Two protocols that "work" differ in which properties they guarantee: a plain lock gives mutual exclusion and freedom from deadlock but may starve; one with a FIFO queue also prevents starvation.</li>
</ul>`,
    R.correcto,
    R.sc,
  ),

  safetyLiveness: part(
    `<p>The correctness properties of a concurrent program come in two kinds:</p>
<ul>
<li><strong>Safety</strong> ("nothing bad ever happens"): must hold <strong>in every state</strong> of every execution. If it is violated, you can point at the <strong>concrete instant</strong> it broke: a finite prefix of the execution is a counterexample.
<ul>
<li><strong>Mutual exclusion</strong>: two processes are never in the critical section at once.</li>
<li><strong>Freedom from deadlock</strong>: the system never reaches a state where processes wait for each other forever.</li>
</ul></li>
<li><strong>Liveness</strong> ("something good eventually happens"): guarantees that the system <strong>makes progress</strong>. It is only violated by an <strong>infinite</strong> execution: you can never say "it broke here", only "it never happened".
<ul>
<li><strong>Freedom from starvation</strong>: if a process wants to get in, it eventually does.</li>
<li><strong>Fairness</strong>: if an instruction is always enabled, it is eventually executed; no process is postponed forever.</li>
</ul></li>
</ul>
<span class="tip">You need both: a program that does nothing satisfies every safety property. Liveness is what forces it to move.</span>`,
    R.correcto,
    R.sc,
  ),

  problemas: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>What it is</th><th>What it breaks</th><th>How to avoid it</th></tr>
<tr><td><strong>Busy waiting</strong></td><td>Waiting by spinning in a loop that keeps checking a condition (active waiting).</td><td>Not a correctness bug but an <strong>efficiency</strong> one: it burns CPU that the process being waited for could use. Only reasonable for very short waits (spinlock).</td><td>Block the process: semaphores, condition variables, monitors.</td></tr>
<tr><td><strong>Race condition</strong></td><td>Several processes access shared state without synchronization and the result depends on the interleaving (two <code>x = x + 1</code> that lose an increment).</td><td><strong>Mutual exclusion</strong> (safety): corrupted data, intermittent bugs.</td><td>Protect the critical section (mutex, semaphore, atomics) or don't share (messages).</td></tr>
<tr><td><strong>Deadlock</strong></td><td>A set of processes where each one waits for a resource held by another one in the set.</td><td><strong>Freedom from deadlock</strong> (safety): those processes never move again.</td><td>Break a Coffman condition (global lock order), prevent (wait-die, wound-wait) or detect and abort.</td></tr>
<tr><td><strong>Starvation</strong></td><td>A process is postponed forever even though the system as a whole makes progress.</td><td><strong>Freedom from starvation</strong> (liveness) and fairness.</td><td>FIFO queues, priority by age, bounded waiting.</td></tr>
</table></div>
<p><strong>Comparison:</strong></p>
<ul>
<li>A <strong>race condition</strong> comes from <em>missing</em> synchronization; <strong>deadlock</strong> and <strong>starvation</strong> come from synchronization <em>used badly</em>.</li>
<li>In a deadlock <strong>nobody in the group moves</strong> and the processes are blocked (no CPU used); with starvation <strong>the system moves</strong> but one process doesn't.</li>
<li>A deadlock can be <strong>pointed at in an instant</strong> (everyone waiting for everyone); starvation only shows in an infinite execution.</li>
<li>Busy waiting breaks no property on its own, but on a single core with fixed priorities it can freeze everything: the spinning process doesn't let the one holding the resource run and release it.</li>
</ul>`,
    R.correcto,
    R.race,
    R.coffman,
  ),

  /* ---------- Semaphores and monitors ---------- */
  sem: part(
    `<p>A <strong>semaphore</strong> (Dijkstra) is a data type with two fields:</p>
<ul>
<li><strong>V</strong>: a <strong>non-negative</strong> integer counter, initialized to k ≥ 0 (the number of resources).</li>
<li><strong>L</strong>: a <strong>set</strong> of blocked processes, initially empty.</li>
</ul>
<p>And two <strong>atomic</strong> operations (guaranteed by the operating system):</p>
<span class="rust">wait(S):     // p(S): ask for a resource
    if S.V &gt; 0
        S.V := S.V - 1
    else
        S.L := S.L ∪ {p}
        p.state := blocked

signal(S):   // v(S): give a resource back
    if S.L = ∅
        S.V := S.V + 1
    else
        let q ∈ S.L (any)
        S.L := S.L - {q}
        q.state := ready</span>
<ul>
<li>A blocked process <strong>uses no CPU</strong> (no busy waiting): it stays in L until a signal wakes it up.</li>
<li>When signal wakes q up it <strong>does not increment V</strong>: the resource is handed over directly.</li>
<li>signal wakes up an <strong>arbitrary</strong> process: with L as a set there may be starvation; if L is a FIFO queue (a "strong" semaphore), there isn't.</li>
</ul>
<p><strong>Invariants</strong> (always true, used to prove properties):</p>
<ul>
<li><span class="formula">S.V ≥ 0</span></li>
<li><span class="formula">S.V = k + #signal(S) − #wait(S)</span>, counting completed waits.</li>
</ul>
<p><strong>Kinds:</strong> a <strong>binary</strong> semaphore only takes 0 or 1 (initialized to 1 it works as a mutex, although it has no owner: anyone can signal); a <strong>general</strong> or counting one, initialized to N, limits a resource to N simultaneous users. Initialized to 0 it orders events: B waits until A signals.</p>
<p><strong>Example, mutual exclusion:</strong> with <code>S.V = 1</code>, each process does <code>wait(S); CS; signal(S)</code>. By the invariant, <span class="formula">#processes in CS = 1 − S.V ≤ 1</span>.</p>
<p>In Rust (crate <code>std-semaphore</code>): <code>Semaphore::new(k)</code>, <code>acquire()</code> is wait, <code>release()</code> is signal, and <code>access()</code> returns an RAII guard that signals when it leaves scope.</p>`,
    R.sem,
  ),

  semUso: part(
    `<p><strong>A database connection pool.</strong> A server handles hundreds of concurrent requests, but the database accepts <strong>10 connections</strong> at a time. With a semaphore initialized to 10:</p>
<span class="rust">connections := Semaphore(10)

handle(request):
    wait(connections)      // if 10 are in use, block
    c := take a free connection from the pool
    query(c)
    return c to the pool
    signal(connections)    // wake up one that was waiting</span>
<p><strong>Why a semaphore:</strong> the problem is exactly <strong>counting identical resources</strong>. A mutex lets one through at a time (wasting 9 connections); a monitor would work, but it builds by hand what the semaphore already has (a counter and a wait queue). Waiters block without busy waiting, and the invariant <span class="formula">in use = 10 − V ≤ 10</span> guarantees the limit is never exceeded.</p>
<p>Careful: the semaphore counts connections but does not protect the pool's data structure; "take a free connection" needs its own mutex. Other typical cases: a parking lot with N spaces, limiting simultaneous downloads, the bounded-buffer producer-consumer.</p>`,
    R.sem,
    R.monitor,
  ),

  monitorQue: part(
    `<p>A <strong>monitor</strong> is a high-level construct that <strong>encapsulates</strong> shared state together with its synchronization. It has:</p>
<ul>
<li><strong>Internal variables</strong>, accessible only from inside.</li>
<li><strong>Procedures</strong> (its public interface) that operate on those variables. They run in <strong>automatic mutual exclusion</strong>: at most one process is active inside the monitor.</li>
<li><strong>Condition variables</strong> to wait until something is true, each with a FIFO queue of blocked processes:
<ul>
<li><code>waitC(cond)</code>: <strong>always</strong> blocks the process, puts it at the end of <code>cond</code>'s queue and releases the monitor.</li>
<li><code>signalC(cond)</code>: wakes up the first process in the queue; if the queue is empty it <strong>does nothing</strong>.</li>
<li><code>emptyC(cond)</code>: tells whether the queue is empty.</li>
</ul></li>
<li>An <strong>initialization</strong> routine for the variables.</li>
</ul>
<p>Rust has no monitors in the language: you build one with a <code>Mutex</code> that guards the state and one or more <code>Condvar</code>s.</p>`,
    R.monitor,
    R.condvar,
  ),

  monitorVsSem: part(
    `<p><strong>Similarities:</strong> both solve mutual exclusion and condition synchronization; both <strong>block</strong> the waiter, without busy waiting; their operations are atomic; and they have the <strong>same expressive power</strong> (each can be implemented with the other).</p>
<div class="tablewrap"><table>
<tr><th>Semaphore</th><th>Monitor</th></tr>
<tr><td><code>wait</code> may or may not block (depends on V)</td><td><code>waitC</code> <strong>always</strong> blocks</td></tr>
<tr><td><code>signal</code> always has an effect: if nobody waits, it increments V</td><td><code>signalC</code> with nobody waiting <strong>is lost</strong>: the condition holds no value</td></tr>
<tr><td><code>signal</code> wakes up an <strong>arbitrary</strong> process</td><td><code>signalC</code> wakes up the <strong>head of the queue</strong> (FIFO)</td></tr>
<tr><td>The woken process can go on right away</td><td>The woken process waits until the signaller <strong>leaves the monitor</strong></td></tr>
<tr><td>The programmer builds mutual exclusion, with waits and signals spread across the code</td><td>Mutual exclusion is <strong>automatic</strong> and everything is encapsulated in one place</td></tr>
</table></div>`,
    R.monitor,
  ),

  monitorBuffer: part(
    `<p><strong>The bounded buffer with several producers and consumers.</strong> There are two different conditions on the same state (full, empty), and the buffer also needs mutual exclusion:</p>
<span class="rust">monitor Buffer
  buf: queue of N slots
  notFull, notEmpty: condition

  operation append(d)
    while buf full: waitC(notFull)
    add d to buf
    signalC(notEmpty)

  operation take()
    while buf empty: waitC(notEmpty)
    d := remove from buf
    signalC(notFull)
    return d</span>
<p><strong>Justification:</strong> with semaphores you need three (notFull = N, notEmpty = 0, mutex = 1) and every producer and consumer must do the waits <strong>in the right order</strong>: if one does <code>wait(mutex)</code> before <code>wait(notFull)</code> with the buffer full, it blocks holding the mutex and nobody can consume: deadlock. With the monitor that logic lives in one place and callers only call <code>append</code> and <code>take</code>: they can't get the order wrong or forget to release mutual exclusion.</p>`,
    R.monitor,
    R.prodcons,
  ),

  /* ---------- Fork-join ---------- */
  fjCond: part(
    `<p>To apply fork-join, the problem must satisfy:</p>
<ul>
<li>It can be <strong>split into subtasks</strong>.</li>
<li>The subtasks' results can be <strong>joined</strong> into the total result.</li>
<li>It can be solved <strong>recursively</strong> (divide &amp; conquer).</li>
<li>Each subtask is <strong>independent</strong>: it has all its data before it starts and needs nothing from other tasks while it runs.</li>
</ul>
<p>It also helps if each subtask has much more work than the cost of splitting and joining; otherwise the overhead eats the gain.</p>`,
    R.fj,
  ),

  forkjoin: part(
    `${sub('Fork-join')}
<p>A <strong>data parallelism</strong> model: a task is <strong>split</strong> (fork) into subtasks solved in parallel, and their results are <strong>combined</strong> (join) into the total result. It is applied recursively: the execution graph is a tree. Examples: mergesort (each half in a thread; the merge is the join) or counting words in a file by chunks and adding up the counts.</p>
<p>Advantage: the subtasks are independent, so they <strong>don't need to synchronize with each other</strong> (the join is the only synchronization point) and the result is <strong>deterministic</strong>. Disadvantages: it only fits problems that split this way; the join waits for the slowest subtask; splitting and joining has a cost.</p>
${sub('Work stealing')}
<p>A <strong>scheduling</strong> algorithm that distributes subtasks among the pool's threads:</p>
<ul>
<li>Each thread has its own <strong>deque</strong> (double-ended queue).</li>
<li>It pushes the subtasks it creates at the <strong>end</strong> of its deque, and takes work from the <strong>end</strong> (LIFO).</li>
<li>If its deque is empty, it <strong>steals</strong> from the <strong>front</strong> of another thread's deque, picked at random.</li>
</ul>
${sub('Why not a single task queue?')}
<ul>
<li><strong>Contention:</strong> with a shared queue, every thread locks it on every push and pop; it becomes a bottleneck and threads spend more time waiting for the lock than working. With one deque per thread, each works on its own and only synchronizes when stealing.</li>
<li><strong>They rarely collide:</strong> the owner takes from the end and the thief from the front; they only compete when one element is left, which is settled with an atomic operation (CAS).</li>
<li><strong>Cache locality:</strong> the owner keeps working on the subtasks it just created, whose data is in its core's cache.</li>
<li><strong>Steal rarely, steal big:</strong> the front of the deque holds the oldest tasks, which in divide &amp; conquer are the biggest; the thief takes a lot of work and won't need to steal again for a while.</li>
<li><strong>Dynamic balancing:</strong> compared with a fixed split into N parts, whoever finishes first helps whoever is behind.</li>
</ul>`,
    R.fj,
    R.ws,
  ),

  /* ---------- Models ---------- */
  modelos: part(
    `<div class="tablewrap"><table>
<tr><th>Model</th><th>How it works</th><th>Advantages</th><th>Disadvantages</th><th>Use cases</th></tr>
<tr><td><strong>Shared mutable state</strong> (mutual exclusion)</td><td>Threads read and write the same memory, protected with locks, semaphores or atomics.</td><td>Direct, fast access to the data, without copying; natural on one machine.</td><td>Race conditions, deadlocks, starvation; hard to reason about and test; locks serialize and limit scaling.</td><td>A shared cache or counter; a structure many threads read (<code>RwLock</code> if it's mostly reads).</td></tr>
<tr><td><strong>Fork-join</strong></td><td>Work is split into independent subtasks that run in parallel, and the results are joined.</td><td>No races and no synchronization between subtasks; deterministic; near-linear speedup; work stealing balances the load.</td><td>Only for problems that split into independent tasks; the join waits for the slowest.</td><td>Batch data processing: sorting, processing thousands of images, MapReduce (Rayon).</td></tr>
<tr><td><strong>Message passing</strong> (channels)</td><td>No shared memory: threads send each other data over channels, which transfer ownership.</td><td>No data races (each value has one owner); decouples producers and consumers; extends to distributed systems (sockets).</td><td>Moving or copying data costs; deadlock if two wait to receive from each other; global state is spread out.</td><td>Staged pipelines (read → parse → process), producer-consumer, workers that receive jobs.</td></tr>
<tr><td><strong>Actors</strong></td><td>Each actor has private state and a mailbox; it handles one message at a time and only communicates through asynchronous messages.</td><td>No locks (the mailbox serializes); scales and distributes; fault tolerance through supervision.</td><td>Hard to debug; no global order; messaging overhead; a blocking handler stalls its Arbiter.</td><td>Many independent entities with their own state: chats, online games, order systems.</td></tr>
</table></div>
<p><strong>Choosing:</strong> if the problem splits into independent pieces, fork-join; if there are stages or producers and consumers, messages; if there are many entities with their own state talking to each other (maybe on several machines), actors; shared state is for small, heavily read structures where copying would be expensive.</p>`,
    R.modelos,
    R.fj,
    R.mensajes,
    R.actores,
  ),

  /* ---------- Async ---------- */
  asyncQue: part(
    `<p>A concurrency model in which many lightweight <strong>tasks</strong> share <strong>a few</strong> operating-system <strong>threads</strong>. An <code>async</code> function returns a <strong>future</strong>: a state machine that advances every time the <strong>executor</strong> polls it. When the task has to wait for I/O (network, disk, a timer) it does <code>.await</code>: instead of blocking the thread it <strong>yields</strong>, and the executor runs another task. When the event arrives, a <code>Waker</code> signals it and the task goes back to the ready queue.</p>
<ul>
<li>It is <strong>cooperative multitasking</strong>: tasks only switch at an <code>.await</code>; nobody preempts them.</li>
<li>Rust ships no runtime: you use one such as <strong>Tokio</strong>. Futures are lazy: they do nothing until someone polls them.</li>
<li>It targets <strong>concurrency</strong> (many things waiting at once), not compute parallelism.</li>
</ul>`,
    R.asyncT,
    R.executor,
  ),

  asyncVsThreads: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Async (tasks)</th><th>OS threads</th></tr>
<tr><td>Who schedules</td><td>The executor, in user space</td><td>The operating system</td></tr>
<tr><td>Task switching</td><td><strong>Cooperative</strong>: only at an <code>.await</code></td><td><strong>Preemptive</strong>: the OS can switch at any moment</td></tr>
<tr><td>Cost of each</td><td>The state machine: bytes or a few KB</td><td>Its own stack (MBs reserved) and kernel structures</td></tr>
<tr><td>Context switch</td><td>Cheap, no kernel involved</td><td>Expensive: registers, stack, kernel mode</td></tr>
<tr><td>Scales to</td><td>Hundreds of thousands of tasks</td><td>Thousands of threads</td></tr>
<tr><td>If one blocks</td><td>A blocking call or a long computation <strong>freezes the executor</strong> and all its tasks</td><td>Only that thread blocks</td></tr>
<tr><td>CPU parallelism</td><td>Adds nothing</td><td>Yes: one thread per core</td></tr>
<tr><td>Complexity</td><td>Futures, <code>Pin</code>, <code>'static</code>, async functions everywhere, a runtime</td><td>Sequential code per thread, but shared state needs synchronization</td></tr>
</table></div>
<p><strong>Async:</strong> scales to a huge number of connections with little memory and cheap switches; but a task that never reaches an <code>.await</code> stalls the others, it doesn't help CPU-bound work, and it is harder to write and debug.</p>
<p><strong>Threads:</strong> real parallelism; the OS guarantees everyone progresses even if one blocks; straightforward code. But each thread is heavy (memory, creation, context switches), so they don't scale to tens of thousands, and they share state that must be protected.</p>`,
    R.asyncT,
  ),

  asyncUsos: part(
    `<ul>
<li><strong>Async: a web server or an API</strong> with thousands of simultaneous connections, where each request spends almost all its time <strong>waiting for I/O</strong> (the database, another service, the network). One thread per connection exhausts memory and the scheduler; with tasks, a few threads serve them all while they wait.</li>
<li><strong>Threads: CPU-intensive processing</strong>, such as video compression, image processing or a numerical computation. The limit is the processor, not waiting: one thread per core uses every core in parallel (for example with Rayon). Async would gain nothing and would also stall the executor.</li>
</ul>
<p>They are combined: in an async server, heavy computation is sent to a separate pool (<code>spawn_blocking</code>) so it doesn't freeze the executor.</p>`,
    R.asyncT,
    R.largos,
  ),

  /* ---------- Actors ---------- */
  actoresMotivacion: part(
    `<p>Programming with shared state and locks scales badly: race conditions when a lock is missing, deadlocks when locks are taken in different orders, locks that don't compose, threads that spend more time waiting than working, and none of it works across machines, where there is no shared memory. The <strong>actor model</strong> removes shared state: each actor exclusively owns its state, and the only way to interact is to <strong>send it messages</strong>. Since an actor handles <strong>one message at a time</strong>, its state needs no locks. And since everything goes through messages to an address, it doesn't matter whether the other actor is on the same thread, another core or another machine (location transparency). It adds <strong>fault tolerance</strong>: if an actor fails, its supervisor restarts it ("let it crash").</p>`,
    R.actores,
  ),

  actoresCaract: part(
    `<ul>
<li><strong>Private state</strong>: nobody else reads or writes it.</li>
<li><strong>Address</strong>: the actor's "name"; you need it to send the actor a message.</li>
<li><strong>Mailbox</strong>: incoming messages are queued (FIFO) and handled <strong>one at a time</strong>. That is an implicit mutex: two messages never modify the state at once.</li>
<li><strong>Behaviour</strong>: how it reacts to each message type (in Actix, one <code>Handler</code> per message type).</li>
<li><strong>Asynchronous communication</strong> with <strong>immutable</strong> messages: sending doesn't block the sender, and the receiver can't modify what the sender sent.</li>
<li>On each message, an actor can only: <strong>send messages</strong> to actors whose address it knows, <strong>create new actors</strong> (its children, which it supervises) and <strong>change its state</strong>, that is, decide how it will handle the next message.</li>
<li>They are <strong>lightweight</strong>: you can have thousands, unlike threads.</li>
</ul>`,
    R.actores,
  ),

  arbiter: part(
    `<p>In Actix, an <strong>Arbiter</strong> is <strong>an operating-system thread with its own event loop</strong> (a futures executor). Actors don't get a thread each: they <strong>live inside an Arbiter</strong>, which runs their handlers and their asynchronous tasks (futures, timers, message delivery).</p>
<ul>
<li>When the system starts, the <strong>System Arbiter</strong> is created; a plain <code>.start()</code> puts the actor in the Arbiter it is called from (in <code>main</code>, the System Arbiter).</li>
<li><code>Arbiter::new()</code> creates another thread with its own event loop, to spread actors across cores.</li>
<li><code>SyncArbiter::start(n, …)</code> creates a pool of n threads for synchronous actors, meant for blocking or CPU-bound work.</li>
</ul>
<p><strong>What it's for:</strong> deciding <strong>which thread each actor runs on</strong>. Actors on the same Arbiter are concurrent but not parallel; to use several cores you spread them over several Arbiters. Since the event loop is cooperative, a handler that blocks stalls every actor on that Arbiter.</p>`,
    R.actix,
  ),

  contexto: part(
    `<p>Each actor runs inside a <strong>context</strong> (<code>Context&lt;A&gt;</code>), which Actix passes to every handler and lifecycle method. It is the actor's <strong>execution environment</strong>: it manages its mailbox and its lifecycle state. Through <code>ctx</code> the actor can:</p>
<ul>
<li>Get its own address (<code>ctx.address()</code>) to hand to others.</li>
<li>Stop itself (<code>ctx.stop()</code>).</li>
<li>Schedule tasks and timers: <code>ctx.run_later</code>, <code>ctx.run_interval</code>, <code>ctx.spawn</code> (for example, a timeout).</li>
<li>Set its mailbox capacity.</li>
</ul>`,
    R.actix,
  ),

  cicloVida: part(
    `<div class="tablewrap"><table>
<tr><th>State</th><th>What happens</th></tr>
<tr><td><strong>Started</strong></td><td>The actor was just started (with <code>.start()</code>, inside an Arbiter). <code>started(&amp;mut self, ctx)</code> is called, where you can initialize something, such as scheduling a timer. From here on the context is available.</td></tr>
<tr><td><strong>Running</strong></td><td>The normal state: it handles the messages in its mailbox, one at a time. It can stay here indefinitely.</td></tr>
<tr><td><strong>Stopping</strong></td><td><code>ctx.stop()</code> was called, or no other actor holds its address, or its context has nothing left to do. <code>stopping()</code> is called, and it can return <code>Running::Continue</code> to avoid stopping.</td></tr>
<tr><td><strong>Stopped</strong></td><td>It no longer handles messages. <code>stopped()</code> is called and the actor is dropped.</td></tr>
</table></div>
<p>To create one: a struct, <code>impl Actor</code>, a message type with <code>impl Message</code>, an <code>impl Handler&lt;Msg&gt;</code>, and start it with <code>.start()</code>, which returns its address.</p>`,
    R.actix,
  ),

  /* ---------- Petri ---------- */
  petriDef: part(
    `<p>A <strong>Petri net</strong> is a mathematical and graphical tool to <strong>model and verify</strong> concurrent and distributed systems. It is a <strong>bipartite</strong> directed graph: <strong>places</strong> (circles) are states or conditions, <strong>transitions</strong> (bars) are events, and <strong>arcs</strong> always join a place to a transition or vice versa. The <strong>tokens</strong> in the places make up the <strong>marking</strong> <span class="formula">M : P → ℕ₀</span>, which is the system's state. A transition is <strong>enabled</strong> if its input places hold enough tokens; when it <strong>fires</strong>, atomically, it consumes from its inputs and produces in its outputs. If several are enabled, any of them may fire: that is how non-determinism is modelled.</p>
<ul>
<li><strong>Ordinary net</strong>: <span class="formula">PN = (T, P, A)</span>, with every arc of <strong>weight 1</strong>: each firing consumes one token from each input place and produces one in each output place.</li>
<li><strong>General net</strong>: <span class="formula">PN = (T, P, A, W, M₀)</span>, with a <strong>weight</strong> function <span class="formula">W : A → ℕ</span>. The transition is enabled if <span class="formula">M(p) ≥ W(p,t)</span> on each input, and firing moves as many tokens as the weight says.</li>
</ul>
<p><strong>The difference</strong> is the weights: a general net can consume or produce several tokens in one atomic firing (for example, "the truck restocks 3 bikes" or "the writer takes all k reading slots"). An ordinary net can't take several tokens from a place in a single event.</p>`,
    R.petri,
  ),

  petriIO: part(
    `<p>The input and output functions are another way to describe the arcs: each transition is associated with its places, and the net is written <span class="formula">PN = (P, T, I, O)</span>.</p>
<ul>
<li><strong>Input function</strong> <span class="formula">I : T → P<sup>∞</sup></span>: <code>I(t)</code> are t's input places, the ones with an arc into t. They are its <strong>preconditions</strong>.</li>
<li><strong>Output function</strong> <span class="formula">O : T → P<sup>∞</sup></span>: <code>O(t)</code> are t's output places. They are its <strong>postconditions</strong>.</li>
<li>In an ordinary net they are sets; in a general net they are <strong>multisets</strong>, and the multiplicity <span class="formula">#(p, I(t))</span> is the arc's weight.</li>
</ul>
<p>They define <strong>firing</strong>: t is enabled if <span class="formula">M(p) ≥ #(p, I(t))</span> for every p, and firing gives <span class="formula">M'(p) = M(p) − #(p, I(t)) + #(p, O(t))</span>. Example, in the client-server net: <span class="formula">I(t2) = {p1}</span>, <span class="formula">O(t2) = {p2, p4}</span>; <span class="formula">I(t3) = {p2, p5}</span>, <span class="formula">O(t3) = {p3}</span>.</p>`,
    R.petri,
  ),

  grafo: part(
    `<p>A net's <strong>reachability graph</strong> is a directed graph whose <strong>nodes are the markings reachable</strong> from M₀ and whose <strong>arcs are firings</strong>: there is an arc M → M' labelled t if firing t in M leads to M'. It is built with a traversal (BFS) from M₀, firing every enabled transition in each new marking.</p>
<p>It is used to <strong>verify</strong> the net by going through all its possible states:</p>
<ul>
<li><strong>Reachability</strong>: can a forbidden state be reached, such as two processes in the CS?</li>
<li><strong>Deadlock</strong>: a marking with no outgoing arcs is a dead state.</li>
<li><strong>Boundedness</strong>: if no place exceeds k tokens, the net is k-bounded (safe if k = 1). If it is unbounded the graph is infinite and the coverability tree is used instead.</li>
<li><strong>Liveness</strong> and <strong>reversibility</strong>: whether every transition can fire again, and whether M₀ can always be reached again.</li>
</ul>
<p><strong>Example: mutual exclusion between A and B</strong> (the simulator's "Mutex" preset). Markings <span class="formula">(P0 A outside, P1 B outside, P2 lock free, P3 A in CS, P4 B in CS)</span>; T0 A enters, T2 A leaves, T1 B enters, T3 B leaves.</p>
${DG.grafoMutex}
<p>There are only <strong>3 markings</strong>. None has P3 and P4 marked at once: <strong>mutual exclusion is proved</strong>. None is dead: <strong>no deadlock</strong>. What the graph doesn't guarantee is fairness: in M0 both T0 and T1 are enabled, and nothing prevents always choosing T0 (B starves).</p>`,
    R.grafo,
  ),

  prodCons: part(
    `<p>A producer and a consumer share a buffer with <strong>N</strong> slots. It is the net of the simulator's <strong>"Bounded prod-cons"</strong> preset, which draws it (with N = 3).</p>
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>p1</code></td><td>Producer ready to produce</td><td>1</td></tr>
<tr><td><code>p2</code></td><td>Producer holding a produced item, ready to deposit it</td><td>0</td></tr>
<tr><td><code>p5</code></td><td>Items in the buffer</td><td>0</td></tr>
<tr><td><code>p6</code></td><td>Free slots in the buffer</td><td>N</td></tr>
<tr><td><code>p3</code></td><td>Consumer ready to take</td><td>1</td></tr>
<tr><td><code>p4</code></td><td>Consumer holding a taken item, ready to consume it</td><td>0</td></tr>
</table></div>
${DG.prodCons}
<ul>
<li><code>t2</code> (deposit) needs a token in <code>p6</code>: with the buffer full (p6 = 0) the producer blocks.</li>
<li><code>t3</code> (take) needs a token in <code>p5</code>: with the buffer empty (p5 = 0) the consumer blocks.</li>
<li>Invariant: <span class="formula">M(p5) + M(p6) = N</span> in every reachable marking, so the buffer never holds more than N items. It is an ordinary, bounded, live net.</li>
</ul>
<p>For several producers or consumers, just put more tokens in <code>p1</code> or <code>p3</code>.</p>`,
    R.petri,
    R.prodcons,
  ),

  cliSrv: part(
    `<p>The net of the simulator's <strong>"Client-Server"</strong> preset. Client and server are two cycles that communicate through two places acting as channels: one for the request and one for the reply.</p>
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>p1</code></td><td>Client ready to make a request</td><td>1</td></tr>
<tr><td><code>p2</code></td><td>Client waiting for the reply</td><td>0</td></tr>
<tr><td><code>p3</code></td><td>Client with the reply received</td><td>0</td></tr>
<tr><td><code>p4</code></td><td>Request travelling to the server (outbound channel)</td><td>0</td></tr>
<tr><td><code>p5</code></td><td>Reply travelling to the client (return channel)</td><td>0</td></tr>
<tr><td><code>p6</code></td><td>Server idle, waiting for requests</td><td>1</td></tr>
<tr><td><code>p7</code></td><td>Server processing a request</td><td>0</td></tr>
<tr><td><code>p8</code></td><td>Server that has replied</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>Consumes</th><th>Produces</th></tr>
<tr><td><code>t2</code> · request</td><td>p1</td><td>p2, p4</td></tr>
<tr><td><code>t4</code> · serve</td><td>p4, p6</td><td>p7</td></tr>
<tr><td><code>t5</code> · reply</td><td>p7</td><td>p8, p5</td></tr>
<tr><td><code>t3</code> · receive</td><td>p2, p5</td><td>p3</td></tr>
<tr><td><code>t1</code> · use the reply and start over</td><td>p3</td><td>p1</td></tr>
<tr><td><code>t6</code> · become idle again</td><td>p8</td><td>p6</td></tr>
</table></div>
${DG.cliSrv}
<p><strong>Step by step:</strong> the client fires <code>t2</code>: it starts waiting (p2) and leaves a request on the channel (p4). The idle server (p6) takes it with <code>t4</code> and starts processing it (p7). When it finishes it fires <code>t5</code>: it leaves the reply on the return channel (p5) and moves to p8. The client, waiting in p2, receives it with <code>t3</code>, which needs p2 <em>and</em> p5 (no reply, no progress), and ends up in p3. With <code>t1</code> it goes back to p1, and the server becomes idle again with <code>t6</code>.</p>`,
    R.petri,
  ),

  cliSrvGrafo: part(
    `<p><strong>Reachability graph</strong> of the client-server net (each marking as the set of places holding a token):</p>
${DG.cliSrvGrafo}
<p>There are <strong>9 markings</strong> and none is dead: the net is <strong>deadlock-free</strong>. It is <strong>safe</strong> (no place exceeds 1 token), <strong>reversible</strong> (M0 can always be reached again) and <strong>live</strong>: M0 can be reached from every marking, and from M0 every transition can fire again. Careful: that is what makes it live, having no dead markings isn't enough. Invariants: <span class="formula">p1 + p2 + p3 = 1</span> (the client is in exactly one state), <span class="formula">p6 + p7 + p8 = 1</span> (so is the server) and <span class="formula">p2 = p4 + p7 + p5</span> (the client waits if and only if its request is somewhere in the loop).</p>`,
    R.grafo,
  ),

  /* ---------- Networks and sockets ---------- */
  osi: part(
    `<div class="tablewrap"><table>
<tr><th>Layer</th><th>Goal and characteristics</th><th>Examples</th></tr>
<tr><td>7 · Application</td><td>The services the user's programs use.</td><td>HTTP, DNS, SMTP</td></tr>
<tr><td>6 · Presentation</td><td>Data representation: format, encoding, encryption, compression, so both ends understand it the same way.</td><td>TLS, JSON, UTF-8</td></tr>
<tr><td>5 · Session</td><td>Opening, keeping and closing the dialogue between applications; checkpoints to resume.</td><td>RPC, sessions</td></tr>
<tr><td>4 · Transport</td><td><strong>End-to-end communication between processes</strong> (identified by port): segmentation, flow control and, if reliable, retransmission and ordering.</td><td>TCP, UDP</td></tr>
<tr><td>3 · Network</td><td>Logical addressing and <strong>routing</strong> of packets across different networks.</td><td>IP, ICMP</td></tr>
<tr><td>2 · Data link</td><td>Frame transfer between <strong>neighboring</strong> nodes on the same medium: physical (MAC) addresses, error detection, medium access.</td><td>Ethernet, Wi-Fi</td></tr>
<tr><td>1 · Physical</td><td>Sending the <strong>bits</strong> over the medium: signals, voltages, connectors.</td><td>Cable, fiber, radio</td></tr>
</table></div>
<p>Each layer uses the services of the one below and offers services to the one above; when sending, each adds its header (encapsulation), and when receiving it strips it. In practice (the TCP/IP model) layers 5 to 7 live inside the application, and <strong>sockets</strong> are the interface between the application and the transport layer.</p>`,
    R.sockets,
  ),

  socket: part(
    `<p>A <strong>socket</strong> is the abstraction the operating system provides for <strong>one end of a network communication</strong>, identified by <strong>IP address + port</strong> (and protocol). The program uses it like a file: it writes to it and reads from it. It is the interface between the application and the transport layer.</p>
<p><strong>Model it implements:</strong> <strong>message passing</strong> between processes that <strong>share no memory</strong> (they may be on different machines), with the <strong>client-server</strong> scheme: the server does <code>bind</code> to a port, <code>listen</code>, and waits in <code>accept</code>; the client does <code>connect</code>. Then both <code>read</code> and <code>write</code> on the connection. The socket doesn't define how the server handles several clients at once: it can use one thread per connection (as in the example), a thread pool, async tasks or actors.</p>
<span class="rust">// server
let listener = TcpListener::bind("0.0.0.0:8080")?;
for stream in listener.incoming() {         // accept: blocks until a client arrives
    let stream = stream?;
    thread::spawn(move || handle(stream));  // one thread per client
}

// client
let mut s = TcpStream::connect("server:8080")?;
s.write_all(b"request")?;
let n = s.read(&amp;mut buf)?;                 // blocks until the reply arrives</span>
<p>The operations are <strong>blocking</strong> (accept, read), so to serve several clients at once the server uses a thread per connection or an async runtime (Tokio).</p>`,
    R.sockets,
  ),

  socketTipos: part(
    `${sub('Socket types')}
<ul>
<li><strong>Stream</strong> (<code>SOCK_STREAM</code>, over <strong>TCP</strong>): connection-oriented, a <strong>reliable, ordered</strong> byte stream with retransmission and flow control. It doesn't preserve message boundaries: you have to delimit them (by length or with a separator). In Rust: <code>TcpListener</code> and <code>TcpStream</code>.</li>
<li><strong>Datagram</strong> (<code>SOCK_DGRAM</code>, over <strong>UDP</strong>): connectionless; each send is an <strong>independent message</strong> that may be lost, duplicated or arrive out of order. Lighter and lower latency. In Rust: <code>UdpSocket</code> (<code>send_to</code>, <code>recv_from</code>).</li>
<li>By domain: <strong>Internet</strong> sockets (IP + port, between machines) or <strong>Unix</strong> sockets (<code>AF_UNIX</code>: a path in the file system, only between processes on the same machine; they also come in stream and datagram flavors).</li>
</ul>
${sub('Rust channels vs Unix sockets')}
<div class="tablewrap"><table>
<tr><th></th><th>Channel (<code>mpsc</code>)</th><th>Unix socket</th></tr>
<tr><td>Connects</td><td>Threads of the <strong>same process</strong></td><td><strong>Different processes</strong> on the same machine</td></tr>
<tr><td>Memory</td><td>Same address space: the <strong>value is moved</strong> (ownership), no serialization</td><td>No shared memory: data is <strong>serialized to bytes</strong> and the kernel copies it</td></tr>
<tr><td>Types</td><td>Typed: <code>Sender&lt;T&gt;</code>, checked by the compiler</td><td>Raw bytes: the application defines the format</td></tr>
<tr><td>Implemented by</td><td>The standard library, in user space</td><td>The operating system (syscalls, file descriptors)</td></tr>
<tr><td>If the other end dies</td><td><code>send</code> or <code>recv</code> return an error once the other end is dropped</td><td>Closed connection, end of file or an I/O error</td></tr>
<tr><td>Cost</td><td>Very cheap</td><td>More expensive (syscalls and copies), though cheaper than TCP</td></tr>
</table></div>
<p>Both implement <strong>message passing</strong>: the channel inside a process, the socket between processes (and, with Internet sockets, between machines).</p>`,
    R.sockets,
    R.mpsc,
  ),

  /* ---------- Distributed environments ---------- */
  eventos: part(
    `<p>Entities are <strong>reactive</strong>: they only do something when an event happens. There are three kinds:</p>
<ul>
<li><strong>Spontaneous impulse</strong>: a stimulus <strong>external</strong> to the system (for example, a user who starts the protocol). It is the only one not generated by an entity.</li>
<li><strong>Receiving a message</strong> sent by another entity.</li>
<li><strong>Clock alarm</strong>: a timer the entity had set goes off (used for timeouts and to detect failures).</li>
</ul>`,
    R.eventos,
  ),

  costo: part(
    `<p>A distributed algorithm is measured by:</p>
<ul>
<li><strong>Amount of communication activity</strong>: the number of transmissions or <strong>message cost</strong> (M), as a function of the number of entities n (and links m), and the workload per entity.</li>
<li><strong>Time</strong>: total execution time, and <strong>ideal time</strong>, measured assuming <strong>unit delays</strong> (every message takes 1) and <strong>synchronized clocks</strong>.</li>
</ul>
<p><strong>Difference from a centralized system:</strong> for a sequential algorithm the cost is <strong>computation steps</strong> (time complexity) and <strong>memory</strong>. In a distributed environment local processing is considered cheap: what dominates is <strong>communication</strong>, which is expensive, slow and has unpredictable delays. Time also depends on those delays, so two executions of the same algorithm may take different times: that's why ideal time is defined. Examples: centralized mutual exclusion costs 3 messages per entry and Ricart-Agrawala 2(n − 1); ring election O(n) messages and bully O(n²) in the worst case.</p>`,
    R.axiomas,
  ),

  estadoInterno: part(
    `<p>The internal state of entity x at time t, <span class="formula">σ(x, t)</span>, is the content of its <strong>local memory</strong> (shared with nobody) plus the value of its <strong>clock</strong>:</p>
<ul>
<li>The status register <strong>status(x)</strong>: which protocol state it is in. The values depend on the algorithm (for example IDLE, INITIATOR, DONE; or asleep, candidate, leader).</li>
<li>The input value register <strong>value(x)</strong>.</li>
<li>The rest of its local registers, the algorithm's variables.</li>
<li>The value of its local clock <span class="formula">c<sub>x</sub></span>.</li>
</ul>
<p><strong>How it changes:</strong> only when an <strong>event</strong> happens (spontaneous impulse, message received or clock alarm). The entity applies the <strong>rule</strong> for its current state and that event (<span class="formula">state × event → action</span>) and runs the <strong>action</strong> atomically: it computes, changes its registers (status included), sends messages and sets its clock. It is deterministic: same state and same event give the same new state. The system's non-determinism comes from the order and delays of events.</p>`,
    R.entidades,
    R.eventos,
  ),

  entidad: part(
    `<p>An <strong>entity</strong> is the unit of computation of a distributed environment: a process, a processor, a node. It is <strong>reactive</strong> (it only acts on events) and has these <strong>capabilities</strong>:</p>
<ul>
<li><strong>Read and write access to a local memory</strong>, not shared with other entities, which includes the status register <em>status(x)</em> and the input value register <em>value(x)</em>.</li>
<li><strong>Local processing.</strong></li>
<li><strong>Communication</strong>: preparing, sending and receiving messages (with its neighbors <span class="formula">N<sub>out</sub>(x)</span> and <span class="formula">N<sub>in</sub>(x)</span>).</li>
<li><strong>Setting and resetting a local clock.</strong></li>
</ul>
<p><strong>Time restrictions</strong> (optional assumptions added to the axioms so that some algorithms work; the more you assume, the less general the solution):</p>
<ul>
<li><strong>Bounded delays</strong>: there is a constant Δ such that, without failures, every message takes at most Δ.</li>
<li><strong>Unit delays</strong>: without failures, every message takes exactly one time unit.</li>
<li><strong>Synchronized clocks</strong>: all local clocks tick at the same time and at the same interval.</li>
</ul>
<p>The <strong>axioms</strong>, instead, are always assumed: <strong>finite delays</strong> (without failures, every message arrives in finite time) and <strong>local orientation</strong> (the entity can tell which neighbor a message came from and which one it sends to). Separately there are <strong>reliability restrictions</strong>: guaranteed delivery, partial reliability (no failures will occur) and total reliability (none occurred and none will).</p>`,
    R.entidades,
    R.axiomas,
  ),

  reglas: part(
    `<ul>
<li><strong>Action</strong>: a <strong>finite, indivisible</strong> sequence of operations (computations, register changes, sending messages, setting the clock). It is <strong>atomic</strong>: it runs to completion without interruption.</li>
<li><strong>Rule</strong>: associates the entity's <strong>state</strong> and the <strong>event</strong> that happens with the action to run: <span class="formula">state × event → action</span>.</li>
<li><strong>Behaviour</strong> B(x): the <strong>set of all the rules</strong> of entity x; for each (state, event) pair there is <strong>exactly one</strong> rule. It is x's protocol or distributed algorithm. The system's is <span class="formula">B(E) = {B(x) : x ∈ E}</span>, and it is <strong>homogeneous</strong> if every entity has the same one. Any behaviour can be made homogeneous by turning distinct roles (for example "initiator") into states.</li>
</ul>
<p><strong>Example</strong> (ring election): <em>(ASLEEP, receive ELECTION(list)) → add my id to the list, forward it to my successor and become CANDIDATE</em> is a rule; what is right of the arrow is the action; the set of rules for every state and message is the behaviour.</p>`,
    R.entidades,
  ),

  conocimiento: part(
    `<p><strong>Knowledge</strong> is the information an entity has about the system. The <strong>local knowledge</strong> of x is the content of its local memory plus what it can derive from it; without failures, it is never lost. What it knows about other entities it knows through the messages it received. Many algorithms are only possible if entities have some prior knowledge, of three kinds:</p>
<ul>
<li><strong>Metric information</strong>: numerical data about the network, such as the number of nodes n = |V|, of links m = |E|, or the diameter.</li>
<li><strong>Topological properties</strong>: properties of the network's shape, such as "it is a ring", "it is a tree" or "it is acyclic".</li>
<li><strong>Topological maps</strong>: a map of the neighborhood up to some distance d, or of the whole network (for example, the adjacency matrix).</li>
</ul>
<p>Example: electing a leader on a ring is much easier if the entities know it is a ring and how many of them there are.</p>
<span class="warn">Some study notes talk about "four kinds". The course's classification has three.</span>`,
    R.eventos,
  ),

  /* ---------- Distributed mutual exclusion ---------- */
  emCentral: part(
    `<p><strong>Centralized:</strong> one process is the <strong>coordinator</strong>. To enter, you send it REQUEST; if the CS is free it answers OK, otherwise it queues the request and doesn't answer. On leaving you send RELEASE and the coordinator gives OK to the head of the queue. It takes <strong>3 messages</strong> per entry, is fair (FIFO) and simple.</p>
${DG.emCentral}`,
    R.em,
  ),

  emRicart: part(
    `<p><strong>Ricart-Agrawala</strong> (distributed): uses <strong>Lamport clocks</strong> to put all requests in a total order. Each process is in one of three states: released, wanting (wants to enter) or held (inside).</p>
<ol>
<li>To enter, the process builds a request <span class="formula">REQ(ts, id)</span> with its timestamp and sends it to <strong>all</strong> the others.</li>
<li>On receiving a request, each process applies one of three rules:
<ul>
<li>If it is <strong>released</strong> (doesn't want to enter): it answers <strong>OK</strong> right away.</li>
<li>If it is <strong>inside</strong>: it doesn't answer and <strong>queues</strong> the request.</li>
<li>If it is also <strong>wanting</strong>: it compares; if the incoming request has the smaller <span class="formula">(ts, id)</span>, it answers OK; if its own wins, it queues the incoming one.</li>
</ul></li>
<li>It enters the CS once it has OK from all <strong>n − 1</strong> processes.</li>
<li>On leaving, it answers OK to every request it had queued.</li>
</ol>
<p>It costs <strong>2(n − 1) messages</strong> per entry (n − 1 requests and n − 1 OKs). Timestamp ties are broken by id, so the order is total: no deadlock and no starvation.</p>`,
    R.ricart,
    R.lamport,
  ),

  emRicartDiagrama: part(
    `<p>Three processes: A asks with ts = 10 and C with ts = 15, almost at the same time; B doesn't want to enter.</p>
${DG.emRicart}
<p>Total: 8 messages, 4 per entry (<span class="formula">2(n − 1)</span> with n = 3). C doesn't enter until A leaves, because its request has the larger timestamp.</p>`,
    R.ricart,
  ),

  emToken: part(
    `<p><strong>Token ring:</strong> the processes form a <strong>logical ring</strong> and a single <strong>token</strong> circulates; only its holder may enter the CS, and if it doesn't want to enter it passes the token on. It is fair (the token visits everyone), but it circulates even when nobody wants in, and if it is lost (or its holder dies) it must be detected and regenerated without duplicating it.</p>
${DG.emToken}`,
    R.em,
  ),

  emTabla: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Centralized</th><th>Ricart-Agrawala</th><th>Token ring</th></tr>
<tr><td>Messages per entry</td><td>3</td><td>2(n − 1)</td><td>1 to ∞</td></tr>
<tr><td>Delay before entering (in messages)</td><td>2</td><td>2(n − 1)</td><td>0 to n − 1</td></tr>
<tr><td>Problems</td><td>The coordinator is a <strong>single point of failure</strong> and a bottleneck; if it dies, a process can't tell "coordinator down" from "CS busy".</td><td><strong>n points of failure</strong>: if any process dies, nobody gets its OK; lots of traffic; everyone takes part in every entry.</td><td><strong>Lost token</strong> (it must be regenerated without duplicating it); it circulates even when nobody needs it; if a node dies the ring must be rebuilt.</td></tr>
</table></div>`,
    R.em,
  ),

  emDificultades: part(
    `<ul>
<li><strong>No shared memory</strong>: there is no variable, lock or semaphore everyone can see. Every agreement is built with <strong>messages</strong>, which cost and take time.</li>
<li><strong>No global clock</strong>: you can't tell who asked first by looking at the time, because machine clocks drift. <strong>Logical clocks</strong> (Lamport) are needed to order requests.</li>
<li><strong>Partial knowledge</strong>: each process knows its own state and what reached it by message; nobody has the global picture of who is inside or waiting.</li>
<li><strong>Variable delays</strong>: messages may take any finite time, arrive out of order or be lost; the algorithm must work with any delay.</li>
<li><strong>Partial failures</strong>: a process or a link can fail while the others keep running. On one machine, if a process dies the OS notices and frees its resources; here a dead node can leave everyone waiting for its OK (or lose the token), and a dead node can't be told apart from a slow one.</li>
<li><strong>Cost</strong>: on one machine, an atomic hardware instruction (test-and-set, compare-and-swap) costs nanoseconds; here each CS entry costs several network messages.</li>
</ul>`,
    R.dist,
    R.em,
  ),

  /* ---------- Leader election ---------- */
  lider: part(
    `<p>The processes form a <strong>logical ring</strong>: each knows its successor (and the ones after it, to be able to skip a dead one). The leader is the live process with the <strong>highest id</strong>.</p>
<ol>
<li>A process that notices the leader isn't answering (by timeout) <strong>starts</strong> the election: it sends its successor <span class="formula">ELECTION([its id])</span>.</li>
<li>Each process that receives an ELECTION <strong>appends its id</strong> to the list and forwards it to its successor. If the successor doesn't answer, it skips it and sends to the next one.</li>
<li>When the message gets back to the initiator (which finds its own id in the list), it has gone all the way around: the leader is the <strong>maximum of the list</strong>.</li>
<li>The initiator circulates <span class="formula">COORDINATOR(leader)</span> once around the ring so everyone learns the new coordinator.</li>
</ol>
<p>It costs about <strong>2n messages</strong> (one lap of ELECTION and one of COORDINATOR): O(n). If several processes start at once, several elections circulate, but they all reach the same maximum.</p>
<p><em>Variant (Chang-Roberts):</em> instead of a list, a single id travels; each process forwards the larger of the received id and its own, and discards smaller ones. Whoever receives its own id is the leader. Worst case O(n²) messages, O(n log n) on average.</p>`,
    R.eleccion,
  ),

  liderDiagrama: part(
    `<p>Ring <strong>3 → 9 → 5 → 2 → 3</strong>. The leader was 9 and it crashed; 3 notices by timeout.</p>
${DG.lider}
<span class="rust">1. 3 starts:              3 -&gt; 5 : ELECTION[3]           (9 doesn't answer: skipped)
2. 5 appends its id:      5 -&gt; 2 : ELECTION[3, 5]
3. 2 appends its id:      2 -&gt; 3 : ELECTION[3, 5, 2]
4. Back at 3, which sees its id in the list:   leader = max(3, 5, 2) = 5
5. 3 -&gt; 5 : COORDINATOR(5)    5 -&gt; 2 : COORDINATOR(5)    2 -&gt; 3 : COORDINATOR(5)
6. Back at 3: everyone knows the leader is 5.</span>
<p>That's 6 messages: 3 ELECTION and 3 COORDINATOR (2n, with n = 3 live processes). If 9 comes back, it starts another election and wins.</p>`,
    R.eleccion,
  ),

  /* ---------- Distributed deadlock ---------- */
  dlDef: part(
    `<p>A <strong>deadlock</strong> is a state in which a set of processes is blocked forever because each one waits for a resource (or a message) held by another process in the same set. It requires all four <strong>Coffman conditions</strong> at once: <strong>mutual exclusion</strong> (the resource is used one at a time), <strong>hold and wait</strong> (a resource is requested while holding another), <strong>no preemption</strong> (a resource can't be taken from its holder) and <strong>circular wait</strong>.</p>
<p><strong>Extra difficulties in a distributed environment:</strong></p>
<ul>
<li><strong>No global state</strong>: each node only sees its local wait-for graph. A cycle can span several machines without any of them seeing it whole (T1 waits for T2 on node A, and T2 waits for T1 on node B).</li>
<li><strong>No global clock</strong>, and messages have delays: the picture assembled from several nodes can be <strong>inconsistent</strong> and show cycles that never existed at the same time (<strong>phantom deadlocks</strong>).</li>
<li><strong>Detection costs messages</strong>, and the <strong>victim</strong> must be chosen consistently, so that two detectors don't abort two transactions for the same cycle.</li>
<li><strong>Failures</strong>: a dead node or a lost message looks like a long wait; timeouts are needed.</li>
</ul>`,
    R.coffman,
    R.dl,
  ),

  dlCentral: part(
    `<p><strong>Centralized detection:</strong> a <strong>coordinator</strong> builds the <strong>global wait-for graph</strong> by merging the local graphs the nodes send it (whenever an edge changes, periodically, or when it asks). If it finds a <strong>cycle</strong> (by traversing the graph, for example with Tarjan's algorithm), there is a deadlock and it picks a victim. The problem: if messages arrive out of order (a "released" arriving after a "requested"), it may see a cycle that doesn't exist, a <strong>phantom deadlock</strong>. Lamport timestamps, or confirming the cycle before aborting, mitigate it.</p>
${DG.dlCentral}`,
    R.dl,
  ),

  dlProbe: part(
    `<p><strong>Distributed detection</strong> (Chandy-Misra-Haas, probes or <em>edge chasing</em>): there is no coordinator. When a process blocks waiting for a resource held by another, it sends that process a <strong>probe</strong> message with three ids: <span class="formula">(blocked, sender, receiver)</span>. A process that receives a probe and is also waiting <strong>forwards</strong> it to the processes blocking it, updating sender and receiver but keeping the first id. If a probe <strong>gets back to the process that started it</strong>, there is a cycle: deadlock.</p>
${DG.dlProbe}
<p>A process that isn't waiting for anyone drops the probe: if it is active, there is no cycle that way.</p>`,
    R.dl,
  ),

  dlQueHacer: part(
    `<p><strong>What to do when one is found:</strong> break the cycle by <strong>aborting a victim</strong>. Pick a transaction in the cycle (the youngest, the one that did the least work, or the one that frees the most resources), undo what it did (rollback), release its locks, and the others go on; it is retried later. The choice must be consistent: with probes, the natural choice is for the detector to abort itself, or the highest id in the cycle (carrying the highest id seen in the probe). The victim should keep its timestamp on restart, so it isn't always the one chosen (starvation).</p>`,
    R.dl,
  ),

  dlComparar: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Centralized</th><th>Distributed (probes)</th></tr>
<tr><td>Advantages</td><td><strong>Simple</strong>; the coordinator has the full picture, finds any cycle and picks a single victim.</td><td><strong>No single point of failure</strong> and no bottleneck; it only works when someone blocks; messages only follow wait chains.</td></tr>
<tr><td>Disadvantages</td><td><strong>Single point of failure</strong> and <strong>bottleneck</strong> (everyone reports every change to it); <strong>phantom deadlocks</strong> from out-of-order messages; constant traffic to the coordinator.</td><td>More complex; several processes of the same cycle may detect it at once and abort too many if the victim isn't coordinated; long cycles generate many probes.</td></tr>
<tr><td>Best for</td><td>Few nodes on a reliable network, with few blocks (a small cluster, a database with a lock server).</td><td>Large systems, or ones that can't depend on one node: many nodes, high availability, blocks that are rare but possible anywhere.</td></tr>
</table></div>`,
    R.dl,
  ),

  dlPrev: part(
    `<p><strong>Prevention with timestamps:</strong> each transaction gets a timestamp at birth (smaller = older). When one asks for a resource another holds, age decides, so waits always go in one direction and a cycle can never form:</p>
<div class="tablewrap"><table>
<tr><th>The resource is requested by…</th><th>Wait-die (non-preemptive)</th><th>Wound-wait (preemptive)</th></tr>
<tr><td>an <strong>older</strong> one than the holder</td><td><strong>waits</strong></td><td><strong>wounds</strong>: aborts the younger holder and takes the resource</td></tr>
<tr><td>a <strong>younger</strong> one than the holder</td><td><strong>dies</strong>: it aborts</td><td><strong>waits</strong></td></tr>
</table></div>
<p>In both, the aborted transaction restarts <strong>with its original timestamp</strong>: it grows older and eventually becomes the oldest, which prevents starvation.</p>
<p><strong>Prevention vs detection:</strong></p>
<ul>
<li><strong>Prevention</strong>: the system is designed so that deadlock <strong>cannot happen</strong>, by breaking a Coffman condition (global resource order, asking for everything at once, or wait-die and wound-wait, which rule out circular wait). Nothing needs detecting, but transactions that might never have formed a cycle get aborted, and concurrency is limited.</li>
<li><strong>Detection</strong>: let it happen, look for it (global graph or probes) and break it by aborting a victim. It only aborts on a real deadlock, but it costs messages, processes stay stuck until it's detected, and there may be false positives.</li>
<li>Prevent if conflicts are frequent or a deadlock is very expensive; detect if they're rare and unnecessary aborts cost more.</li>
</ul>`,
    R.waitdie,
    R.dl,
  ),

  /* ---------- Transactions ---------- */
  twoPC: part(
    `<p><strong>Two-phase commit</strong> is an <strong>atomic commit</strong> protocol for a transaction that touches several nodes: either all commit or none does. There is a <strong>coordinator</strong> and several <strong>participants</strong>, and all of them record each step in a <strong>log on stable storage</strong> to be able to recover.</p>
<ol>
<li><strong>Phase 1, voting:</strong> the coordinator sends PREPARE. Each participant checks whether it can commit (it holds the locks, the data is valid, its changes are in the log): if so, it records "ready" and votes <strong>YES</strong>; if not, it votes <strong>NO</strong> and aborts.</li>
<li><strong>Phase 2, decision:</strong> if everyone voted YES, the coordinator records COMMIT in its log and sends it to all; if someone voted NO (or didn't answer in time), it sends ABORT. Each participant applies the decision, releases its locks and answers ACK.</li>
</ol>
${DG.twoPC}
<p><strong>Advantages:</strong> atomicity across nodes; simple (two rounds of messages); together with locks it gives strong consistency; thanks to the log it recovers from crashes.</p>
<p><strong>Disadvantages:</strong></p>
<ul>
<li><strong>It blocks:</strong> if the coordinator crashes after a participant voted YES and before sending the decision, that participant is left <strong>uncertain</strong>, holding its locks: it can neither commit nor abort on its own until the coordinator comes back (or another participant knows the decision).</li>
<li>The coordinator is a <strong>single point of failure</strong>.</li>
<li><strong>Cost:</strong> about 4 messages per participant and forced log writes; locks are held for the whole protocol, which reduces concurrency; the slowest participant sets the pace.</li>
</ul>`,
    R.twopc,
  ),

  cc3: part(
    `<ul>
<li><strong>2PL (two-phase locking):</strong> pessimistic. A shared lock is taken before reading an item and an exclusive one before writing it. Each transaction has a <strong>growing phase</strong> (only acquires locks) and a <strong>shrinking phase</strong> (only releases): once it releases one, it can't take more. It guarantees serializability. In <strong>strict 2PL</strong> locks are released only at commit or abort, which avoids dirty reads and cascading aborts. Deadlock is possible.</li>
<li><strong>Timestamps</strong> (timestamp ordering): each transaction gets a unique timestamp when it starts, and each item stores the timestamp of the last transaction that read it and wrote it. An operation is only allowed if it respects timestamp order: if a transaction wants to read or write an item that a <strong>newer</strong> one already touched incompatibly, it arrived "late": it <strong>aborts</strong> and restarts with a new timestamp. No locks, so <strong>no deadlock</strong>.</li>
<li><strong>Optimistic (OCC):</strong> assumes conflicts are rare. The transaction works without locks on a private copy and at the end <strong>validates</strong> that nobody modified what it read; if it validates, it writes; on conflict, it aborts and retries.</li>
</ul>`,
    R.twopl,
    R.occ,
  ),

  occ: part(
    `<p><strong>Optimistic concurrency control:</strong> assumes conflicts are <strong>rare</strong>, so it blocks nothing while the transaction works and only detects conflicts at the end. Three phases:</p>
<ol>
<li><strong>Read (execution):</strong> the transaction reads the data and writes into a <strong>private workspace</strong>, recording what it read and what it wrote.</li>
<li><strong>Validation:</strong> on commit it checks that no transaction that committed in the meantime modified what it read (comparing read and write sets, or versions).</li>
<li><strong>Write:</strong> if it validates, it applies its changes; otherwise it <strong>aborts</strong>, discards the copy and retries.</li>
</ol>
<p><strong>Advantages:</strong> no locks or waits, so <strong>no deadlocks</strong>, and readers never slow each other down; maximum parallelism when conflicts are few. <strong>Disadvantages:</strong> under high contention it aborts often and the work done is lost; a long transaction may abort again and again (starvation).</p>
<p><strong>Use case:</strong> editing your own profile on a social network. Each user almost always modifies their own data, so conflicts are extremely rare: with locks every transaction would pay a cost that is almost never needed, and with OCC you only pay (a retry) in the rare conflict. The same goes for a wiki with rarely edited pages: if two people edit the same page, the second to commit is rejected and retries on the new version.</p>`,
    R.occ,
    R.elegir,
  ),

  txAcid: part(
    `<p>A <strong>transaction</strong> is a set of operations that run as a <strong>unit</strong>: either all of them take effect or none does. The program marks where it starts and where it ends, and the system guarantees it is never seen half done from outside.</p>
<div class="tablewrap"><table>
<tr><th>Primitive</th><th>What it does</th></tr>
<tr><td><code>BEGIN_TRANSACTION</code></td><td>Marks the start: what follows is part of the transaction.</td></tr>
<tr><td><code>END_TRANSACTION</code></td><td>Ends it and <strong>tries</strong> to commit. It may not succeed, if conditions changed (for example, a conflict with another transaction), and then it aborts.</td></tr>
<tr><td><code>ABORT_TRANSACTION</code></td><td>Ends it forcibly: discards the changes and restores the previous values.</td></tr>
<tr><td><code>READ</code></td><td>Reads data from a file or another object.</td></tr>
<tr><td><code>WRITE</code></td><td>Writes data. The changes aren't final, and others shouldn't see them, until the commit.</td></tr>
</table></div>
<p><strong>The ACID properties</strong>, and what each one contributes to correctness:</p>
<ul>
<li><strong>Atomicity:</strong> the transaction is indivisible: it commits whole or nothing of it remains. <em>It contributes</em> that no intermediate state is ever left behind, whether by an abort or a crash: in a transfer, one account is never debited without crediting the other.</li>
<li><strong>Consistency:</strong> it takes the system from one valid state to another, respecting its invariants (in the transfer, the total amount of money doesn't change). <em>It contributes</em> the correctness of the application itself; the other three properties are what keep it true under concurrency and failures.</li>
<li><strong>Isolation</strong> (serializability): concurrent transactions don't interfere with each other; the result is the same as if they had run one after another. <em>It contributes</em> freedom from race conditions between transactions, such as lost updates or reads of half-written data. It is what 2PL, timestamps and optimistic control guarantee.</li>
<li><strong>Durability:</strong> once committed, the changes are permanent, even if the system crashes later. <em>It contributes</em> that committed work isn't lost; it relies on stable storage, for example through a write-ahead log. The exception is nested transactions: if the parent aborts, the child's changes are undone too.</li>
</ul>`,
    R.acid,
  ),

  walPw: part(
    `<p>They are the two ways to implement transactions so that they can be <strong>aborted</strong> and are <strong>atomic and durable</strong> in the face of crashes.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Write-ahead log</th><th>Private workspace</th></tr>
<tr><td><strong>Before the commit</strong></td><td>Data is modified <strong>in place</strong>, but before each change a record with the transaction, the item, the old value and the new one is written to a log on stable storage: first the log, then the data.</td><td>The transaction gets a <strong>private copy</strong> of what it uses, and all its reads and writes go there; the original isn't touched. To avoid copying everything, only the <strong>indexes</strong> (pointers to blocks) are copied, and a block is copied only when it is written (shadow blocks).</td></tr>
<tr><td><strong>On commit</strong></td><td>A <strong>commit</strong> record is written to the log. The data is already in place: there's nothing else to do.</td><td>It checks that there are no conflicts with what other transactions changed and <strong>installs</strong> the changes: the workspace's index replaces the original's.</td></tr>
<tr><td><strong>On abort</strong></td><td>The log is walked <strong>backwards</strong> restoring the old values (rollback).</td><td>The workspace is <strong>thrown away</strong>: the original never knew.</td></tr>
<tr><td><strong>What is kept to recover from a failure</strong></td><td>The <strong>log</strong>, on stable storage: the record of each write, with the old and new value, and the commit records. On restart, transactions with a commit record are <strong>redone</strong> and the rest are <strong>undone</strong>.</td><td>The original, which stays untouched until the commit, and the workspace (the new blocks and their index) on stable storage until it has been installed. If the system crashes before the commit, the workspace is thrown away; if it crashes while installing, the installation is finished.</td></tr>
<tr><td><strong>Advantages</strong></td><td>Commit is cheap. It is robust against failures, such as a power cut: with the log you can always get back to a valid state. It guarantees durability and makes recovery easier.</td><td>Natural isolation: nobody sees half-made changes. Aborting is free, and the original is always in a valid state.</td></tr>
<tr><td><strong>Disadvantages</strong></td><td>Everything is written twice (the log and the data). Aborting is more expensive, because changes must be undone. Since changes are in place before the commit, locks are needed so others don't read uncommitted values.</td><td>Copying is very expensive without the optimizations (indexes and shadow blocks). Commit is more expensive, because the changes must be installed, and conflicts are only found at the end.</td></tr>
</table></div>
<p><strong>In short:</strong> the workspace makes abort cheap and commit more expensive; the log, the other way round. PostgreSQL, for example, uses a write-ahead log.</p>`,
    R.impl,
  ),
};

/* ================================================================ */
/* Design exercises                                                 */
/* ================================================================ */

const D = {
  conciertos: part(
    `<p><strong>Entities:</strong> the <strong>user</strong> (browser), the <strong>orders service</strong> (coordinates the purchase), the <strong>seats service</strong> (owns each show's inventory, in its own database), the <strong>payment gateway</strong> (external) and an <strong>expiry worker</strong>.</p>
<p><strong>Scheme: a temporary hold with a short lock, and two-phase commit at checkout.</strong></p>
<ol>
<li><strong>Pick seats (short transaction, strict 2PL):</strong> the seats service takes an <strong>exclusive lock</strong> on each chosen seat (<code>SELECT … FOR UPDATE</code>), <strong>always in the same order</strong> (by id), checks they're FREE, moves them to <strong>HELD</strong> with owner and expiry (10 minutes) and commits, which releases the locks right away. What holds the seat while the person fills in their details is a <strong>state with an expiry</strong>, not an open lock: never leave a lock held while waiting for a person.</li>
<li><strong>Checkout (2PC):</strong> the orders service coordinates a two-phase commit with two participants: seats (if the hold is still valid and belongs to this user, it moves them to <strong>PREPARED</strong> and votes YES) and payments (votes YES if it authorizes the charge). All YES: COMMIT, the seats become SOLD, the charge is captured and the tickets are issued. Any NO: ABORT, the authorization is voided and the seats go back to FREE.</li>
<li><strong>Expiry:</strong> the worker moves expired holds back to FREE. It and the checkout vote use <strong>conditional</strong> updates with opposite conditions: the vote, <code>HELD → PREPARED … WHERE expires &gt; now</code>; the worker, <code>HELD → FREE … WHERE expires &lt;= now</code>. If payment and expiry race, exactly one wins. A PREPARED seat no longer expires: the worker leaves it alone, and COMMIT moves it to SOLD without checking the deadline again, even if it arrives late.</li>
</ol>
${DG.conciertos}
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>✅ Normal purchase</td><td>The diagram's flow: hold, payment within the deadline, 2PC with two YES votes, seats SOLD and tickets issued.</td></tr>
<tr><td>✅ Two users pick the same seat at once</td><td>The row lock serializes them: the first holds it; the second, on getting the lock, sees it HELD and is offered another one. Nobody pays for a seat they don't have.</td></tr>
<tr><td>❌ Payment declined</td><td>Payments votes NO → ABORT: nothing is charged and the seats go back to FREE (or stay held until they expire, to retry with another card).</td></tr>
<tr><td>❌ The user abandons checkout</td><td>Nobody confirms; when the hold expires, the worker frees the seats.</td></tr>
<tr><td>❌ The coordinator crashes after PREPARE</td><td>Participants that voted YES wait for the decision (2PC blocks). On restart, the coordinator reads its log: if it had recorded COMMIT it resends it; otherwise it aborts. Payments had only authorized, so there's no charge without a ticket.</td></tr>
</table></div>
<p><strong>Problems it solves:</strong></p>
<ul>
<li><strong>Overselling</strong> (two people with the same seat): the exclusive lock serializes the hold.</li>
<li><strong>Seats stuck forever</strong> because of users who leave or servers that crash: holds expire on their own.</li>
<li><strong>Deadlock</strong> between two users asking for the same seats in different orders (A1, A2 and A2, A1): locks are always taken by id, so there's no circular wait.</li>
<li><strong>A charge without a ticket, or a ticket without a charge:</strong> the 2PC commits the sale and the charge together, or neither.</li>
</ul>`,
    R.twopl,
    R.twopc,
    R.pasajes,
  ),

  aviones: part(
    `<p>It's the same problem as the concert tickets, with one difference: some seats have an <strong>extra fee</strong> charged separately. If the fare is charged and the extra fee fails, the passenger is left with half a ticket: the extra fee must commit <strong>atomically</strong> with the rest.</p>
<p><strong>Entities:</strong> user, orders service (coordinator), seats service, fare payment, extra-fee service and expiry worker.</p>
<ol>
<li><strong>Pick a seat:</strong> a short transaction with an exclusive lock (strict 2PL) that moves the seat to HELD with an expiry; several seats are locked in id order.</li>
<li><strong>Checkout with 2PC:</strong> participants: seats and fare payment, plus the extra-fee service if the seat has one. COMMIT only if everyone votes YES.</li>
<li><strong>Expiry</strong> with a worker and conditional updates, as with the concert tickets.</li>
</ol>
<p>Failure case: a seat with an extra fee, and the extra fee is declined.</p>
${DG.aviones}
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>✅ Regular seat</td><td>2PC with two participants (seats, fare): two YES → COMMIT, seat SOLD, ticket issued.</td></tr>
<tr><td>✅ Seat with an extra fee</td><td>2PC with three participants; three YES → COMMIT: the seat is sold and the fare and extra fee are captured together.</td></tr>
<tr><td>❌ Extra fee declined</td><td>The extra-fee service votes NO → ABORT for everyone: the fare authorization is voided (nothing is charged) and the seat goes back to FREE. No half-ticket is left.</td></tr>
<tr><td>❌ The user leaves on seeing the fee</td><td>There's no checkout: the hold expires and the worker frees the seat.</td></tr>
<tr><td>❌ Two users, the same seat</td><td>The row lock serializes them: the second sees it HELD and picks another.</td></tr>
</table></div>`,
    R.pasajes,
    R.twopc,
  ),

  hotel: part(
    `<p>What's special: a booking takes a room for <strong>several nights</strong>, and two bookings whose ranges overlap compete for the nights they share. The resource is the pair <strong>(room, night)</strong>.</p>
<p><strong>Entities:</strong> user, bookings service (coordinator), room inventory (one row per room and night), payment gateway and expiry worker.</p>
<ol>
<li><strong>Temporary hold (short pessimistic lock):</strong> in one transaction, exclusive locks are taken on every night of the range, <strong>in order</strong> (room, date). If any night isn't free, everything aborts: either all nights are held or none. If they're free, they become PENDING with an expiry (15 minutes) and the transaction commits.</li>
<li><strong>Checkout with 2PC:</strong> inventory (votes YES if the hold is still valid) and payments (YES if it authorizes). With two YES votes, the nights become CONFIRMED and the charge is captured.</li>
<li><strong>Expiry:</strong> the worker frees expired PENDING nights with a conditional update.</li>
</ol>
<p>Success flow:</p>
${DG.hotel}
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>✅ Normal booking</td><td>The diagram's flow: nights PENDING, 2PC with two YES votes, booking CONFIRMED and charge captured.</td></tr>
<tr><td>✅ Overlapping ranges</td><td>Ana asks for room 12 from the 10th to the 12th and Ben from the 11th to the 13th: they compete for the night of the 11th. Since both lock in date order, the second waits (no circular wait) and on getting in sees that night taken: it aborts its whole hold and is offered another room. Nobody ends up with a partial booking.</td></tr>
<tr><td>❌ Payment declined</td><td>Payments votes NO → ABORT: nothing is charged and the nights go back to FREE (or stay PENDING until they expire, to retry with another card).</td></tr>
<tr><td>❌ Timeout</td><td>If the user doesn't pay in time, the hold expires and the worker frees it. If the gateway doesn't answer, the coordinator doesn't get its vote in time and decides ABORT; if the gateway did authorize, the authorization is voided. The charge is idempotent and is never captured without COMMIT.</td></tr>
</table></div>`,
    R.twopl,
    R.twopc,
  ),

  colectivos: part(
    `<p><strong>Scheme:</strong> the resource is a seat on a trip, <strong>(trip, seat)</strong>. Entities: passenger (web), ticketing service (coordinator), seat inventory, payment gateway and expiry worker.</p>
<ol>
<li>The passenger searches for trips: an availability <strong>read</strong> without locks; it's only informative and gets re-checked when holding.</li>
<li>Picks the seat: a <strong>short transaction</strong> with an exclusive lock on the seat's row (strict 2PL). If it's FREE it becomes HELD with a 10-minute expiry; commit, and the lock is released.</li>
<li>Pays: <strong>2PC</strong> between the inventory (YES if the hold is still valid) and payments (YES if it authorizes the charge). COMMIT: the seat becomes SOLD and the ticket is issued.</li>
<li>If they don't pay in time, the worker frees the seat.</li>
</ol>
<p>Two passengers on the same trip:</p>
${DG.colectivos}
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>✅ Normal purchase</td><td>Hold, 2PC with two YES votes, seat SOLD and ticket issued.</td></tr>
<tr><td>✅ Two passengers, different seats on the same trip</td><td>Locks are per seat, not per trip: both purchases proceed in parallel without waiting for each other.</td></tr>
<tr><td>❌ Two passengers, the same seat</td><td>The second waits for the lock and, on getting it, sees the seat HELD: it gets "not available" and picks another (in the diagram, B takes 15). It's never sold twice.</td></tr>
<tr><td>❌ Card declined or the bank doesn't answer</td><td>Payments votes NO (or the coordinator's timeout expires) → ABORT: the seat goes back to FREE and nothing is charged.</td></tr>
</table></div>`,
    R.twopl,
    R.twopc,
  ),

  restaurante: part(
    `${sub('1. Problems when booking the same restaurant at the same time')}
<ul>
<li><strong>Overbooking (race condition):</strong> two customers see the last table for 4 at 9 pm free, and both book it (read, then write, without synchronization).</li>
<li><strong>Lost update</strong> on a counter of available tables, if it's read, decremented and written without mutual exclusion.</li>
<li><strong>Stuck tables:</strong> if a lock is taken on choosing and kept while the customer pays, a slow customer or one who leaves (or a server that crashes) leaves the table locked.</li>
<li><strong>Deadlock:</strong> if a large booking combines several tables and two bookings lock them in different orders.</li>
<li><strong>Inconsistency with the payment:</strong> a table confirmed without payment, or a payment charged without a table (if the payment arrives after the booking expired).</li>
</ul>
${sub('2. Solution')}
<ol>
<li><strong>Book (short transaction, pessimistic lock):</strong> an exclusive lock on the tables of that restaurant, date and time slot (<code>SELECT … FOR UPDATE</code>, in id order); a free table with enough seats is chosen, becomes <strong>PENDING</strong> with owner and <code>expires = now + 5 min</code>, and commit. The lock lasts milliseconds, not 5 minutes.</li>
<li><strong>Confirm:</strong> with the payment approved, a conditional update <code>PENDING → CONFIRMED … WHERE owner = c AND expires &gt; now</code>. If no row is updated, the booking already expired: the payment is refunded.</li>
<li><strong>Expire:</strong> a worker moves expired PENDING bookings to FREE, with the opposite condition. Confirm and expire compete for the same row: exactly one wins.</li>
</ol>
${DG.restaurante}
${sub('3. Cases')}
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>Two bookings for the last table</td><td>Both transactions ask for the table's lock; the second <strong>waits</strong>. The first makes it PENDING and commits. The second gets the lock, sees it's no longer free and answers "no availability" (or offers another time or a waiting list). There are never two bookings on the same table.</td></tr>
<tr><td>Server failure with tables locked</td><td>If it crashes <strong>during</strong> the short transaction, the transaction never committed: on recovery the database undoes it with its log and the locks are gone (they don't outlive the transaction). If it crashes <strong>after</strong>, the table was left PENDING with an expiry, with no open lock, and the worker frees it after 5 minutes if nobody pays. Either way it never stays stuck forever.</td></tr>
<tr><td>Payment timeout</td><td>If the gateway doesn't answer in time, nothing is confirmed; after 5 minutes the booking expires and the table goes back to FREE. If the payment is approved late, the conditional confirmation fails (it already expired) and it is <strong>refunded</strong>; if it arrives in time, the confirmation wins and the worker leaves it alone. The payment carries an idempotency key so a retry doesn't charge twice.</td></tr>
</table></div>`,
    R.twopl,
    R.elegir,
  ),

  vehiculos: part(
    `${sub('Concurrency problems')}
<ul>
<li><strong>Two users, the same vehicle:</strong> both ask for the same zone, time and type; if the system looks for "the first free vehicle" without synchronization, it assigns both of them the same one.</li>
<li><strong>Payment expiry:</strong> the vehicle is held for 8 minutes; it must be freed if nobody pays, and not freed if the payment arrived.</li>
<li><strong>Server crash after assigning:</strong> the assignment must not be lost (the user is paying) nor stay held forever.</li>
</ul>
${sub('Solution')}
<p>Since a booking is for a given time, the resource isn't the whole vehicle but the pair <strong>(vehicle, time slot)</strong>, like the hotel's (room, night): one row per combination, each with its own state. The same vehicle can be BOOKED at 10 am and FREE at 2 pm.</p>
<ol>
<li><strong>Assign (short transaction):</strong> <code>SELECT … WHERE zone = z AND type = t AND slot = s AND state = FREE … FOR UPDATE SKIP LOCKED LIMIT 1</code> takes an exclusive lock on the row of a vehicle that is free in that slot, skipping the ones another transaction is assigning at that moment (so they don't wait for each other). It moves the row to <strong>ASSIGNED</strong> with user and <code>expires = now + 8 min</code>, and commits.</li>
<li><strong>Pay:</strong> a conditional confirmation <code>ASSIGNED → BOOKED … WHERE user = u AND expires &gt; now</code>.</li>
<li><strong>Expire:</strong> a worker moves expired ASSIGNED rows to FREE, with the opposite condition.</li>
</ol>
${sub('The three situations')}
<div class="tablewrap"><table>
<tr><th>Situation</th><th>What happens</th></tr>
<tr><td>Two users, the same vehicle</td><td>The lock on the (vehicle, time slot) row means it is assigned by one transaction at a time: the first assigns it; the second skips it (SKIP LOCKED) or, if it waits, on getting the lock already sees it ASSIGNED and looks for another vehicle. If none is left in that slot, "no availability".</td></tr>
<tr><td>The payment deadline expires</td><td>After 8 minutes the worker frees it. If the payment arrives just after, the conditional confirmation fails and it is refunded (or another vehicle is assigned). If it arrives before, the worker doesn't find it expired. Between the two, only one wins.</td></tr>
<tr><td>The server crashes after assigning</td><td>The assignment committed: it's in the database's <strong>log</strong> and survives the crash (durability). On restart, the user can pay if still within the deadline; if not, the worker frees it on expiry. If it crashed <strong>before</strong> the commit, the transaction is undone and the vehicle stays FREE. Since the expiry is stored data and not an in-memory timer, the crash doesn't lose it.</td></tr>
</table></div>`,
    R.twopl,
    R.impl,
  ),

  tiendaActores: part(
    `<p><strong>Actors:</strong></p>
<ul>
<li><strong>OrderSupervisor:</strong> receives new orders, creates one actor per order and supervises it: if one fails, it restarts it (one-for-one, without touching the others).</li>
<li><strong>OrderProcessor</strong> (one per order): takes the order through its states (CREATED → RESERVED → PAID → CONFIRMED, or CANCELLED) as a <strong>saga</strong>: each step is a message and each step has its compensation.</li>
<li><strong>Inventory</strong> (one per warehouse or product group): owns the stock. Since it handles one message at a time, two orders can't take the same last unit: the mailbox is the mutual exclusion.</li>
<li><strong>PaymentGateway:</strong> talks to the external payment processor, with timeouts, retries and a <strong>circuit breaker</strong> (if the external service keeps failing, it stops calling it for a while instead of waiting on it).</li>
<li><strong>Persistence:</strong> stores every state change of the order on stable storage (an event log) before moving on.</li>
</ul>
${DG.tiendaActores}
<p>The client sends <code>NewOrder(7, items)</code> to the supervisor:</p>
${DG.tiendaSeq}
<p><strong>Messages:</strong> <code>NewOrder(id, items)</code>; <code>Reserve(id, items)</code> → <code>Reserved(id)</code> or <code>OutOfStock(id)</code>; <code>Charge(id, amount, key)</code> → <code>PaymentOk(id)</code> or <code>PaymentDeclined(id)</code>; <code>Confirm(id)</code>; <code>Release(id)</code> (compensation); <code>Save(id, state)</code> → <code>Saved(id)</code>.</p>
<p><strong>Resilience:</strong></p>
<ul>
<li><strong>Supervision:</strong> an actor that fails is restarted ("let it crash") and resumes from its last saved state.</li>
<li><strong>Timeouts</strong> on every wait (in Actix, <code>ctx.run_later</code>): if Inventory or Payments don't answer, retry with backoff or cancel the order.</li>
<li><strong>Compensations:</strong> if the payment fails, <code>Release(id)</code> returns the reserved stock. No distributed locks or 2PC between actors are needed.</li>
<li><strong>Idempotency:</strong> the charge carries a key (the order id), so a retry after a timeout doesn't charge twice. <code>Reserve</code> works the same way: Inventory remembers which orders already have a reservation and, if one arrives again, it answers <code>Reserved</code> without taking stock again.</li>
</ul>
<p><strong>Persistence and recovery:</strong> each transition is saved before moving on (the OrderProcessor waits for <code>Saved</code>), like a write-ahead log. If the system crashes, on startup the OrderSupervisor asks Persistence for unfinished orders, recreates an OrderProcessor for each, and each resumes from its last saved state (in its <code>started</code>).</p>`,
    R.actores,
    R.actix,
    R.impl,
  ),

  supermercado: part(
    `<p>At peak hours, many checkouts (and online orders) update the stock of the <strong>same</strong> popular products at the same time: high contention on a few rows, with short transactions and many writes.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Advantages in the supermarket</th><th>Disadvantages in the supermarket</th></tr>
<tr><td>2PL</td><td>With frequent conflicts, <strong>waiting</strong> is cheaper than aborting: no work is lost. It guarantees serializability: stock is never wrong.</td><td>Waits on the locks of the best-selling products; possible deadlocks (two checkouts with the same products in different orders).</td></tr>
<tr><td>Timestamps</td><td>No locks and no deadlocks.</td><td>With so much contention, many transactions reach an item "late" and abort; restarted with a new timestamp, they collide again.</td></tr>
<tr><td>Optimistic</td><td>No locks: very fast if conflicts are rare.</td><td>Exactly the bad case: at peak hours validation fails often, the work done is thrown away and retried; a large sale may never commit (starvation).</td></tr>
</table></div>
<p><strong>Choice: strict 2PL.</strong> Under high contention it's the only one of the three that wastes no work: transactions wait instead of aborting. A sale's transactions are short, so the waits are too. To avoid deadlocks, product locks are taken <strong>in id order</strong> (or wait-die is applied), and strict mode (release only at commit) avoids dirty reads and cascading aborts.</p>`,
    R.elegir,
    R.twopl,
  ),

  turnos: part(
    `${sub('b) Advantages and disadvantages in the appointments system')}
<p>Characteristics: many <strong>reads</strong> (checking availability), short writes (confirming an appointment) and <strong>contention peaks</strong> early in the morning on the same slots.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Advantages</th><th>Disadvantages</th></tr>
<tr><td>2PL</td><td>Reads take shared locks and don't block each other; confirming takes an exclusive lock on the slot, so <strong>there's never a double booking</strong>. At peak time, whoever arrives second waits milliseconds instead of losing their work.</td><td>A long reader holds up whoever wants to confirm that slot; deadlocks are possible (prevented with ordering or wait-die); upgrading from a shared to an exclusive lock on the same slot can make two transactions block each other.</td></tr>
<tr><td>Timestamps</td><td>No deadlocks; reads don't block.</td><td>At peak time, many patients touch the same slot: transactions that arrive late abort and restart, and the patient sees errors and retries exactly when load is highest.</td></tr>
<tr><td>Optimistic</td><td>Ideal for the queries (no locks); outside peak time there are almost no conflicts.</td><td>At peak time, validation fails for all but one of those who chose the same slot: a lot of work discarded and retries.</td></tr>
</table></div>
${sub('c) Recommendation: strict 2PL')}
<ul>
<li><strong>Consistency:</strong> the key requirement is that a slot is never assigned twice. With the exclusive lock on the slot, the second confirmation waits and on getting in sees it taken.</li>
<li><strong>Contention:</strong> at peak hours, waiting for a short lock costs less than aborting and retrying, which is what timestamps and optimistic would do.</li>
<li><strong>Performance:</strong> queries don't block each other (shared locks), or they read without locks and the confirmation <strong>re-checks</strong> availability under the exclusive lock (<code>SELECT … FOR UPDATE</code>). Taking the exclusive lock directly on confirmation avoids the deadlock from upgrading shared to exclusive.</li>
<li><strong>Deadlocks:</strong> a confirmation touches a single slot (or several in a fixed order), and with short transactions plus a timeout or wait-die nothing stays stuck.</li>
</ul>`,
    R.elegir,
    R.twopl,
    R.occ,
  ),

  bicis: part(
    `<p><strong>Assumptions</strong> (worth writing down): the station starts full, with 5 bikes, and in this exercise users take bikes and don't return them to this station.</p>
${sub('5.1 · The model')}
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>avail</code></td><td>Bikes available at the station</td><td>5</td></tr>
<tr><td><code>free</code></td><td>Free docks (capacity − bikes)</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>Consumes</th><th>Produces</th></tr>
<tr><td><code>take</code></td><td>1 from avail</td><td>1 in free</td></tr>
<tr><td><code>restock</code> (the truck)</td><td><strong>3 from free</strong> (weight-3 arc) · <strong>inhibitor arc from avail</strong></td><td><strong>3 in avail</strong> (weight-3 arc)</td></tr>
</table></div>
${DG.bicis}
<p>It's a <strong>general</strong> net (weight-3 arcs) with an <strong>inhibitor arc</strong>. Each action in the statement is a transition, and firing is atomic. Reachability graph, with markings (avail, free):</p>
${DG.bicisGrafo}
<p>There are 6 markings and none is dead; after the first restock the net cycles through (3,2), (2,3), (1,4) and (0,5). It is bounded (avail ≤ 5) and live, but not reversible: without returns it never has 5 bikes again.</p>
${sub('5.2 · The guarantees')}
<ul>
<li><strong>No bike can be taken from an empty station:</strong> <code>take</code> has an input arc from <code>avail</code>; if <span class="formula">M(avail) = 0</span>, it isn't enabled.</li>
<li><strong>The truck only restocks an empty station:</strong> the inhibitor arc from <code>avail</code> means <code>restock</code> is only enabled when <span class="formula">M(avail) = 0</span>; while one bike remains, it can't act. And it restocks exactly 3, because of the arc weight.</li>
<li><strong>Capacity is never exceeded:</strong> invariant <span class="formula">avail + free = 5</span>. When avail = 0 there are 5 free docks, so <code>restock</code> can always take its 3.</li>
</ul>
<span class="warn">If returns are added, they must consume a token from <code>free</code> (<code>return</code>: 1 from free → 1 in avail). Without the <code>free</code> place, which is how the study notes model it, a return can leave the station with more than 5 bikes.</span>`,
    R.inhib,
    R.grafo,
  ),

  carga: part(
    `<p>It's fully solved, with the interactive graph, in the charging station topic. The model, in short:</p>
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>wait</code></td><td>Vehicles waiting to charge (3, so the limit of 2 is actually tested)</td><td>3</td></tr>
<tr><td><code>free</code></td><td>Free chargers (rule 1)</td><td>2</td></tr>
<tr><td><code>chg</code></td><td>Vehicles charging</td><td>0</td></tr>
<tr><td><code>quota</code></td><td>Charges that can still start before maintenance (rule 2)</td><td>4</td></tr>
<tr><td><code>done</code></td><td>Charges finished since the last maintenance</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>Consumes</th><th>Produces</th></tr>
<tr><td><code>t1</code> · start charging</td><td>wait, free, quota</td><td>chg</td></tr>
<tr><td><code>t2</code> · finish charging</td><td>chg</td><td>wait, free, done</td></tr>
<tr><td><code>t3</code> · maintenance</td><td><strong>4 from done</strong> (weight 4) · <strong>inhibitor from chg</strong></td><td><strong>4 in quota</strong> (weight 4)</td></tr>
</table></div>
${DG.carga}
<p><strong>5.2</strong> · One execution, with markings (wait, free, chg, quota, done):</p>
<span class="rust">M0 (3,2,0,4,0) -t1-&gt; (2,1,1,3,0) -t1-&gt; (1,0,2,2,0)   free = 0: t1 disabled
   -t2-&gt; (2,1,1,2,1) -t2-&gt; (3,2,0,2,2)
   -t1-&gt; (2,1,1,1,2) -t1-&gt; (1,0,2,0,2)                 quota = 0: no more charges start
   -t2-&gt; (2,1,1,0,3) -t2-&gt; (3,2,0,0,4)                 only t3 enabled
   -t3-&gt; (3,2,0,4,0) = M0</span>
<p><strong>5.3</strong> · Maintenance only happens with no vehicle charging for two reasons: the <strong>inhibitor arc</strong> from <code>chg</code> (t3 is only enabled if <span class="formula">M(chg) = 0</span>) and the <strong>invariant</strong> <span class="formula">quota + chg + done = 4</span>: t3 needs done = 4, which forces chg = 0 and quota = 0, so the station is already empty and no charge can start. Because firing is atomic, no t1 can slip in between t3 looking at <code>chg</code> and running.</p>
<span class="warn">The study notes' model (Pdisp = 2, Pcharging, Pcount = 4, and maintenance with an inhibitor only from Pcharging and 4 output tokens to Pcount) lets maintenance fire at the very start, with nobody charging and no charge done, and then Pcount goes to 8. It's missing the requirement that the 4 charges were completed: an inhibitor from Pcount or, as here, a weight-4 arc from the place of finished charges.</span>`,
    R.carga,
    R.inhib,
  ),

  robots: part(
    `<p><strong>Entities:</strong></p>
<ul>
<li><strong>Order router</strong> (actor): receives each order, works out the store closest to the address and sends it there.</li>
<li><strong>Store</strong> (actor, one per store): receives orders and hands them to its free robots, with a queue of pending ones.</li>
<li><strong>Robot</strong> (actor, several per store): assembles an order; for each product it has to enter that product's stock.</li>
<li><strong>Stock of a product</strong> (actor, one per product and store): the shared resource, and also the <strong>coordinator</strong> of its own mutual exclusion.</li>
</ul>
${DG.robotsActores}
<p><strong>Mutual exclusion: centralized algorithm</strong>, with the Stock actor as its product's coordinator. The robot sends REQUEST; if nobody is inside, Stock answers GRANT; otherwise it queues the request. When done, the robot sends RELEASE and Stock gives GRANT to the head of the queue (FIFO: no starvation). That's 3 messages per access.</p>
${DG.robotsSeq}
<ul>
<li><strong>Why centralized:</strong> the coordinator comes naturally (a product's stock lives in one place), there are few robots per store on a local network, and it costs 3 messages per access versus 2(n − 1) for Ricart-Agrawala. Each product has its own coordinator, so two robots with different products don't wait for each other.</li>
<li><strong>Deadlock:</strong> if a robot needs several products, it asks for them <strong>in id order</strong> and releases them at the end, so there's no circular wait. Simpler still: the robot asks to "take k units" in a single message and Stock handles it in one go; the mailbox already serializes requests, and the actor model itself provides the mutual exclusion.</li>
<li><strong>Failures:</strong> if a robot dies holding the GRANT, Stock uses a <strong>timeout</strong> (a lease): if it doesn't get RELEASE in time, it takes access back and gives it to the next one. But the robot may be slow rather than dead. That's why the GRANT says how long it is valid, and the robot renews it or leaves before it expires; it also carries an increasing number, and Stock rejects anything that arrives with an old one. That way, a late robot doesn't touch the stock when it's already someone else's turn.</li>
</ul>
<p><strong>Messages:</strong> <code>Order(id, address, items)</code> from the router to the store; <code>Assemble(order)</code> from the store to a robot; <code>Request</code>, <code>Grant(n, expires)</code> and <code>Release(n, units)</code> between robot and stock; <code>OrderReady(id)</code> from the robot to the store.</p>`,
    R.em,
    R.actores,
  ),

  drones: part(
    `<p><strong>Assumptions</strong> (worth writing down): each mission takes off and lands as a unit, so there is one takeoff and one landing per mission, also for mapping (its 2 drones leave together). Since identity isn't modelled, drones and batteries in flight have no places of their own: a token in <code>flightR</code> stands for 1 drone and 1 battery, and one in <code>flightM</code> for 2 and 2.</p>
${sub('1.1 a) to c) Places, transitions and initial marking')}
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>drones</code></td><td>Drones available at the base</td><td>3</td></tr>
<tr><td><code>charged</code></td><td>Charged batteries, ready to assign</td><td>3</td></tr>
<tr><td><code>flat</code></td><td>Flat batteries, waiting for a charger</td><td>0</td></tr>
<tr><td><code>charging</code></td><td>Batteries being recharged</td><td>0</td></tr>
<tr><td><code>chargers</code></td><td>Free chargers</td><td>2</td></tr>
<tr><td><code>runway</code></td><td>Runway free</td><td>1</td></tr>
<tr><td><code>flightR</code></td><td>Reconnaissance missions in flight</td><td>0</td></tr>
<tr><td><code>flightM</code></td><td>Mapping missions in flight</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>Consumes</th><th>Produces</th></tr>
<tr><td><code>takeoffR</code> · a reconnaissance takes off</td><td>drones, charged, runway</td><td>flightR, runway</td></tr>
<tr><td><code>landR</code> · a reconnaissance lands</td><td>flightR, runway</td><td>drones, flat, runway</td></tr>
<tr><td><code>takeoffM</code> · a mapping mission takes off</td><td><strong>2 from drones</strong> and <strong>2 from charged</strong> (weight-2 arcs), runway</td><td>flightM, runway</td></tr>
<tr><td><code>landM</code> · a mapping mission lands</td><td>flightM, runway</td><td><strong>2 in drones</strong> and <strong>2 in flat</strong> (weight 2), runway</td></tr>
<tr><td><code>startCharge</code> · a recharge starts</td><td>flat, chargers</td><td>charging</td></tr>
<tr><td><code>endCharge</code> · a recharge ends</td><td>charging</td><td>charged, chargers</td></tr>
</table></div>
${DG.drones}
<p>Arcs without a weight have weight 1. Initial marking: <span class="formula">M₀ = (drones 3, charged 3, flat 0, charging 0, chargers 2, runway 1, flightR 0, flightM 0)</span>.</p>
<p>It is a <strong>general</strong> net because of the weight-2 arcs: <code>takeoffM</code> takes the 2 drones and the 2 batteries in a single atomic firing, which is what "simultaneously" asks for. If it took them one at a time there would be hold and wait: three mapping missions with one drone and one battery each would wait for each other forever.</p>
${sub('1.1 d) The runway and the chargers')}
<ul>
<li><strong>Runway:</strong> a place with 1 token. Each takeoff and each landing takes it and gives it back in the same firing (an arc in and an arc out). So there are never two takeoffs or landings at once, but the runway isn't held during the flight. If a mission kept the runway until it landed, only one mission could be in the air: that would be the artificial mutual exclusion the statement forbids. With one firing at a time, atomicity is already enough; the place makes it explicit and keeps guaranteeing it even if independent transitions fire together.</li>
<li><strong>Chargers:</strong> a place with 2 tokens. <code>startCharge</code> takes one and <code>endCharge</code> gives it back; since start and end are separate events, the charger does stay busy between the two, and there are never more than 2 recharges at once.</li>
<li>Recharges don't touch the runway or the flight places, so batteries can be recharged while missions are in the air, and no place is used by every transition: there is no fictitious resource serializing the system. A battery in <code>charging</code> isn't in <code>charged</code>, so it can't be assigned to a mission.</li>
</ul>
<p><strong>Invariants</strong>, which hold in every reachable marking and are used below:</p>
<ul>
<li>Drones: <span class="formula">drones + flightR + 2·flightM = 3</span></li>
<li>Batteries: <span class="formula">charged + flat + charging + flightR + 2·flightM = 3</span></li>
<li>Chargers: <span class="formula">chargers + charging = 2</span>, and runway: <span class="formula">runway = 1</span></li>
</ul>
${sub('1.2 a) Can it end up with no enabled transition?')}
<p><strong>No.</strong> Suppose a marking with no enabled transition:</p>
<ol>
<li><code>endCharge</code> isn't enabled, so <code>charging = 0</code>, and by the invariant, <code>chargers = 2</code>.</li>
<li><code>startCharge</code> isn't enabled with 2 free chargers, so <code>flat = 0</code>.</li>
<li>The runway is always free, so if nothing can land it's because nothing is in flight: <code>flightR = flightM = 0</code>.</li>
<li>Then, by the invariants, <code>drones = 3</code> and <code>charged = 3</code>, and <code>takeoffR</code> is enabled. Contradiction.</li>
</ol>
<p>Intuitively: every busy resource is freed without needing anything else. A mission in flight can always land, because the runway is never held, and a recharge in progress can always finish. The reachability graph confirms it: it has 23 markings, none of them dead, and M₀ can be reached again from all of them, so the net is reversible and live.</p>
${sub('1.2 b) And starvation of mapping?')}
<p><strong>No.</strong> Freedom from deadlock is a <strong>safety</strong> property: it says the system can always do something, not that every mission makes progress. A mapping mission eventually taking off is <strong>liveness</strong> (freedom from starvation). Mapping needs 2 drones and 2 charged batteries <strong>at the same time</strong>, and reconnaissance missions can prevent that forever. With markings written as (drones, charged, flat, charging · flightR):</p>
<span class="rust">M0  (3, 3, 0, 0 · 0)                   takeoffM enabled
    -takeoffR-&gt;    (2, 2, 0, 0 · 1)
    -takeoffR-&gt;    (1, 1, 0, 0 · 2)    two reconnaissance missions in flight
    -landR-&gt;       (2, 1, 1, 0 · 1)    2 drones, but only 1 charged battery
    -takeoffR-&gt;    (1, 0, 1, 0 · 2)
    -startCharge-&gt; (1, 0, 0, 1 · 2)
    -endCharge-&gt;   (1, 1, 0, 0 · 2)    same as the third line: the cycle repeats</span>
<p>From the third marking on, <code>takeoffM</code> is never enabled again: there are never 2 drones and 2 charged batteries at once. The system never gets stuck, but the mapping mission waits forever: <strong>starvation</strong>. Not even a fair scheduler prevents it, because <code>takeoffM</code> isn't enabled in any of those markings. The net being live only says that <code>takeoffM</code> <em>can</em> fire again from any marking, not that it will.</p>
<span class="tip">Preventing it takes a policy the statement leaves out of the model: for example, a "mapping pending" place with an inhibitor arc to <code>takeoffR</code>, so that no new reconnaissance takes off while a mapping mission is waiting.</span>`,
    R.petri,
    R.grafo,
    R.carga,
    R.correcto,
  ),

  canciones: part(
    `${sub('4.1 The design')}
<div class="tablewrap"><table>
<tr><th>Actor</th><th>Responsibility</th><th>Internal state</th></tr>
<tr><td><strong>Coordinator</strong> (one)</td><td>Receives the editors' operations and forwards them to the song's actor; if the song has no actor yet, it creates one. It only routes: it doesn't apply changes or wait for replies.</td><td><code>songs: id → Addr&lt;Song&gt;</code> and the audit's address.</td></tr>
<tr><td><strong>Song</strong> (one per song)</td><td>Sole owner of its song's state. Applies, queries and undoes changes one at a time, in the order they reach its mailbox; replies to the editor and sends each confirmed change to the audit.</td><td><code>id</code>, <code>tracks</code>, <code>metadata</code>, <code>version</code>, <code>history</code> (the applied changes, the last one on top, for undo) and the audit's address.</td></tr>
<tr><td><strong>Audit</strong> (one, or a pool)</td><td>Records a copy of each confirmed change. Nobody waits for its reply: if it falls behind, messages just pile up in its mailbox.</td><td>The change log.</td></tr>
<tr><td><strong>Editor</strong> (one per connected user)</td><td>Sends operations and receives the confirmation or the rejection.</td><td>Its pending operations, by <code>op_id</code>.</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Message</th><th>Fields</th><th>From → to</th></tr>
<tr><td><code>ApplyChange</code></td><td><code>op_id</code>, <code>song_id</code>, <code>data</code>, <code>editor</code> (the address to reply to)</td><td>Editor → Coordinator → Song</td></tr>
<tr><td><code>GetVersion</code></td><td><code>op_id</code>, <code>song_id</code>, <code>editor</code></td><td>Editor → Coordinator → Song</td></tr>
<tr><td><code>UndoLastChange</code></td><td><code>op_id</code>, <code>song_id</code>, <code>editor</code></td><td>Editor → Coordinator → Song</td></tr>
<tr><td><code>Confirmed</code></td><td><code>op_id</code>, <code>song_id</code>, <code>version</code></td><td>Song → Editor</td></tr>
<tr><td><code>Rejected</code></td><td><code>op_id</code>, <code>song_id</code>, <code>reason</code></td><td>Song → Editor</td></tr>
<tr><td><code>Version</code></td><td><code>op_id</code>, <code>song_id</code>, <code>version</code></td><td>Song → Editor</td></tr>
<tr><td><code>ChangeConfirmed</code></td><td><code>song_id</code>, <code>op_id</code>, <code>version</code>, <code>data</code></td><td>Song → Audit</td></tr>
</table></div>
${DG.cancionesActores}
<p>Two editors change the same song almost at once:</p>
${DG.cancionesSeq}
<div class="tablewrap"><table>
<tr><th>Rule</th><th>How it's met</th></tr>
<tr><td>Changes to one song, one at a time and in arrival order</td><td>There is a single actor per song, and an actor handles one message at a time, in its mailbox's order.</td></tr>
<tr><td>Different songs, in parallel</td><td>Each song is a different actor. They are spread over several Arbiters (threads) so they really run in parallel, and the coordinator only forwards, without waiting for anyone.</td></tr>
<tr><td>No shared mutable memory</td><td>Each piece of state lives in a single actor, and messages carry immutable data or are moved (ownership).</td></tr>
<tr><td>Confirmation or rejection to the editor</td><td>Each operation carries the editor's address, and the song replies directly with its <code>op_id</code>.</td></tr>
<tr><td>A delayed audit that doesn't serialize</td><td>The song sends it <code>ChangeConfirmed</code> with <code>do_send</code>, after confirming and without waiting for a reply. If the audit falls behind, the songs carry on; if needed, it becomes a pool (<code>SyncArbiter</code>).</td></tr>
<tr><td>No guarantee on crashes</td><td>Whatever was in the audit's mailbox may be lost. The statement accepts that, so there's no need to persist it.</td></tr>
</table></div>
<p><strong>Why the coordinator is needed:</strong></p>
<ul>
<li>It isn't there to synchronize: each song's mailbox already makes its changes go one at a time and in order, and two different songs have nothing to synchronize with each other.</li>
<li><strong>Finding the actor.</strong> An operation carries a <code>song_id</code>, not an address. Sending a message to an actor takes its <code>Addr</code>, so someone has to hold the map <code>id → Addr&lt;Song&gt;</code>.</li>
<li><strong>Creating it exactly once.</strong> Songs appear while the system runs. If two editors opened the same song at once and each created its actor, there would be two actors with two copies of the state: changes would no longer go one at a time and the versions would diverge. Avoiding that without a coordinator means sharing the map behind a Mutex, which is the shared mutable memory the statement rules out. The coordinator keeps the map as private state and handles one message at a time, so "does it have an actor? if not, create one" can't be interleaved.</li>
<li><strong>Without a coordinator</strong> it only works if the songs are fixed and known at startup: all the actors are created up front and each editor gets the map, which never changes and so can be shared.</li>
<li><strong>It isn't a bottleneck:</strong> it serializes the routing, not the processing. For each message it only looks up the map and calls <code>do_send</code>, without waiting for the song. If needed, the editor can ask for the address once and then talk to the song directly (at the risk of it going stale if that actor is stopped or restarted), or the songs can be split among several coordinators by <code>hash(id) % N</code>.</li>
</ul>
${sub('4.2 The Song actor')}
<span class="rust">actor Song
  state (private):
    id, tracks, metadata
    version: integer = 0
    history: stack of (op_id, previous state)      // for undo
    audit: Addr&lt;Audit&gt;

  on ApplyChange { op_id, data, editor }:
    if data can't be applied to the current state:
      editor.send(Rejected { op_id, id, reason })
      return
    history.push((op_id, (tracks, metadata)))
    apply data to tracks and metadata
    version := version + 1
    editor.send(Confirmed { op_id, id, version })
    audit.send(ChangeConfirmed { id, op_id, version, data })      // no waiting

  on GetVersion { op_id, editor }:
    editor.send(Version { op_id, id, version })

  on UndoLastChange { op_id, editor }:
    if history is empty:
      editor.send(Rejected { op_id, id, reason: "nothing to undo" })
      return
    (undone, previous) := history.pop()
    (tracks, metadata) := previous
    version := version + 1                         // undoing is a change too
    editor.send(Confirmed { op_id, id, version })
    audit.send(ChangeConfirmed { id, op_id, version, data: Undoes(undone) })</span>
<ul>
<li>Undo <strong>increments</strong> the version instead of decrementing it: otherwise two different states would share a number, and an editor who had queried that version wouldn't notice the change.</li>
<li>Saving the previous state is the simplest option; if songs are large, the inverse change is saved instead.</li>
<li>Since each operation carries an <code>op_id</code>, the actor can remember the last ones it processed and, if a duplicate arrives (an editor retrying), resend the same reply without applying it twice.</li>
</ul>
<p><strong>Why no Mutex is needed:</strong></p>
<ul>
<li>The state is <strong>private</strong>: nobody else holds a reference to it. Editors and the coordinator only have the actor's address, and the only way to touch the state is to send it a message.</li>
<li>The actor handles <strong>one message at a time</strong>: a handler finishes before the next one starts, so there are never two simultaneous accesses to the state and no race conditions. The mailbox acts as an implicit mutual exclusion, and in arrival order too, which is exactly what the first rule asks for.</li>
<li>In Actix it shows in the types: the handler gets <code>&amp;mut self</code>, and the framework never runs two handlers of the same actor at once. Messages are moved (ownership), so no memory is shared with the sender either.</li>
</ul>
<span class="warn">This holds as long as the handler makes the whole change in one go. If it spawned a future that touches the state later (for example with <code>ctx.spawn</code>), other messages could be handled in between.</span>`,
    R.actores,
    R.actix,
  ),
};

/* ================================================================ */
/* The finals                                                       */
/* ================================================================ */

/** the step-by-step solved exercises, before the finals: a booking one with transactions and one with a Petri net */
const PASAJES: Final = {
  title: 'Solved exercise: buying plane tickets with 2PL',
  short: 'Tickets',
  note: 'A final-exam style exercise solved step by step. It brings together two-phase locking, deadlocks and two-phase commit, and it is the basis of the booking exercises that come up in almost every final.',
  ejs: [
    {
      k: ['diseno'],
      q: 'An airline sells tickets online. Buying one means <strong>reserving the seat</strong> in the flights system and <strong>charging the customer</strong> in the payments system, which debits their account and credits the airline. Many customers buy at the same time. Propose a solution with a transaction model using <strong>two-phase locking</strong>.',
      a: ans(
        part(
          `<p><strong>What can go wrong without concurrency control:</strong></p>
<ul>
<li><strong>Overbooking</strong>: two customers see seat 12A free, both buy it and the last one overwrites the first (a <em>lost update</em>).</li>
<li><strong>Half-done state</strong>: the seat is reserved but the charge fails, or the customer is charged and there's no seat.</li>
<li><strong>Inconsistent balance</strong>: two purchases by the same customer read the same balance and debit only once.</li>
</ul>
<p><strong>1 · The transaction with strict 2PL</strong> (on a single system, to start with):</p>
<span class="rust">buy(customer, flight, num, price):
  BEGIN TRANSACTION

  // growing phase: ALL the locks are taken, in a global order
  write_lock(seat[flight, num])
  write_lock(account[customer])
  write_lock(account[airline])
  // locked point: no more locks are taken

  if seat[flight, num].status != FREE:      ABORT   // someone else bought it first
  if account[customer].balance &lt; price:     ABORT   // insufficient funds

  seat[flight, num].status    = SOLD
  seat[flight, num].passenger = customer
  account[customer].balance -= price
  account[airline].balance  += price

  END TRANSACTION   // commit: written to the log (WAL)

  // shrinking phase: in STRICT 2PL only after the commit
  unlock(seat[flight, num], account[customer], account[airline])</span>
<p>If there's an <code>ABORT</code>, the changes are undone by reading the log backwards and the locks are released.</p>
<p><strong>Why it works:</strong></p>
<ul>
<li>If two customers want 12A, the second one <strong>blocks</strong> on <code>write_lock</code> until the first one commits. When it gets in it sees the seat <code>SOLD</code> and aborts: no overbooking. The "is it free" check is done <strong>with the lock held</strong>, never before.</li>
<li>2PL guarantees that transactions are <strong>serializable</strong>: the result is the same as if the purchases had been made one at a time, in the order of their locked points.</li>
<li>Being <strong>strict</strong> (releasing after the commit) prevents another transaction from reading a seat "sold" by a purchase that later aborts because its payment was rejected. So there are no dirty reads or cascading aborts.</li>
<li>The <strong>write lock is taken directly</strong> on the seat. If two transactions took a read lock to look and then wanted to upgrade it to write, they would wait for each other: the classic lock-conversion deadlock.</li>
</ul>
<p><strong>2 · Deadlocks.</strong> 2PL doesn't prevent them. If one family buys 12A and 12B while another buys 12B and 12A, each takes one seat and waits for the other. There are three ways to handle it:</p>
<ul>
<li><strong>Global lock order</strong>, the simplest: always seats before accounts, seats sorted by number and, among the accounts, the customer's first and the airline's last. That breaks Coffman's circular wait.</li>
<li><strong>Wait-die or wound-wait</strong> with timestamps, if you can't know in advance which locks will be needed.</li>
<li><strong>Timeout</strong>: if a lock is waited on for too long, abort and retry.</li>
</ul>
<p><strong>3 · Granularity.</strong> You lock <strong>each seat</strong>, not the whole flight: one lock per flight would serialize every purchase on that flight even for different seats. Queries like "show the seat map" can read without a lock, or with shared read locks. What matters is that the purchase <strong>checks again</strong> with the write lock held.</p>
<p><strong>4 · Payment lives in another system: 2PL + 2PC.</strong> If flights and payments are separate systems, each applies 2PL to its own data. So that the seat and the charge are confirmed <strong>both or neither</strong>, the purchasing service coordinates with <strong>two-phase commit</strong>:</p>
<ol>
<li><strong>PREPARE</strong> to both. Flights takes the seat lock, checks it's free, writes the reservation to its log and votes YES. Payments takes the account lock, checks the funds, writes it to its log and votes YES. Both <strong>keep the locks</strong>.</li>
<li>If both voted YES → <strong>COMMIT</strong>: each applies the changes and only then releases the locks (strict 2PL). If either voted NO or didn't reply → <strong>ABORT</strong>: both undo and release.</li>
</ol>
<span class="warn">The cost of combining them: between the vote and the decision, the seat and the account are <strong>locked</strong>. If the coordinator crashes at that moment, the seat stays stuck until it comes back (2PC is blocking). That's why transactions have to be short, and in practice timeouts are added.</span>
<span class="tip">Why 2PL and not optimistic here: in a high-demand sale (a big sale event, a flight that sells out) many customers fight over the same seats. With optimistic control almost every purchase would abort at validation and retry. With 2PL they queue up and the one arriving late finds out right away that the seat is gone.</span>
<p><strong>5 · Temporary hold with expiry.</strong> The final-exam variants (bus tickets, restaurant tables) add a step between <em>choosing</em> and <em>paying</em>: the seat is <strong>provisionally reserved</strong> while the user pays, with a deadline (for example, 5 minutes). It's not a good idea to hold a lock for those minutes, because the user may take long or leave. It's split into <strong>short transactions</strong>:</p>
<span class="rust">reserve(customer, seat):                 // short transaction with strict 2PL
  write_lock(seat)
  if seat.status != FREE:  ABORT
  seat.status = RESERVED
  seat.customer = customer
  seat.expires = now + 5 min
  COMMIT; unlock(seat)

pay(customer, seat):                     // 2PC between seats and payments
  PREPARE seats:    lock, RESERVED by this customer and not expired?
  PREPARE payments: account lock, are there funds?
  all YES → COMMIT: seat SOLD + charge
  any NO or timeout → ABORT

release_expired():                       // periodic, also under the lock
  for seat in seats:
    write_lock(seat)                       // without it, it races with pay()
    if seat.status == RESERVED and seat.expires &lt; now:
      seat.status = FREE
    unlock(seat)</span>
<p><strong>Entities and messages</strong>: the <em>customer</em> talks to the <em>purchasing service</em>, which is the 2PC coordinator; the participants are the <em>seats system</em> and the <em>payments system</em>. Messages: RESERVE / OK or UNAVAILABLE, PAY, PREPARE, YES / NO, COMMIT / ABORT, ACK.</p>
<p><strong>Success and failure cases</strong> (what they ask you to explain):</p>
<div class="tablewrap"><table>
<tr><th>Case</th><th>What happens</th></tr>
<tr><td>✅ Normal purchase</td><td>Reservation OK, pays within the deadline, both participants vote YES, COMMIT: the seat is <code>SOLD</code> and the charge is made.</td></tr>
<tr><td>✅ Two users want the last seat</td><td>The first one to take the lock reserves it. The second blocks on the lock, then sees <code>RESERVED</code> and gets UNAVAILABLE. No overbooking.</td></tr>
<tr><td>❌ Payment rejected</td><td>Payments votes NO and the coordinator sends ABORT to everyone. The seat stays <code>RESERVED</code> until it expires: the user can try another card and, if they don't pay in time, it goes back to <code>FREE</code>. No seat stays reserved forever and there's no charge without a seat.</td></tr>
<tr><td>❌ The deadline expires</td><td>The user doesn't pay in time: the reservation expires and the seat goes back to <code>FREE</code>. If they try to pay later, the "not expired" check fails in the PREPARE and they aren't charged.</td></tr>
<tr><td>❌ The lock server or the coordinator crashes</td><td>Locks and reservations have an <strong>expiry</strong>, so they aren't held forever. The exception is the locks of a participant that has already voted YES: those don't expire, because the decision may be COMMIT. If the coordinator crashes in the middle of 2PC, the ones that voted YES wait with their locks held; when it comes back, the coordinator reads its <strong>log</strong> and resends the decision. To avoid depending on a single node, the service is replicated and, if the leader crashes, another one is elected (bully or ring).</td></tr>
<tr><td>❌ A participant crashes after voting YES</td><td>When it comes back it reads its log, sees it was "prepared" and asks the coordinator for the decision: it can't decide on its own.</td></tr>
</table></div>`,
          R.twopl,
          R.dl,
          R.waitdie,
          R.twopc,
        ),
      ),
    },
  ],
};

const CARGA: Final = {
  title: 'Solved exercise: a charging station as a Petri net',
  short: 'Charging station',
  note: 'Exercise 5 of a final, solved step by step: weighted arcs, an inhibitor arc, the reachability graph and the invariants. At the foot of the topic is the reachability graph of the solution, to walk through by firing transitions.',
  widget: 'reach-carga',
  ejs: [
    {
      k: ['petriModelo'],
      q: `<p>An electric-vehicle charging station works under these rules:</p>
<ol>
<li>Up to <strong>2 vehicles</strong> can charge at the same time.</li>
<li>Once the station has completed <strong>4 charges in a row</strong>, a technician must do <strong>maintenance</strong> before new charges are allowed.</li>
<li>Maintenance can only be done if <strong>no vehicle is charging</strong>.</li>
<li>"Start charge", "finish charge" and "do maintenance" are <strong>atomic</strong>.</li>
</ol>
<p>You're asked to model it with a Petri net, show a reachability graph and explain how the model guarantees rule 3.</p>`,
      a: ans(
        part(
          `<p><strong>5.1 · The model.</strong> Atomic actions are transitions and the statement's "counters" are places with tokens. I use 3 vehicles, so the 2-charger rule is actually put to the test:</p>
<div class="tablewrap"><table>
<tr><th>Place</th><th>Meaning</th><th>M₀</th></tr>
<tr><td><code>wait</code></td><td>Vehicles waiting to charge</td><td>3</td></tr>
<tr><td><code>free</code></td><td>Free chargers (rule 1)</td><td>2</td></tr>
<tr><td><code>chg</code></td><td>Vehicles charging</td><td>0</td></tr>
<tr><td><code>quota</code></td><td>Charges that can still start before maintenance (rule 2)</td><td>4</td></tr>
<tr><td><code>done</code></td><td>Charges finished since the last maintenance</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>Consumes</th><th>Produces</th></tr>
<tr><td><code>t1</code> · start charge</td><td>1 from wait, 1 from free, 1 from quota</td><td>1 in chg</td></tr>
<tr><td><code>t2</code> · finish charge</td><td>1 from chg</td><td>1 in wait (the vehicle leaves and may come back), 1 in free, 1 in done</td></tr>
<tr><td><code>t3</code> · do maintenance</td><td><strong>4 from done</strong> (arc of weight 4) · <strong>inhibitor arc from chg</strong></td><td><strong>4 in quota</strong> (arc of weight 4)</td></tr>
</table></div>
<p>It is a <strong>general</strong> net, because it has weights, with an <strong>inhibitor arc</strong>. It is also loaded, with full names, in the simulator of the Petri nets section (preset "Charging station").</p>
<p><strong>Interpreting "4 charges in a row":</strong> the <code>quota</code> place lets at most 4 charges <strong>start</strong> between two maintenances. Without it, with 3 finished charges and 1 in progress a fifth one could start, and the station would go past 4 charges before maintenance. It's worth stating this decision in the exam.</p>
<p><strong>5.2 · Reachability graph.</strong> One possible run, with markings <span class="formula">(wait, free, chg, quota, done)</span>:</p>
<span class="rust">M0 (3,2,0,4,0) -t1-> (2,1,1,3,0) -t1-> (1,0,2,2,0)   free = 0: t1 disabled
   -t2-> (2,1,1,2,1) -t2-> (3,2,0,2,2)
   -t1-> (2,1,1,1,2) -t1-> (1,0,2,0,2)                 quota = 0: no more charges start
   -t2-> (2,1,1,0,3) -t2-> (3,2,0,0,4)                 only t3 enabled
   -t3-> (3,2,0,4,0) = M0</span>
<p>The <strong>BFS</strong> button of the simulator at the foot of this topic shows the full graph: <strong>12 markings</strong>, none of them dead. The net is <strong>live</strong>, <strong>bounded</strong> (no place goes above 4 tokens) and <strong>reversible</strong>, because M₀ can always be reached again.</p>
<p><strong>5.3 · Why maintenance only happens with no vehicles charging.</strong> There are two guarantees:</p>
<ul>
<li><strong>The inhibitor arc</strong> from <code>chg</code> to <code>t3</code>: t3 is only enabled if <span class="formula">M(chg) = 0</span>. It's rule 3 written straight into the net.</li>
<li><strong>The invariants</strong>, visible in every marking of the graph:
<ul>
<li><span class="formula">free + chg = 2</span>: never more than 2 charging (rule 1).</li>
<li><span class="formula">quota + chg + done = 4</span>: t3 needs <span class="formula">done = 4</span>, and that forces <span class="formula">chg = 0</span> and <span class="formula">quota = 0</span>. When maintenance is due, the station is already empty and no new charges can start (rule 2).</li>
<li><span class="formula">wait + chg = 3</span>: vehicles are neither created nor lost.</li>
</ul></li>
</ul>
<p>Because firing is atomic, no t1 can sneak in between t3 "looking at" <code>chg</code> and firing. It's the same guarantee as rule 4 of the statement.</p>
<p><strong>Variant from another exam:</strong> technicians run diagnostics on a database, up to <strong>3 at a time</strong>; after <strong>3 diagnostics</strong> an engineer has to apply a patch, and can't patch while technicians are working (nor vice versa). It's <strong>the same net</strong> with other numbers: <code>free</code> = 3 free slots on the database, <code>quota</code> = 3, arcs of <strong>weight 3</strong> on "apply patch" and the same inhibitor from "diagnosing". The "vice versa" comes for free: the patch requires nobody to be diagnosing, and until it's applied <code>quota</code> = 0, so no diagnostic can start. If the patch took time, you'd split it into "start patch" → place "patching" → "finish patch", and "start diagnostic" gets an inhibitor from "patching".</p>
<span class="tip">Recipe for these exercises: (1) each <strong>atomic action</strong> is a transition; (2) each <strong>resource or counter</strong> is a place with tokens: chargers, quota; (3) "wait for N" is modelled with an <strong>arc of weight N</strong>; (4) "only if nobody is there" is modelled with an <strong>inhibitor arc</strong>; (5) verify with the reachability graph and write down the <strong>invariants</strong>, which are the best justification.</span>`,
          R.petri,
          R.grafo,
          R.inhib,
        ),
      ),
    },
  ],
};

const FINALS: Final[] = [
  {
    title: 'Final 1 · 2nd term 2024',
    short: 'F1 2C24',
    ejs: [
      {
        k: ['sc'],
        q: `Critical section.${parts(
          '1) Clearly explain the definition of the critical section problem: how the model program is defined and what its correctness specifications are.',
          '2) Why do correctness criteria matter?',
        )}`,
        a: ans(sub('1) The problem and the model program'), A.scDef, sub('2) Why the criteria matter'), A.scImportancia),
      },
      {
        k: ['petri'],
        q: `Petri nets.${parts(
          '1) Describe what is meant by an ordinary Petri net and by a general Petri net.',
          '2) What is the reachability graph? Draw an example and explain it.',
          '3) Draw a Petri net that models a producer and a consumer with a bounded buffer.',
        )}`,
        a: ans(sub('1) Ordinary and general'), A.petriDef, sub('2) Reachability graph'), A.grafo, sub('3) Bounded-buffer producer-consumer'), A.prodCons),
      },
      {
        k: ['redes'],
        q: `Networks.${parts(
          "1) Describe the layers of ISO's OSI model, explaining each one's goals and characteristics.",
          '2) What are sockets and what concurrency model do they implement?',
        )}`,
        a: ans(sub('1) The OSI model'), A.osi, sub('2) Sockets'), A.socket),
      },
      {
        k: ['amb'],
        q: `Distributed environments.${parts(
          '1) List the kinds of events considered in a distributed environment.',
          "2) Explain how an algorithm's cost and complexity are computed in a distributed environment, and compare with a centralized system.",
          "3) What makes up a unit's internal state, and how can it change?",
        )}`,
        a: ans(sub('1) Kinds of events'), A.eventos, sub('2) Cost and complexity'), A.costo, sub('3) Internal state'), A.estadoInterno),
      },
      {
        k: ['diseno'],
        q: 'Design. A ticketing system for concerts: people pick a concert and date, the system shows the available seats, they choose which ones they want and go to checkout, where they pay and receive digital tickets. Propose a transactional scheme: how it is used and which problems it solves. Draw a diagram of the entities and the messages they exchange, with success and failure cases.',
        a: ans(D.conciertos),
      },
    ],
  },
  {
    title: 'Final 2 · 2nd term 2024',
    short: 'F2 2C24',
    ejs: [
      {
        k: ['sc'],
        q: 'Explain safety and liveness properties, and which properties belong to each kind.',
        a: ans(A.safetyLiveness),
      },
      {
        k: ['async'],
        q: 'Explain asynchronous programming, compare it with threads, give advantages and disadvantages of each and an example use of each.',
        a: ans(sub('What it is'), A.asyncQue, sub('Compared with threads'), A.asyncVsThreads, sub('Example uses'), A.asyncUsos),
      },
      {
        k: ['deadlock'],
        q: 'Explain what a deadlock is and the distributed deadlock detection algorithm, and draw an example of the algorithm.',
        a: ans(sub('Deadlock'), A.dlDef, sub('Distributed detection, with an example'), A.dlProbe, A.dlQueHacer),
      },
      {
        k: ['fj'],
        q: 'Explain fork-join and work stealing, and why work stealing beats a single task queue.',
        a: ans(A.forkjoin),
      },
      {
        k: ['diseno'],
        q: 'Design. As in the previous final, a transactional scheme, now for selling plane tickets, where some seats have an extra payment that must be processed.',
        a: ans(D.aviones),
      },
    ],
  },
  {
    title: 'Final 3 · 2nd term 2024',
    short: 'F3 2C24',
    ejs: [
      {
        k: ['sc'],
        q: `Critical section.${parts('a) Define the critical section problem.', 'b) State the three correctness properties it must satisfy.')}`,
        a: ans(A.scDef),
      },
      {
        k: ['modelos'],
        q: `Compare the mutual exclusion (shared state), fork-join, message passing and actor models.${parts(
          'a) Compare them.',
          'b) Give the advantages and disadvantages of each.',
          'c) Give example uses of each and why it fits.',
        )}`,
        a: ans(A.modelos),
      },
      {
        k: ['actores'],
        q: `Actor model.${parts('a) Explain the actor model and its components.', 'b) Explain what the Arbiter is.', 'c) Explain what the context is.')}`,
        a: ans(sub('a) The model'), A.actoresMotivacion, A.actoresCaract, sub('b) Arbiter'), A.arbiter, sub('c) Context'), A.contexto),
      },
      {
        k: ['tx', 'cc'],
        q: `Transactions.${parts(
          'a) Explain two-phase commit, with its advantages and disadvantages.',
          'b) Explain optimistic concurrency, give a use case and explain why it fits.',
        )}`,
        a: ans(sub('a) Two-phase commit'), A.twoPC, sub('b) Optimistic concurrency'), A.occ),
      },
      {
        k: ['diseno'],
        q: 'Design. The same as in the other finals, but with hotel room bookings.',
        a: ans(D.hotel),
      },
    ],
  },
  {
    title: 'Final 4 · 2nd term 2024',
    short: 'F4 2C24',
    note: 'Statement reconstructed from memory by someone who sat it: exercise 4 had one more part nobody remembers.',
    ejs: [
      {
        k: ['fj'],
        q: 'Fork-join, work stealing, and what the problem is with a single task queue.',
        a: ans(A.forkjoin),
      },
      {
        k: ['deadlock'],
        q: 'Deadlocks and prevention algorithms in distributed systems.',
        a: ans(sub('Deadlock in a distributed system'), A.dlDef, sub('Prevention'), A.dlPrev),
      },
      {
        k: ['redes'],
        q: 'Sockets: what they are and what kinds there are. Differences between Rust channels and Unix sockets.',
        a: ans(sub('What a socket is'), A.socket, A.socketTipos),
      },
      {
        k: ['amb'],
        q: 'The entity and its capabilities. What is meant by a time restriction?',
        a: ans(A.entidad),
      },
      {
        k: ['petriModelo'],
        q: `A bike station with room for 5 bikes: a bike can only be taken if at least one is available; a truck restocks 3 bikes every time the station becomes empty, and it can't restock while bikes remain. Taking and restocking are atomic actions.${parts(
          '5.1) Model it with a Petri net: places with their initial marks, transitions and arcs.',
          "5.2) Explain why a bike can't be taken from an empty station and why the truck only acts when it is empty.",
        )}`,
        a: ans(D.bicis),
      },
    ],
  },
  {
    title: 'Final 5 · 2nd term 2024',
    short: 'F5 2C24',
    ejs: [
      {
        k: ['async'],
        q: 'Explain asynchronous programming, how it differs from threads, and examples where one or the other fits better.',
        a: ans(sub('What it is'), A.asyncQue, sub('Differences with threads'), A.asyncVsThreads, sub('When each one fits'), A.asyncUsos),
      },
      {
        k: ['sem'],
        q: 'Explain what a monitor is and how it differs from a semaphore.',
        a: ans(sub('What a monitor is'), A.monitorQue, sub('Differences with a semaphore'), A.monitorVsSem),
      },
      {
        k: ['petri'],
        q: "Explain what a Petri net's input and output functions and reachability graph are, and build the net of a client-server communication.",
        a: ans(sub('Input and output functions'), A.petriIO, sub('Reachability graph'), A.grafo, sub('Client-server net'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['deadlock'],
        q: 'Explain the distributed deadlock detection algorithm and the differences between prevention and detection.',
        a: ans(sub('Distributed detection'), A.dlProbe, A.dlQueHacer, sub('Prevention and detection'), A.dlPrev),
      },
      {
        k: ['diseno', 'actores'],
        q: "Design a distributed concurrent system to handle a store's orders using actors: detail the messages and the resilience and data persistence mechanisms.",
        a: ans(D.tiendaActores),
      },
    ],
  },
  {
    title: 'Final 1 · 1st term 2025',
    short: 'F1 1C25',
    ejs: [
      {
        k: ['redes'],
        q: 'Describe the layers of the OSI model. What a socket is and what model it implements.',
        a: ans(sub('The OSI model'), A.osi, sub('Socket'), A.socket),
      },
      {
        k: ['problemas'],
        q: 'Describe busy waiting, race conditions, deadlock and starvation, and compare them.',
        a: ans(A.problemas),
      },
      {
        k: ['amb'],
        q: 'Entities: which events they respond to, what their internal state is and how it changes.',
        a: ans(sub('Events'), A.eventos, sub('Internal state and how it changes'), A.estadoInterno),
      },
      {
        k: ['deadlock'],
        q: 'How deadlocks are identified in a distributed environment. Draw a diagram, and explain what to do when one is detected.',
        a: ans(A.dlDef, sub('Identifying them'), A.dlCentral, A.dlProbe, sub('When one is detected'), A.dlQueHacer),
      },
      {
        k: ['diseno'],
        q: 'Transactional model of a website to buy bus tickets. A written diagram or a scheme, with two success cases and two failure cases.',
        a: ans(D.colectivos),
      },
    ],
  },
  {
    title: 'Final 2 · 1st term 2025',
    short: 'F2 1C25',
    ejs: [
      {
        k: ['fj'],
        q: 'Fork-join: definition; what work stealing is and why it beats a single task queue.',
        a: ans(A.forkjoin),
      },
      {
        k: ['petri'],
        q: 'Petri nets: definition and what they are for, ordinary vs general, definition of the reachability graph with an example, and the net of a bounded-buffer producer-consumer.',
        a: ans(sub('Definition, ordinary and general'), A.petriDef, sub('Reachability graph'), A.grafo, sub('Producer-consumer'), A.prodCons),
      },
      {
        k: ['actores'],
        q: "Actors: the model's motivation, detailed characteristics of the actor entity, and the lifecycle of an Actix actor.",
        a: ans(sub('Motivation'), A.actoresMotivacion, sub('Characteristics of an actor'), A.actoresCaract, sub('Lifecycle in Actix'), A.cicloVida),
      },
      {
        k: ['amb'],
        q: 'Entities: what they are, their capabilities and the time restrictions.',
        a: ans(A.entidad),
      },
      {
        k: ['cc', 'diseno'],
        q: 'Concurrency control: define two-phase locking, timestamps and optimistic concurrency. For a supermarket with heavy contention at peak hours, give the advantages and disadvantages of the three, choose one and explain why it is the best.',
        a: ans(sub('The three algorithms'), A.cc3, sub('In the supermarket'), D.supermercado),
      },
    ],
  },
  {
    title: 'Final 3 · 1st term 2025',
    short: 'F3 1C25',
    ejs: [
      {
        k: ['sem'],
        q: 'Explain semaphores: their operations and their internal variables.',
        a: ans(A.sem),
      },
      {
        k: ['petri'],
        q: "What a Petri net's input and output functions are. Diagram of the client-server net, explaining each step.",
        a: ans(sub('Input and output functions'), A.petriIO, sub('Client-server net'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['em'],
        q: 'Mutual exclusion in a distributed environment: diagrams and the problems each model has.',
        a: ans(A.emCentral, A.emRicart, A.emRicartDiagrama, A.emToken, sub('The problems of each'), A.emTabla),
      },
      {
        k: ['amb'],
        q: 'Entities: rule, action, behaviour and knowledge.',
        a: ans(A.reglas, sub('Knowledge'), A.conocimiento),
      },
      {
        k: ['diseno'],
        q: `Restaurant bookings: the customer picks a restaurant and date, a time and the number of diners. The table is assigned automatically and the booking is confirmed within 5 minutes at most.${parts(
          '1) Analyse the problems that appear when several people try to book the same restaurant at the same time.',
          '2) Propose a solution (locks, transactions, etc.).',
          '3) Explain the cases: two bookings for the last table; server failure with tables locked; timeout during payment.',
        )}`,
        a: ans(D.restaurante),
      },
    ],
  },
  {
    title: 'Final 4 · 1st term 2025',
    short: 'F4 1C25',
    ejs: [
      {
        k: ['sc'],
        q: 'Define the critical section problem and its correctness properties.',
        a: ans(A.scDef),
      },
      {
        k: ['modelos'],
        q: 'Compare the shared mutable state, fork-join, actor and message passing models: advantages and disadvantages of each, and use cases.',
        a: ans(A.modelos),
      },
      {
        k: ['actores'],
        q: 'Actor model. What the Arbiter is and what the context is.',
        a: ans(sub('The model'), A.actoresMotivacion, A.actoresCaract, sub('Arbiter'), A.arbiter, sub('Context'), A.contexto),
      },
      {
        k: ['tx', 'cc'],
        q: 'Explain two-phase commit and optimistic concurrency, with use cases.',
        a: ans(
          sub('Two-phase commit'),
          A.twoPC,
          '<p><strong>Use case for 2PC:</strong> a purchase that decrements stock in the inventory service and charges in the payments service, each with its own database: either both happen or neither does.</p>',
          sub('Optimistic concurrency'),
          A.occ,
        ),
      },
      {
        k: ['diseno'],
        q: "Electric vehicle bookings: the user picks a zone, a time and a vehicle type, and the system assigns one automatically; if they don't pay within 8 minutes, the vehicle is released. Find the concurrency problems, give a solution and explain how three situations are handled: two users and the same vehicle, the payment deadline expiring, and a server crash after the vehicle is assigned.",
        a: ans(D.vehiculos),
      },
    ],
  },
  {
    title: 'Final 3 · 2nd term 2025',
    short: 'F3 2C25',
    note: 'This is the final of 3 February 2026.',
    ejs: [
      {
        k: ['sem'],
        q: `Monitors.${parts(
          'a) Explain what a monitor is and which methods it implements.',
          'b) List the similarities and differences between a semaphore and a monitor.',
          'c) Describe a situation where a monitor is better than a semaphore, and justify it.',
        )}`,
        a: ans(sub('a) What a monitor is'), A.monitorQue, sub('b) Similarities and differences'), A.monitorVsSem, sub('c) When a monitor is better'), A.monitorBuffer),
      },
      {
        k: ['async'],
        q: `Asynchronous programming.${parts(
          'a) Explain what is meant by asynchronous programming.',
          'b) Compare it with the traditional threads model.',
          'c) Describe a use case where the asynchronous model fits and another where threads fit, and justify each.',
        )}`,
        a: ans(sub('a) What it is'), A.asyncQue, sub('b) Compared with threads'), A.asyncVsThreads, sub('c) Use cases'), A.asyncUsos),
      },
      {
        k: ['deadlock'],
        q: `Deadlocks.${parts(
          'a) What is meant by deadlock? What extra difficulties does distributed concurrency add?',
          'b) Describe and compare the centralized and distributed deadlock detection algorithms.',
          'c) Analyse the advantages and disadvantages of each. In which scenarios does each fit?',
        )}`,
        a: ans(sub('a) Deadlock and its difficulties in a distributed environment'), A.dlDef, sub('b) Centralized and distributed detection'), A.dlCentral, A.dlProbe, sub('c) Advantages, disadvantages and scenarios'), A.dlComparar),
      },
      {
        k: ['lider', 'amb'],
        q: `Leader election and distributed environments.${parts(
          'a) Describe the ring algorithm for leader election.',
          'b) Draw a diagram with an example scenario showing every step.',
          'c) List the kinds of events considered in a distributed environment.',
          "d) Explain what an entity's action, rule and behaviour are.",
        )}`,
        a: ans(
          sub('a) The ring algorithm'),
          A.lider,
          sub('b) An example, step by step'),
          A.liderDiagrama,
          sub('c) Kinds of events'),
          A.eventos,
          '<p>In the election: the <strong>clock alarm</strong> (the timeout waiting for the leader) or a spontaneous impulse starts it; the rest are <strong>receptions</strong> of ELECTION and COORDINATOR.</p>',
          sub('d) Action, rule and behaviour'),
          A.reglas,
        ),
      },
      {
        k: ['petriModelo'],
        q: `An electric vehicle charging station: up to 2 vehicles can charge at once; after 4 completed charges, a technician must do maintenance before new charges are allowed; maintenance can only be done when no vehicle is charging; starting a charge, finishing a charge and doing maintenance are atomic.${parts(
          '5.1) Model it with a Petri net: places with initial marks and their meaning, transitions and arcs (with inhibitor arcs if needed).',
          '5.2) Show a reachability graph of one possible execution.',
          '5.3) Explain how the model guarantees maintenance only happens when no vehicle is charging.',
        )}`,
        a: ans(D.carga),
      },
    ],
  },
  {
    title: 'Final 4 · 2nd term 2025',
    short: 'F4 2C25',
    ejs: [
      {
        k: ['petri'],
        q: `Petri nets.${parts(
          'a) Describe what is meant by an ordinary net and by a general net. What tells them apart?',
          'b) What is a reachability graph? Draw an example and explain it.',
          'c) Given a net modelling a client-server protocol (the client makes requests and the server processes them and replies), describe each place and transition.',
        )}`,
        a: ans(sub('a) Ordinary and general'), A.petriDef, sub('b) Reachability graph'), A.grafo, sub('c) Client-server'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['sc', 'sem'],
        q: `Correctness properties and semaphores.${parts(
          'a) Explain what safety and liveness properties are. List and describe the ones of each kind.',
          'b) Explain in detail how a semaphore is implemented, with its internal operations.',
          'c) Describe a situation where a semaphore is the right choice, and justify it.',
        )}`,
        a: ans(sub('a) Safety and liveness'), A.safetyLiveness, sub('b) Implementing a semaphore'), A.sem, sub('c) When a semaphore fits'), A.semUso),
      },
      {
        k: ['actores'],
        q: `Actor model.${parts(
          'a) Explain the motivation for the actor model.',
          'b) Describe in detail the characteristics of actor entities.',
          'c) What is an Arbiter in Actix? What is it used for?',
        )}`,
        a: ans(sub('a) Motivation'), A.actoresMotivacion, sub('b) Characteristics'), A.actoresCaract, sub('c) Arbiter'), A.arbiter),
      },
      {
        k: ['em', 'amb'],
        q: `Distributed mutual exclusion and distributed environments.${parts(
          'a) Explain the distributed mutual exclusion algorithm.',
          'b) Draw a diagram of an example run, showing the messages exchanged.',
          'c) What difficulties does mutual exclusion have in a distributed environment, compared with a concurrent program on a single computer?',
          'd) Explain what knowledge is in a distributed environment and what kinds there are.',
        )}`,
        a: ans(sub('a) Ricart-Agrawala'), A.emRicart, sub('b) Example'), A.emRicartDiagrama, sub('c) Difficulties compared with a single computer'), A.emDificultades, sub('d) Knowledge'), A.conocimiento),
      },
      {
        k: ['cc', 'diseno'],
        q: `An online medical appointments system for a network of clinics, with many users at once: lots of reads to check availability and writes to confirm an appointment, with load peaks early in the morning. A concurrency control has to be chosen that guarantees consistency, minimizes conflicts and performs well under those conditions.${parts(
          'a) Describe 2PL, timestamps and optimistic concurrency control.',
          'b) Analyse their advantages and disadvantages in this system.',
          'c) Recommend the most suitable one and justify it: level of concurrency, consistency and performance.',
        )}`,
        a: ans(sub('a) The three algorithms'), A.cc3, D.turnos),
      },
    ],
  },
  {
    title: 'Final 1 · 2nd term 2026',
    short: 'F1 2C26',
    note: 'This is the final of 9 December 2026. It had four exercises, two of them applied: a Petri net and a design with actors.',
    ejs: [
      {
        k: ['petriModelo'],
        q: `Petri nets: a drone base. A base supporting scientific expeditions operates drones for two kinds of missions: <strong>reconnaissance</strong>, which needs 1 drone and 1 charged battery, and <strong>cooperative mapping</strong>, which needs, simultaneously, 2 drones and 2 charged batteries. The base has a single runway, which can be used for only one takeoff or landing at a time; takeoff and landing are atomic actions. When a mission ends, the drones are available again and each battery used comes back flat; flat batteries can be recharged and used again. There are 2 independent chargers, and each recharges one battery at a time; the start and the end of a recharge are separate events, and a battery being recharged can't be assigned to a mission. Initially there are 3 drones available, 3 charged batteries, none flat or recharging, 2 free chargers, the runway free and no mission in flight. The system runs indefinitely and missions can repeat; durations, priorities, weather and the identity of each drone or battery are not modelled.${parts(
          '1.1) Model the system with a general Petri net: a) places, transitions, arcs and weights; b) the initial marking; c) a table explaining each place and transition; d) how the runway and the chargers are treated as shared resources. The model must allow all the concurrency the rules permit: it can\'t introduce an artificial mutual exclusion that prevents recharging batteries while missions are in flight, nor a single fictitious resource that needlessly serializes the whole system.',
          '1.2 a) Can the net reach a state with no enabled transition? Analyse the possible states of the drones and the batteries.',
          '1.2 b) Does freedom from deadlock guarantee that every cooperative mapping mission that could be carried out eventually gets the resources to take off?',
        )}`,
        a: ans(D.drones),
      },
      {
        k: ['amb'],
        q: `Distributed environments.${parts(
          '1) List the kinds of events considered in a distributed environment.',
          "2) Explain how an algorithm's cost and complexity are computed in a distributed environment.",
          "3) Explain what an entity's behaviour is.",
        )}`,
        a: ans(sub('1) Kinds of events'), A.eventos, sub('2) Cost and complexity'), A.costo, sub('3) Behaviour'), A.reglas),
      },
      {
        k: ['tx'],
        q: `Transactions.${parts(
          'a) Explain what a transaction is and describe the primitives BEGIN TRANSACTION, END TRANSACTION, ABORT TRANSACTION, READ and WRITE. State the ACID properties and explain what each one contributes to the correctness of the system.',
          "b) Describe the write-ahead log and private workspace implementations. For each one: how modifications are made before the commit; what happens on commit and on abort; what information must be kept to recover from a failure; its main advantages and disadvantages.",
        )}`,
        a: ans(sub('a) Transactions and ACID'), A.txAcid, sub('b) Write-ahead log and private workspace'), A.walPw),
      },
      {
        k: ['actores', 'diseno'],
        q: `Actor model. A platform lets people edit songs collaboratively; each song has a set of tracks, a version and editing metadata. Rules: modifications to the same song are processed one at a time, in the order the entity responsible for that song receives them; modifications to different songs must be able to run concurrently; no shared mutable memory is used between editors; each operation carries an identifier, the song it applies to and the modification data; the editor who sent an operation must get a confirmation or a rejection; an audit service receives a copy of every confirmed change, may lag behind, and must not serialize the processing of all songs; delivery to the audit doesn't have to be guaranteed if the system crashes.${parts(
          '4.1) Propose an actor-based design that covers, at least, coordination, song editing and auditing. Describe each actor\'s responsibilities, internal state and the messages it receives and sends, with their relevant fields.',
          '4.2) Write in pseudocode the behaviour of the Song actor when it receives <code>ApplyChange</code>, <code>GetVersion</code> and <code>UndoLastChange</code>, keeping the version up to date and sending the replies. Explain why the song\'s state doesn\'t need to be protected with a Mutex.',
        )}`,
        a: ans(D.canciones),
      },
    ],
  },
];

/* ================================================================ */
/* Extra topics                                                     */
/* ================================================================ */

const EXTRA: Final[] = [
  {
    title: 'Other questions that came up',
    short: 'Others',
    note: 'Loose questions from other finals, with no exact date. There was also "draw the actors, entities and messages" for an exercise identical to TP2 (the fuel one); its statement isn\'t in the study notes, but the store-with-actors design from final 5 of the 2nd term 2024 works as a model.',
    ejs: [
      {
        k: ['fj'],
        q: 'Explain fork-join and the characteristics a problem must have to apply it. Explain work stealing and its advantages over a single queue for all threads.',
        a: ans(sub('Characteristics the problem must have'), A.fjCond, A.forkjoin),
      },
      {
        k: ['tx'],
        q: 'Explain the write-ahead log and the private workspace.',
        a: ans(A.walPw),
      },
      {
        k: ['em'],
        q: 'Detail the distributed mutual exclusion algorithm, draw an example explaining which messages are involved, and say what disadvantages it has compared with a single machine.',
        a: ans(
          A.emRicart,
          A.emRicartDiagrama,
          sub('Compared with a single machine'),
          "<p>Inside a single machine this algorithm makes no sense: there is shared memory, and a lock or a semaphore does the same with one atomic instruction, without 2(n − 1) messages. The disadvantages show up when comparing the two worlds:</p>",
          A.emDificultades,
        ),
      },
      {
        k: ['em', 'actores', 'diseno'],
        q: "An online store receives orders, which are sent to the store closest to the order's address. Each store has several robots that handle orders and access product stock, but only one robot at a time may enter each product's stock. Model the entities and explain how to solve it with a mutual exclusion algorithm. At least one entity must be modelled with actors.",
        a: ans(D.robots),
      },
    ],
  },
  {
    title: 'Scenarios to practice',
    short: 'Practice',
    note: 'Four short scenarios, in the style of the design questions, to practice which algorithm each statement leads to.',
    ejs: [
      {
        k: ['em'],
        q: 'A cluster of 5 scientific computing servers needs to access a shared database one at a time to store its results. The network is local and very stable. Which distributed mutual exclusion algorithm would you use, and why?',
        a: ans(
          `<p><strong>The centralized one.</strong></p>
<ul>
<li><strong>Messages:</strong> 3 per access, the minimum. With 5 nodes the coordinator won't be overloaded.</li>
<li><strong>Its drawback matters little here:</strong> the coordinator is a single point of failure, but on a stable local network the risk is low, and if it dies another one is elected (bully or ring). Besides, the shared database is already a central point anyway.</li>
<li><strong>The alternatives:</strong> Ricart-Agrawala costs 2(n − 1) = 8 messages per access and gets stuck if any of the 5 dies; the token ring keeps the token circulating even when no server needs the database.</li>
</ul>`,
          A.emTabla,
        ),
      },
      {
        k: ['lider', 'redes'],
        q: 'Industrial sensors connected in a fixed logical ring; one of them collects the metrics. If the collector catches fire, the others must elect a replacement. The sensors have little memory and little bandwidth. Which election algorithm would you use, and which <code>std::net</code> method would the sensors use to wait for instructions from the new coordinator?',
        a: ans(
          `<p><strong>The ring algorithm.</strong> It uses the fixed topology (each sensor only talks to its successor), costs O(n) messages (about 2n hops) and needs little memory: a list of ids or, with the Chang-Roberts variant, a single id. Bully sends messages to every higher id (O(n²) in the worst case) and needs to know everyone.</p>
<p><strong>In Rust:</strong> the new coordinator opens a <code>TcpListener::bind</code> and accepts connections; each sensor connects with <code>TcpStream::connect</code> and waits for instructions with <code>read</code> on that stream. <code>read</code> blocks: if the coordinator sends nothing, the sensor's thread stays suspended on that line using no CPU until bytes arrive (and it returns 0 if the connection was closed).</p>`,
          A.lider,
        ),
      },
      {
        k: ['tx', 'deadlock'],
        q: `A digital bank spread over 3 nodes handles critical transfers that must never stay blocked indefinitely if the coordinator crashes in the middle of an operation. To avoid deadlocks between accounts, timestamp-based prevention is used.${parts(
          '1) Is plain two-phase commit a good idea? Justify.',
          '2) Transaction A (timestamp 100) holds a resource and B (timestamp 200) requests it, under wound-wait. What happens to B?',
        )}`,
        a: ans(
          `${sub('1) Plain 2PC: no')}
<p>2PC <strong>blocks</strong>: if the coordinator sends PREPARE, everyone votes YES and it crashes before sending the decision, the participants are left <strong>uncertain</strong>: they can neither commit nor abort on their own and keep their locks until the coordinator comes back. That's exactly what the statement forbids. It would need a termination protocol (participants asking each other for the decision), 3PC (adds a phase to avoid blocking, as long as there are no network partitions), or a replicated coordinator.</p>
${sub('2) B waits')}
<p>A (100) is the older one and holds the resource; B (200) is the younger one and requests it. Under wound-wait, a <strong>younger requester</strong> of an older holder's resource <strong>waits</strong>: B blocks until A finishes and releases it. (The other way round, A would wound B: abort it and take the resource. Under wait-die, B would die and restart with its timestamp 200.)</p>`,
          A.twoPC,
          A.dlPrev,
        ),
      },
      {
        k: ['amb'],
        q: `The alert state of n sensors connected in a static logical ring must be collected, with FIFO channels and delivery in finite time. One proposal broadcasts to everyone (like Ricart-Agrawala); another passes an accumulator message node to node.${parts(
          '1) What kind of knowledge does the system have that justifies dropping the broadcast?',
          '2) If the number of messages (M) must be minimized, which one do you choose and why?',
        )}`,
        a: ans(
          `${sub('1) Knowledge of topological properties')}
<p>The system knows the network is a <strong>ring</strong>: that is knowledge of <strong>topological properties</strong>. A broadcast ignores it and treats the network as complete or unknown; knowing it's a ring, messages can go around it in order, node to node.</p>
${sub('2) The accumulator')}
<p>With broadcast, each sensor sends n − 1 messages and receives n − 1 replies: 2(n − 1) per sensor, <strong>O(n²)</strong> in total. A single accumulator message that goes once around the ring uses one message per link: <strong>M = n</strong>. And with unit delays it takes n time units.</p>`,
          A.conocimiento,
          A.costo,
        ),
      },
    ],
  },
];

/* ================================================================ */

const TX: FinalesText = {
  answer: 'Show answer',
  alsoIn: 'Also in:',
  cols: ['Topic', 'Times', 'Where'],
  themes: {
    sc: 'Critical section and correctness properties',
    problemas: 'Busy waiting, race condition, deadlock and starvation',
    sem: 'Semaphores and monitors',
    fj: 'Fork-join and work stealing',
    modelos: 'Comparing the concurrency models',
    async: 'Asynchronous programming vs threads',
    actores: 'Actor model and Actix',
    petri: 'Petri nets: definition, reachability graph, classic nets',
    petriModelo: 'Petri nets: modelling a statement',
    redes: 'OSI model and sockets',
    amb: 'Distributed environments: entities, events, knowledge',
    em: 'Distributed mutual exclusion',
    lider: 'Leader election',
    deadlock: 'Distributed deadlock: detection and prevention',
    tx: 'Transactions: ACID, implementation and two-phase commit',
    cc: 'Concurrency control: 2PL, timestamps, optimistic',
    diseno: 'Designing a system (bookings, actors)',
  },
};

const GUIDE = {
  title: 'How to use this section and what repeats',
  before: `
<p>The finals from the <strong>2nd term of 2024 to the 2nd term of 2026</strong>, exercise by exercise, with an answer checked against the course content. Each answer is <strong>collapsed</strong>: try to answer first (out loud or on paper) and then open <strong>Show answer</strong> to compare. At the bottom of each one there are links to the summary topics that explain it in detail, and under each statement, the other finals that asked the same thing.</p>
<p>Almost all of them have the same shape: <strong>four theory exercises</strong> and a <strong>fifth applied one</strong> (a booking system with transactions, a system with actors, or a Petri net). The December 2026 one had four, two of them applied. And they repeat a lot. This table counts how many times each topic came up and in which finals:</p>`,
  after: `
<p><strong>How to tackle the booking exercise 5</strong> (tickets, flights, hotel, restaurant, vehicles, appointments). It's always the same problem: many users compete for a resource that gets held, is paid through an external service and can't be sold twice. A recipe that covers what they ask for:</p>
<ol>
<li><strong>Entities:</strong> user, booking service (coordinator), resource inventory, payment gateway and an expiry worker.</li>
<li><strong>Concurrency problems:</strong> overselling (a race condition on the same resource), resources stuck because of users who leave or servers that crash, deadlock from locks taken in different orders, and charges without a booking (or bookings without a charge) when several services are involved.</li>
<li><strong>Temporary hold:</strong> a short transaction with an exclusive lock (strict 2PL) that moves the resource to HELD, with owner and expiry, and releases the lock right away. Never leave a lock held while waiting for a person, and always take locks in the same order.</li>
<li><strong>Confirmation:</strong> two-phase commit between inventory and payments (or a conditional update, if there's a single service). The payment, idempotent.</li>
<li><strong>Expiry:</strong> the worker frees expired holds with a conditional update whose condition is the opposite of the confirmation's (<code>expires &lt;= now</code> against <code>expires &gt; now</code>): between payment and expiry only one wins. With 2PC, a hold that has voted YES no longer expires.</li>
<li>A <strong>diagram</strong> of the messages between the entities and a <strong>table of cases</strong>: success, two users for the same resource, payment declined, timeout, a server crash.</li>
</ol>
<p>The next topic solves a complete one, step by step: buying plane tickets. The one after it does the same with the second most common kind of exercise 5, modelling with a Petri net: the charging station.</p>
<span class="tip">The theory questions almost always ask the same: define, compare (a table helps a lot), give an example and justify. If they ask you to "draw", do the diagram even if it's in text: columns with arrows for messages, or the list of places and transitions of the net.</span>
<p class="ej-teo">Source: the finals study notes passed around among students. Some statements were reconstructed from memory. Where the notes' answer doesn't match the course, this section follows the course and says so.</p>`,
};

export const FINALES: Section = {
  slug: 'finales',
  title: 'Solved finals',
  short: 'Finals',
  icon: '📝',
  color: '#a3e635',
  tag: 'Practice',
  tagline: 'The finals from 2024 to 2026 solved exercise by exercise, and which topics keep coming back.',
  topics: finalesTopics(GUIDE, { pasajes: PASAJES, carga: CARGA }, FINALS, EXTRA, TX),
};
