import { Section } from '../content';

export const ESTADO: Section = {
  slug: 'estado',
  title: 'Shared state: correctness and locks',
  short: 'Locks',
  icon: '🔒',
  color: '#ef5350',
  tag: 'Week 4',
  tagline: 'Race conditions, critical sections, Mutex, Arc and atomics.',
  topics: [
    {
      title: 'What does "correct" mean?',
      html: `
<p>In sequential programs, when something goes wrong you can <strong>debug</strong> it: the program always behaves the same for the same input. In concurrent programs the result <strong>depends on the order</strong> in which tasks run, and that order changes between runs.</p>
<p>Hence the definition:</p>
<p><em><strong>Concurrency correctness</strong> ensures that the result of the concurrent execution is the same as if the operations had run in <strong>some valid sequential order</strong>, without errors.</em></p>
<p>The properties to prove fall into two families:</p>
<ul>
<li><strong>Safety</strong> ("nothing bad ever happens"): must hold <strong>always</strong>, at every point of the execution. Examples: <strong>mutual exclusion</strong> (two processes don't run the critical section at the same time) and <strong>absence of deadlock</strong> (processes don't end up waiting for each other forever).</li>
<li><strong>Liveness</strong> ("something good eventually happens"): guarantees that the system <strong>makes progress</strong>, that it doesn't hang or freeze. Examples: <strong>absence of starvation</strong> (if a process is ready to use a resource, it eventually gets it) and <strong>fairness</strong> (if an instruction is always enabled, it eventually runs: no process is excluded or postponed forever).</li>
</ul>
<span class="tip">A practical rule to tell them apart: a <em>safety</em> property can be violated at a <strong>specific instant</strong> (you can point to the exact moment it broke). A <em>liveness</em> property can only be violated by an <strong>infinite execution</strong> (you can never say "it broke here", only "it never happened").</span>
<p><strong>The four classic problems and their effects</strong> (a common exam question):</p>
<div class="tablewrap"><table class="defs">
<tr><th>Problem</th><th>What it is</th><th>Negative effect</th><th>How to avoid it</th></tr>
<tr><td><strong>Race condition</strong></td><td>Several processes access shared state without synchronization, and the result depends on how they interleave.</td><td>Corrupted data and <strong>intermittent</strong> bugs that are hard to reproduce. Breaks <strong>mutual exclusion</strong> (safety).</td><td>A protected critical section: Mutex, semaphores, atomics, or not sharing at all (messages).</td></tr>
<tr><td><strong>Deadlock</strong></td><td>A set of processes where each one waits for a resource held by another one in the set.</td><td>Those processes <strong>never make progress again</strong>: the system looks frozen. It attacks absence of deadlock (safety, per the course).</td><td>Break a Coffman condition (global resource order), prevent it (wait-die / wound-wait) or detect and abort.</td></tr>
<tr><td><strong>Starvation</strong></td><td>A process is always postponed and never gets the resource, even though the system as a whole makes progress.</td><td><strong>Unfairness</strong>: that process never finishes. Breaks liveness and fairness.</td><td>FIFO queues, age-based priorities (like the timestamps in wait-die), bounded waiting.</td></tr>
<tr><td><strong>Busy waiting</strong></td><td>A thread spins in a loop asking for a condition (active waiting).</td><td><strong>Wastes CPU</strong> and steals time from the thread that has to make the condition true. Synchronization can be correct and the program still behaves badly.</td><td>Block instead of polling: semaphores, condition variables, <code>recv()</code>, <code>await</code>.</td></tr>
</table></div>`,
    },
    {
      title: 'Race condition: the lost update',
      widget: 'race-detail',
      html: `
<p>The canonical example: two threads run <code>counter += 1</code>. It looks like one operation, but it is <strong>three</strong>: <strong>read</strong> the value into a register, <strong>add</strong> 1, <strong>write</strong> the result back. The scheduler can switch threads between any of them.</p>
<p>If both threads read <strong>before</strong> the other one writes, both see the same value and both write the same thing → one increment is <strong>lost</strong> (<em>lost update</em>). The result depends on the interleaving: <strong>non-determinism</strong>.</p>
<span class="warn">In Rust this code DOESN'T EVEN COMPILE with a shared <code>&amp;mut</code>: the borrow checker rejects it. A <strong>data race</strong> takes <code>unsafe</code>/<code>static mut</code>. But the <strong>lost update</strong> can be written in safe Rust too: with an atomic, by doing a <code>load</code> and then a <code>store</code>, or with a <code>Mutex</code> released between the read and the write. The idiomatic fix is to make the three operations one: <code>AtomicUsize::fetch_add</code>, or a <code>Mutex</code> held from start to finish.</span>`,
    },
    {
      title: 'Critical section and correctness properties',
      html: `
<p><strong>Critical section</strong>: the piece of code that accesses the shared resource and must run <strong>one thread at a time</strong>. Every solution to the critical-section problem must satisfy:</p>
<ol>
<li><strong>Mutual exclusion</strong>: at most one thread inside. <em>(safety)</em></li>
<li><strong>Progress</strong>: if nobody is inside and someone wants in, someone gets in: the decision can't be postponed forever. <em>(liveness)</em></li>
<li><strong>Bounded waiting</strong>: nobody waits forever while others get in again and again (no starvation). <em>(fairness)</em></li>
</ol>
<p>The mental model: each concurrent process runs an <strong>infinite loop</strong> whose code is split into a <strong>critical part</strong> and a <strong>non-critical part</strong>. The critical section must <strong>make progress</strong> (if you get in, you eventually finish and leave); the non-critical part needs neither progress nor exclusivity: the process can terminate there, or stay in an infinite loop, without affecting the others.</p>
<span class="tip">Watch the course's classification: <strong>absence of deadlock</strong> is a <em>safety</em> property, because a deadlock happens at a specific instant (the state where everyone is waiting on each other). <strong>Starvation</strong> and <strong>livelock</strong>, on the other hand, are <em>liveness</em>: you can never point to the moment it broke, only that the process never made progress. And note that a hung program still satisfies mutual exclusion: that's why several properties are needed, one isn't enough.</span>`,
    },
    {
      title: 'Locks: the mechanism',
      html: `
<p><strong>Locks</strong> are synchronization mechanisms that <strong>ensure mutual exclusion</strong>: they let only one process access a critical section at a time. Implementing them needs support from both the <strong>hardware</strong> and the <strong>operating system</strong>.</p>
<p>They are implemented as lock variables holding the lock's state, with two methods:</p>
<ul>
<li><strong><code>lock()</code></strong>: the process <strong>blocks</strong> until it can acquire the lock.</li>
<li><strong><code>unlock()</code></strong>: the process releases the lock it acquired earlier.</li>
</ul>
<p>Characteristics and pitfalls:</p>
<ul>
<li>Threads must take the lock (or wait until it's released) and <strong>release it</strong> when done so that someone else can take it.</li>
<li><strong>If the lock is never released, you get a deadlock.</strong></li>
<li><strong>Read lock</strong> (shared): many can access as long as nobody is writing.</li>
<li><strong>Write lock</strong> (exclusive): only one can access the critical section.</li>
</ul>
<p><strong>In UNIX</strong> locks are placed on <strong>files</strong> (<code>flock</code>, <code>fcntl</code>) and are called <em>shared locks</em> (read) and <em>exclusive locks</em> (write). To take a read lock you wait until there is no write lock; to take a write lock you wait until there are no locks of any kind. They are <strong>advisory</strong>: the OS doesn't stop a process from reading or writing the file without asking for the lock, so they only work if <strong>every process follows the protocol</strong>.</p>
<p><strong>In Rust</strong> locks live in <code>std::sync</code>: <code>Mutex</code> (mutual exclusion), <code>RwLock</code> (its two modes, <code>read</code> and <code>write</code>, are the shared and exclusive locks) and <code>OnceLock</code> (initialize a value exactly once from several threads). <code>Mutex</code> and <code>RwLock</code> return a guard that releases the lock through <strong>RAII</strong>; <code>OnceLock</code> has no guard: <code>get_or_init</code> returns a plain <code>&amp;T</code> to the initialized value, and there is nothing to release. Unlike UNIX, they are not advisory: the data lives <em>inside</em> the lock and the compiler won't let you touch it without taking it.</p>`,
    },
    {
      title: 'Mutex and Arc: sharing state safely',
      widget: 'mutex-detail',
      html: `
<p>Rust's <code>Mutex&lt;T&gt;</code> <strong>wraps the data</strong>, not just the code: the only way to touch the <code>T</code> is through <code>lock()</code>, which returns a <code>MutexGuard</code>, a smart pointer that <strong>releases the lock automatically when it goes out of scope</strong> (RAII). You can't forget the unlock.</p>
<span class="rust">let counter = Arc::new(Mutex::new(0));
for _ in 0..N {
    let c = Arc::clone(&amp;counter);
    thread::spawn(move || {
        *c.lock().unwrap() += 1;
    });
}</span>
<ul>
<li><strong><code>Arc</code></strong> (atomically reference counted): lets <em>several</em> threads own the same data. <code>Rc</code> won't do: its counter isn't atomic → it isn't <code>Send</code>.</li>
<li>The combo <code>Arc&lt;Mutex&lt;T&gt;&gt;</code> = <strong>share</strong> (Arc) + <strong>mutate exclusively</strong> (Mutex).</li>
<li><code>lock()</code> returns <code>Err</code> if another thread panicked while holding the lock: the mutex is <strong>poisoned</strong>, because the data might have been left inconsistent.</li>
</ul>
<span class="warn">Keep the critical section SHORT. Everything you do while holding the lock serializes the program: while one thread is inside, the others don't make progress. And never do I/O or long waits while holding a lock.</span>`,
    },
    {
      title: 'Arc and Rc: shared ownership',
      widget: 'arc-detail',
      html: `
<p>In Rust every value has <strong>a single owner</strong>. For several owners to share it there are <strong>reference-counted</strong> pointers: each <code>clone()</code> increments the counter, each <code>drop()</code> decrements it, and when it reaches <strong>0</strong> the memory is freed.</p>
<ul>
<li><strong><code>Rc&lt;T&gt;</code></strong> (reference counted): a <strong>NON-atomic</strong> counter → faster, but only valid <strong>within a single thread</strong>. <strong>It doesn't implement <code>Send</code></strong>.</li>
<li><strong><code>Arc&lt;T&gt;</code></strong> (atomically reference counted): the counter is updated with <strong>atomic operations</strong> → it can be shared across threads. It is <code>Send</code> + <code>Sync</code> <strong>when <code>T</code> is</strong>: <code>Arc&lt;RefCell&lt;i32&gt;&gt;</code>, for example, can't be sent to another thread.</li>
</ul>
<p>The underlying reason is exactly the counter race condition: <code>counter += 1</code> is three instructions (load / add / store), and if two threads interleave them <strong>an increment is lost</strong>. A counter that ends up too low means freeing the memory <strong>while someone is still using it</strong> → <em>use after free</em>.</p>
<span class="warn">Beware the typical confusion: <code>Arc&lt;T&gt;</code> makes it safe to <strong>share the pointer</strong>, NOT to mutate the data. Mutating also needs exclusion: that's why the combo is <code>Arc&lt;Mutex&lt;T&gt;&gt;</code>: Arc to share, Mutex to mutate.</span>`,
    },
    {
      title: 'RwLock: many readers OR one writer',
      widget: 'rwlock-detail',
      html: `
<p><code>RwLock&lt;T&gt;</code> distinguishes accesses: <code>read()</code> allows <strong>N simultaneous readers</strong>; <code>write()</code> requires <strong>full exclusivity</strong>. Ideal when reads dominate (configuration, caches, routing tables).</p>
<ul>
<li>Rule: <em>many readers</em> XOR <em>one writer</em>. It mirrors the borrow checker's reference rule (many <code>&amp;T</code> XOR a single <code>&amp;mut T</code>), but checked at runtime.</li>
<li>Risk: <strong>writer starvation</strong> if readers keep arriving. Implementations usually prioritize queued writers to avoid it.</li>
</ul>
<span class="rust">fn read(&amp;self)  -&gt; LockResult&lt;RwLockReadGuard&lt;T&gt;&gt;   // blocks until it gets shared access
fn write(&amp;self) -&gt; LockResult&lt;RwLockWriteGuard&lt;T&gt;&gt;  // blocks until it gets exclusive access</span>
<p>Both return a guard that releases the lock through <strong>RAII</strong> when it goes out of scope. Rust requires <code>T</code> to be <strong><code>Send</code></strong> to share it across threads, and <strong><code>Sync</code></strong> to allow concurrent access by readers.</p>
<span class="warn"><strong>Poisoned locks</strong>: if a thread takes the lock exclusively (write) and calls <code>panic!</code> while holding it, the lock becomes <strong>poisoned</strong>: the data may have been left half-modified. Every later call to <code>read()</code> and <code>write()</code> returns <code>Err</code>. That's what the <code>.unwrap()</code> you see everywhere is unwrapping.</span>`,
    },
    {
      title: 'Atomics: synchronization without locks',
      html: `
<p>For small data (counters, flags) there are indivisible hardware operations: <code>AtomicUsize</code>, <code>AtomicBool</code>, etc. <code>fetch_add(1, Ordering::SeqCst)</code> does the read-add-write <strong>in a single atomic operation</strong>: no lock, no blocking, no lost update.</p>
<ul>
<li>Much cheaper than a Mutex, but only for simple operations on one value.</li>
<li>The <code>Ordering</code> (Relaxed, Acquire/Release, SeqCst) controls which memory reorderings are allowed. The course's rule of thumb: <code>SeqCst</code> until you know exactly why to relax it.</li>
</ul>
<span class="tip">Decision hierarchy: a counter? atomic. A structure? Mutex. Reads dominate? RwLock. Avoiding sharing altogether? channels/actors.</span>`,
    },
  ],
};
