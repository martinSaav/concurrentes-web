import { Section } from '../content';

export const SINCRO: Section = {
  slug: 'sincro',
  title: 'Synchronization',
  short: 'Synchronization',
  icon: '🚦',
  color: '#f68c1f',
  tag: 'Week 5',
  tagline: 'Semaphores, condvars, barriers and monitors. And deadlock lurking around.',
  topics: [
    {
      title: 'Semaphores: formal definition',
      html: `
<p>The <strong>semaphore</strong> (Dijkstra) is a <strong>high-level</strong> synchronization mechanism: a data type made of <strong>two fields</strong>:</p>
<ul>
<li><strong>V</strong> = a <strong>counter</strong>, a <strong>non-negative</strong> integer initialized to some K ≥ 0.</li>
<li><strong>L</strong> = a <strong>set of processes</strong> (the blocked ones), initialized to the empty set ∅.</li>
</ul>
<p>If counter &gt; 0 ⇒ a resource is available; if counter ≤ 0 ⇒ no resource available. <strong>Two atomic operations</strong> are defined:</p>
<div class="tablewrap"><table>
<tr><th>wait(S) or p(S)</th><th>signal(S) or v(S)</th></tr>
<tr><td><em>Try to take a resource.</em><br>If resources are available (V &gt; 0), the process proceeds and S.V := S.V − 1. Otherwise the process <strong>blocks</strong> and is added to the waiting set L.</td><td><em>Release or return the resource.</em><br>If there are blocked processes in L, <strong>wakes one up</strong> (which one is unspecified), sets it to <em>ready</em> and it continues where it left off. If nobody is waiting, the resource is released: S.V := S.V + 1.</td></tr>
<tr><td><span class="rust">if S.V &gt; 0
   S.V := S.V - 1
else
   S.L add p
   p.state := blocked</span></td><td><span class="rust">if S.L is empty
   S.V := S.V + 1
else
   let q ∈ S.L (arbitrary)
   S.L remove q
   q.state := ready</span></td></tr>
</table></div>
<p><strong>Both operations are atomic</strong>: if two processes want to run them, one will have to wait. The operating system guarantees this: there is no race condition here.</p>
<p><strong>Invariants</strong> (conditions that must hold <em>always</em>; they are used to prove that an invalid state is never reached):</p>
<ul>
<li><span class="formula">S.V ≥ 0</span>: there can never be a negative number of resources.</li>
<li><span class="formula">S.V = k + #signal(S) − #wait(S)</span>: the current number of resources equals the initial amount (k), plus the signals performed, minus the <strong>completed</strong> waits (a wait that blocks doesn't decrement V).</li>
</ul>
<ul>
<li>A <strong>binary semaphore</strong> is one whose V can only be 0 or 1, usually initialized to 1 (≈ a mutex, but with no owner: anyone can signal; more flexible and more dangerous). A signal when V = 1 is an error. Careful: a general semaphore initialized to 1 is <strong>not</strong> binary: one extra signal takes it to 2 and lets two processes in at once.</li>
<li>With initial value N it limits a resource to N simultaneous users (connection pool, parking lot).</li>
</ul>
<p>In Rust you use the <strong><code>std-semaphore</code></strong> crate: <code>Semaphore::new(5)</code>, <code>sem.acquire()</code> (wait), <code>sem.release()</code> (signal), and <code>sem.access()</code>, which returns a guard using the <strong>RAII</strong> pattern: it releases itself when it goes out of scope.</p>`,
    },
    {
      title: 'Producer-consumer with a buffer',
      widget: 'sem-detail',
      html: `
<p>There are two families of processes: <strong>Producers</strong> and <strong>Consumers</strong>. The requirements:</p>
<ol>
<li>You can't consume what isn't there.</li>
<li>Every item produced is eventually consumed.</li>
<li>The storage space is accessed one at a time.</li>
<li>Items are stored and removed in order (<strong>FIFO</strong>).</li>
</ol>
<p>Using a communication buffer brings <strong>two synchronization problems</strong>:</p>
<ol>
<li><strong>You can't consume if the buffer is empty</strong> → the consumer is synchronized on the buffer not being empty.</li>
<li><strong>You can't produce if the buffer is full</strong> → the producer is stopped from producing more.</li>
</ol>
<p><strong>Infinite buffer</strong>: only problem 1 appears (it's theoretical: no computer has infinite memory). A single <code>notEmpty</code> semaphore initialized to 0 is enough:</p>
<div class="tablewrap"><table>
<tr><th>Producer</th><th>Consumer</th></tr>
<tr><td><span class="rust">loop forever
  p1: append(d, buffer)
  p2: signal(notEmpty)</span></td><td><span class="rust">loop forever
  q1: wait(notEmpty)
  q2: d &lt;- take(buffer)</span></td></tr>
</table></div>
<p><strong>Bounded buffer</strong>: both problems appear. Add <code>notFull</code> initialized to <strong>N</strong> (at the start, the whole buffer is free):</p>
<div class="tablewrap"><table>
<tr><th>Producer</th><th>Consumer</th></tr>
<tr><td><span class="rust">loop forever
  p1: produce
  p2: wait(notFull)
  p3: append(d, buffer)
  p4: signal(notEmpty)</span></td><td><span class="rust">loop forever
  q1: wait(notEmpty)
  q2: d &lt;- take(buffer)
  q3: signal(notFull)
  q4: consume(d)</span></td></tr>
</table></div>
<p>The semaphore counts <strong>how much free space there is</strong> to place items; <code>notEmpty</code> counts the items available to consume. <strong>Producer and consumer don't need to be the same thread.</strong></p>
<p>This code assumes <strong>a single producer and a single consumer</strong>. With a circular buffer, the producer only writes at index <code>in</code> and the consumer only reads at <code>out</code>. The two indexes coincide when the buffer is empty or full, but that is exactly when a semaphore stops one of them: they never use the same slot at once, and nothing else is needed.</p>
<p><strong>Several producers or consumers</strong>: two producers can get past <code>wait(notFull)</code> at the same time, read the same <code>in</code> and write to the same slot, and an item is lost. To meet requirement 3 (the buffer is accessed one at a time) you add a <code>mutex</code>, a semaphore initialized to 1, around <code>append</code> and <code>take</code>. This is the version the simulation shows, with two producers and two consumers:</p>
<div class="tablewrap"><table>
<tr><th>Producer</th><th>Consumer</th></tr>
<tr><td><span class="rust">loop forever
  p1: produce
  p2: wait(notFull)
  p3: wait(mutex)
  p4: append(d, buffer)
  p5: signal(mutex)
  p6: signal(notEmpty)</span></td><td><span class="rust">loop forever
  q1: wait(notEmpty)
  q2: wait(mutex)
  q3: d &lt;- take(buffer)
  q4: signal(mutex)
  q5: signal(notFull)
  q6: consume(d)</span></td></tr>
</table></div>
<span class="warn">ORDER matters: semaphore FIRST, mutex AFTER. If you take the mutex and only then wait on the semaphore, you fall asleep WITH the lock in hand and the other side can never proceed → deadlock. Try it in the simulation with the toggle.</span>`,
    },
    {
      title: 'Locks vs semaphores',
      html: `
<div class="tablewrap"><table>
<tr><th>Lock</th><th>Binary semaphore (mutex)</th></tr>
<tr><td>Only the thread holding the lock can release it</td><td><strong>Any</strong> thread can release resources and wake a blocked one</td></tr>
<tr><td>Threads use lock and unlock to take and release the resource: only they can do it</td><td>wait and signal can be done by <strong>two different processes</strong>: it's a more flexible tool</td></tr>
<tr><td>It depends on the implementation: a <em>spinlock</em> <strong>keeps asking</strong> whether it was released; a blocking lock (like <code>std::sync::Mutex</code>) puts the thread to sleep and the unlock wakes it up</td><td>The interested thread is <strong>notified</strong> that the resource was released, by waking it up</td></tr>
</table></div>
<span class="tip">That flexibility is exactly what makes the semaphore dangerous: since anyone can signal, it's easy to unbalance the waits and signals and break the invariant without the compiler saying a word.</span>`,
    },
    {
      title: 'Condition variables: waiting without burning CPU',
      widget: 'condvar-detail',
      html: `
<p>The problem: a thread needs to wait until a <strong>condition on the shared state</strong> becomes true ("there is work", "the system started"). Checking it in a loop (<strong>busy-waiting</strong>) burns CPU and competes with the thread that has to make it true.</p>
<p>A <strong>condition variable</strong> lets you <strong>sleep until someone tells you</strong>: <code>wait(guard)</code> <strong>releases the lock and sleeps, atomically</strong>; when it wakes up, it <strong>re-acquires the lock</strong> before returning control. <code>notify_one()</code> / <code>notify_all()</code> wake up whoever is waiting.</p>
<span class="rust">let (lock, cvar) = &amp;*pair;
let mut started = lock.lock().unwrap();
while !*started {
    started = cvar.wait(started).unwrap();
}</span>
<span class="warn">ALWAYS <code>while</code>, never <code>if</code>: <strong>spurious wakeups</strong> exist, and another thread may have sneaked in and falsified the condition between the notify and your re-acquiring the lock. The condition is re-checked with the lock held.</span>
<p>A condition variable <strong>stores no value</strong>; it has an associated <strong>FIFO queue</strong> and three atomic operations: <code>waitC(cond)</code>, <code>signalC(cond)</code> and <code>emptyC(cond)</code>. Its name represents the condition you want: <code>waitC(not True)</code> reads "wait for not true to be true". The FIFO queue is part of this definition: Rust's <code>Condvar</code> doesn't promise which of the waiting threads <code>notify_one()</code> wakes.</p>
<p>Mutex + condvars + the discipline that "all waiting and notifying goes through the lock" = a <strong>monitor</strong>.</p>`,
    },
    {
      title: 'Monitors',
      html: `
<p>Synchronization mechanisms that <strong>combine mutual exclusion with wait/notify conditions</strong>. Like semaphores, they block whoever waits, <em>without</em> busy-waiting. The difference is that mutual exclusion is automatic and waiting is done with condition variables: both come <strong>in a single structure</strong>.</p>
<p>A monitor:</p>
<ul>
<li>Provides <strong>mutual exclusion</strong> between threads: if several monitor operations are called, the implementation ensures they run under mutual exclusion.</li>
<li>Lets a thread <strong>wait (block)</strong> until a condition becomes true.</li>
<li>Has a mechanism to <strong>signal</strong> other threads when their condition holds.</li>
</ul>
<p>All of this is handled <strong>internally</strong>, to avoid common mistakes (like forgetting the <code>signal</code> that releases a critical section built with a semaphore). Its components:</p>
<ul>
<li>An identifying name.</li>
<li><strong>Internal variables</strong>, accessible only inside the monitor (they protect the shared state).</li>
<li><strong>Procedures</strong> that access the internal variables (the monitor's methods).</li>
<li>A <strong>public interface</strong> for external processes.</li>
<li><strong>Condition variables</strong> for internal synchronization: they let a thread sleep until something holds; <strong>they are used together with a mutex</strong>.</li>
<li>An <strong>initialization</strong> routine for the internal variables.</li>
</ul>
<p>Processes interacting with a monitor can be in these states: <em>waiting to enter</em> (if another thread is using it), <em>running inside</em>, <em>blocked on a condition variable</em> (FIFO), <em>just released from a condition</em> (waitC), or <em>just finished an operation</em> (signalC).</p>
<p><strong>Differences between monitors and semaphores:</strong></p>
<div class="tablewrap"><table>
<tr><th>Semaphore</th><th>Monitor</th></tr>
<tr><td><code>wait</code> may or may not block</td><td><code>waitC</code> <strong>always</strong> blocks</td></tr>
<tr><td><code>signal</code> always has an effect</td><td><code>signalC</code> <strong>has no effect</strong> if the queue is empty</td></tr>
<tr><td><code>signal</code> unblocks an <strong>arbitrary</strong> process</td><td><code>signalC</code> unblocks the process <strong>at the head of the queue</strong> (FIFO)</td></tr>
<tr><td>A process unblocked by signal can continue immediately</td><td>A process unblocked by signalC must wait until the signalling process leaves the monitor</td></tr>
<tr><td>It's a <strong>counter</strong>: it remembers signals nobody was waiting for</td><td>The condition variable <strong>stores no value</strong>: a signalC with nobody waiting is lost</td></tr>
<tr><td>The programmer builds mutual exclusion (wait/signal in the right order everywhere in the code)</td><td>Mutual exclusion is <strong>automatic</strong>: the monitor's procedures run one at a time</td></tr>
<tr><td>A low-level primitive, scattered all over the code</td><td>A high-level structure that <strong>encapsulates</strong> state + synchronization in one place</td></tr>
</table></div>
<p><strong>Similarities between monitors and semaphores:</strong></p>
<ul>
<li>Both are synchronization mechanisms to coordinate processes that <strong>share resources</strong>.</li>
<li>Both solve the same two problems: <strong>mutual exclusion</strong> and <strong>condition synchronization</strong> (waiting for something to happen).</li>
<li>Both <strong>block</strong> the waiting process, without busy-waiting, and keep it in a waiting structure: the semaphore's set L, or the condition variable's FIFO queue.</li>
<li>Their operations are <strong>atomic</strong>.</li>
<li>They have the <strong>same expressive power</strong>: you can implement a monitor with semaphores and a semaphore with a monitor.</li>
</ul>
<p><strong>Example: the bounded buffer as a monitor.</strong> All state and all synchronization live inside; producer and consumer just call <code>append</code> and <code>take</code>:</p>
<span class="rust">monitor Buffer
  buffer: queue with N slots
  notEmpty, notFull: condition

  operation append(d)
    while buffer full
      waitC(notFull)
    add d to the buffer
    signalC(notEmpty)

  operation take()
    while buffer empty
      waitC(notEmpty)
    d &lt;- remove from the buffer
    signalC(notFull)
    return d</span>
<p>Compare it with the semaphore version in "Producer-consumer": there, every producer and consumer has to do its waits and signals <strong>in the right order</strong> (semaphore first, mutex after) or it deadlocks. With the monitor, that order lives in one place and its users can't get it wrong.</p>
<p><strong>When does each one fit?</strong></p>
<ul>
<li><strong>Monitor</strong>: when the waiting condition depends on a <strong>compound state</strong> (several variables) or there are <strong>several different conditions</strong> on the same state. Examples: the buffer (full / empty), readers-writers (a writer is in / readers are in), the smokers (both my ingredients are there). With semaphores the logic would be spread all over the code.</li>
<li><strong>Semaphore</strong>: when you need to <strong>count identical resources</strong> (a pool of N connections, a parking lot with N spots) or send a <strong>simple signal</strong> from one process to another (one signals, the other waits). A counter is enough there and a monitor is overkill.</li>
</ul>
<span class="warn">Why <code>while</code> and not <code>if</code>: with the semantics in the table, the awakened process waits for the signaller to leave the monitor. In that gap another process can get in and fill the buffer again, so the <strong>condition must be re-checked</strong> after waking up. It's the same rule as Rust's condvars.</span>
<span class="tip">The big advantage: with a semaphore, if you <strong>forget the signal(S)</strong> that closes a critical section, everyone else stays blocked forever. With a monitor, <strong>mutual exclusion is automatic</strong>: entering and leaving a procedure takes and releases the lock, so you can't forget it. Careful: condition synchronization is still manual; if a <code>signalC</code> is missing, whoever waits on that condition stays blocked all the same.</span>`,
    },
    {
      title: 'Barriers: everyone waits for everyone',
      widget: 'barrier-detail',
      html: `
<p><code>Barrier::new(n)</code>: synchronizes several threads at <strong>specific points</strong> of a computation or algorithm. They make threads wait for each other until all of them reach a certain point. In Rust they are <strong>reusable</strong> automatically after each synchronization.</p>
<span class="rust">let barrier = Barrier::new(n);       // n = threads to synchronize
let wait_result = barrier.wait();    // blocks until everyone arrives
if wait_result.is_leader() {
    // this thread is the group's "leader"
}</span>
<p><code>wait()</code> returns a <code>BarrierWaitResult</code> whose <code>is_leader()</code> returns <strong>true for exactly one thread</strong> per round. The docs say that thread is <strong>arbitrary</strong>; the current implementation picks the last one to reach the barrier, but you shouldn't rely on that. The rest get false. It's useful for doing a one-off job between phases (for example, consolidating results).</p>
<p>Typical use: algorithms in <strong>phases/iterations</strong>: step-by-step simulations, phased parallel algorithms (block matrix multiplication), game engines where tasks (rendering, physics, AI) synchronize per frame. It's the "join" of fork-join, but <strong>reusable</strong> without killing the threads.</p>`,
    },
    {
      title: 'Deadlock: the 4 Coffman conditions and the philosophers',
      widget: 'deadlock-detail',
      html: `
<p><strong>Deadlock</strong>: a set of threads where each one waits for a resource held by another one in the set → a <strong>waiting cycle</strong>, nobody ever makes progress. It requires the <strong>4 Coffman conditions</strong>, all at once:</p>
<ol>
<li><strong>Mutual exclusion</strong>: resources aren't shared.</li>
<li><strong>Hold and wait</strong>: holding one resource while waiting for another.</li>
<li><strong>No preemption</strong>: nobody takes a resource from you; you release it yourself.</li>
<li><strong>Circular wait</strong>: T1 waits for T2, …, Tn waits for T1.</li>
</ol>
<p>Breaking <strong>any</strong> of the four prevents deadlock. The <strong>dining philosophers</strong> (Dijkstra) are the canonical example: 5 philosophers, 5 forks, each one needs both neighbouring forks to eat. If all of them grab the left fork at once → a perfect cycle.</p>
<ul>
<li><strong>Global resource order</strong> (one left-handed/asymmetric philosopher): breaks circular wait.</li>
<li><strong>Waiter/tickets (at most N−1 seated)</strong>: makes the full cycle impossible: it's a semaphore with N−1 permits.</li>
<li><strong><code>try_lock</code> + release everything and retry</strong>: breaks hold-and-wait… but can degenerate into <strong>livelock</strong> (everyone releases and retries in sync, nobody eats: they move but make no progress).</li>
</ul>
<span class="tip">Deadlock vs livelock vs starvation: in deadlock nobody moves; in livelock they move but make no progress; in starvation the system makes progress but ONE thread is systematically unlucky. In the course's classification, absence of deadlock is safety; absence of starvation (and of livelock) is liveness.</span>`,
    },
    {
      title: 'The other classics: barber, smokers and banker',
      html: `
<p><strong>Sleeping barber, with 3 independent semaphores.</strong> One barber serves one customer at a time; a waiting room with K chairs. The solution models a <strong>waiting queue and a meeting point</strong>:</p>
<ol>
<li><strong>Customer-waiting semaphore</strong>: the barber "waits for the resource"; the customer "releases" it (= there is a customer available to be served).</li>
<li><strong>Barber semaphore</strong> to say he's ready to serve or busy: the customer waits for the barber; the barber releases the resource when he's ready to serve a customer.</li>
<li><strong>Barber semaphore</strong> to tell the customer the haircut is done: the customer waits while getting the haircut; the barber releases the resource when the cut is finished.</li>
</ol>
<p>With those three semaphores alone, the room has no limit. The <strong>K chairs</strong> also take a counter of waiting customers, protected by a mutex: whoever arrives and finds K already waiting leaves without a haircut.</p>
<p><strong>Smokers, solved with monitors.</strong> An agent puts 2 of 3 ingredients on the table; the smoker who has the third one must smoke. The problem: if each item on the table were a semaphore, when the agent puts them down they signal that they're available and, depending on the execution order, <strong>we can reach a deadlock</strong> (if the paper smoker grabs the tobacco and someone else gets ahead with the matches).</p>
<p>The solution is to put an <strong>"adapter"/agent in the middle</strong>: 1 agent, 3 smokers and <strong>1 "table" monitor</strong> that protects access and holds one condvar per smoker. Each smoker waits on its condvar until everything it needs is there; if not, it goes back to sleep <strong>releasing the lock</strong>. The agent puts items down and wakes everyone (<code>notify_all</code>).</p>
<p><strong>The banker's problem.</strong> An old banker invests his money through friends in various investment funds: at the start of each week he sends them money, and waits for the outcome at the end of the week. Investments can return between −50% and +50%.</p>
<ul>
<li><strong>Modelled with fork-join</strong>: split the weeks, distribute the balance and launch one thread per investor <em>every week</em>. It works, but it's expensive: threads are created and killed all the time when they always do the same thing. Also, the investors are <em>stateless</em>: they should really be "alive".</li>
<li><strong>With shared mutable state</strong>: one account per investor with <code>Arc&lt;Mutex&gt;</code>. Each investor locks whenever it wants, puts the money in and unlocks: they don't need to wait for the week to start. <span class="warn">Without a synchronization tool this problem can NOT be solved: you could try <strong>busy waiting</strong> (a <code>while</code> until there is balance), but that's wrong: it wastes CPU without making real progress.</span></li>
<li><strong>With barriers</strong>, <strong>two</strong> are needed: (1) to know when everyone is ready to start the week (only then can the money be distributed and invested), and (2) to know when each one's total has been computed (nobody can add or take money until everyone's balance is known).</li>
</ul>
<p><em>(Readers-writers is in the Locks section as RwLock; the philosophers, above.)</em></p>`,
    },
  ],
};
