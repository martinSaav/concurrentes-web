import { Section } from '../content';

export const INTRO: Section = {
  slug: 'intro',
  title: 'Concurrency and Rust',
  short: 'Intro',
  icon: '🦀',
  color: '#f0883e',
  tag: 'Week 1',
  tagline: 'What concurrency is, why Rust, threads and ownership.',
  topics: [
    {
      title: 'Fundamental definitions',
      html: `
<ul>
<li><strong>Program</strong>: a set of data, assignments and control-flow instructions that compile to machine instructions, run <strong>sequentially</strong> on a processor and access data in memory.</li>
<li><strong>Concurrent program</strong>: a <strong>finite</strong> set of sequential programs that can run <strong>in parallel</strong>.</li>
<li><strong>Process</strong>: each of the sequential programs that make up the concurrent program. Each one is a finite set of <strong>atomic instructions</strong>.</li>
<li><strong>Execution of a concurrent program</strong>: the sequence of atomic instructions obtained by <strong>arbitrarily interleaving</strong> the atomic instructions of its processes. This definition is the key to everything: "arbitrarily" is where non-determinism comes from.</li>
<li><strong>Parallel system</strong>: several programs running simultaneously on <strong>different processors</strong>.</li>
<li><strong>Multitasking</strong>: running several processes concurrently over a period of time; the <strong>scheduler</strong> (part of the OS kernel) coordinates access to the processors.</li>
<li><strong>Multithreading</strong>: a language construct that allows concurrent execution of <strong>threads within the same program</strong>.</li>
</ul>
<p>And the two problems that run through the whole course:</p>
<ul>
<li><strong>Synchronization</strong>: <strong>temporal</strong> coordination between processes (who may proceed, and when).</li>
<li><strong>Communication</strong>: the <strong>data</strong> processes need to share to do the program's job.</li>
</ul>
<span class="tip">Synchronization and communication are the two complexities that get <em>much</em> harder in distributed systems: with no shared memory and no common clock, both have to be built out of messages that may get lost.</span>`,
    },
    {
      title: 'Concurrency vs parallelism',
      html: `
<p><strong>Concurrency</strong>: structuring a program as several activities that <strong>make progress in overlapping time periods</strong> and compete or cooperate for resources. It is a <em>design</em> concept. <strong>Parallelism</strong>: literally running <strong>at the same time</strong> on different hardware (several cores). It is an <em>execution</em> concept.</p>
<ul>
<li>You can have concurrency <strong>without</strong> parallelism: a single core interleaving threads (time-slicing).</li>
<li>You can have parallelism with almost no "visible" concurrency: pure data parallelism (SIMD/GPU).</li>
</ul>
<p>Why bother? <strong>Performance</strong> (use N cores — clock speeds stopped growing, core counts multiplied), <strong>latency/responsiveness</strong> (don't block the UI or the server while waiting for I/O) and <strong>structure</strong> (model problems that are inherently concurrent).</p>
<span class="tip">The textbook question: "is concurrency the same as parallelism?" No. Concurrency = dealing with many things at once (structure); parallelism = doing many things at once (execution).</span>`,
    },
    {
      title: 'The 5 concurrency models',
      html: `
<p>The whole course can be read as a tour of <strong>five models</strong> for structuring a concurrent program. Choosing the right model for the problem is the most important design decision:</p>
<div class="tablewrap"><table>
<tr><th>Model</th><th>Idea</th><th>Best for</th><th>Drawback</th></tr>
<tr><td>1 · Shared mutable state</td><td>Processes share variables; access to regions that must not overlap is serialized with locks</td><td>In-memory databases, multi-client servers writing to the same structure, networked games</td><td>Every access must be protected; locks can slow the system down and bring races and deadlocks</td></tr>
<tr><td>2 · Fork-Join</td><td>The task is split into <strong>independent</strong> subtasks (fork), solved in parallel and joined back (join)</td><td>Scientific computing, massive data, recursive algorithms (mergesort, graph search), image processing</td><td>Subtasks must be independent: it doesn't fit every problem</td></tr>
<tr><td>3 · Channels / Messages</td><td>Communication paths between processes: instead of sharing memory, information is transmitted</td><td>Distributed systems, microservices, processing pipelines, sensor monitoring</td><td>Coordinating the messages is complex</td></tr>
<tr><td>4 · Asynchronous</td><td>Many cooperative tasks on few threads; nobody blocks while waiting for I/O</td><td>Web servers with thousands of requests, apps calling external APIs, anything I/O-bound</td><td>Hard to read when callbacks or badly structured promises are overused</td></tr>
<tr><td>5 · Actors</td><td>An entity with private state + a mailbox; only it mutates its state, processing messages one at a time</td><td>Games (each NPC an actor), chats, traffic simulators</td><td>Bottlenecks in very busy actors; bad when actors depend heavily on each other</td></tr>
</table></div>
<span class="tip">The conceptual progression: models 1 and 2 share memory (and 2 sidesteps the problem by making tasks independent); models 3, 4 and 5 avoid it by communicating. Hence the motto: <em>"don't communicate by sharing memory; share memory by communicating"</em>.</span>`,
    },
    {
      title: 'Processes vs threads',
      widget: 'memory-detail',
      html: `
<div class="tablewrap"><table>
<tr><th></th><th>Process</th><th>Thread</th></tr>
<tr><td>Definition</td><td>A program in execution</td><td>A unit of execution inside a process</td></tr>
<tr><td>Memory</td><td>Has its <strong>own</strong> memory space</td><td><strong>Shares</strong> the process memory</td></tr>
<tr><td>Independence</td><td>Fully independent</td><td>Depends on the process and on the other threads</td></tr>
<tr><td>Creation cost</td><td>High</td><td>Low (lightweight)</td></tr>
<tr><td>Communication</td><td>Hard: IPC (pipes, sockets…)</td><td>Easy: shared variables and memory</td></tr>
<tr><td>Failures</td><td>If one dies, the others are unaffected</td><td>If one fails, it can bring down the whole process</td></tr>
</table></div>
<p>Threads share the process <strong>heap</strong> and global memory segments, but each one has its <strong>own stack</strong> (local variables, return address, temporaries) and its own execution context — which is why they need <strong>context switching</strong>.</p>
<span class="warn">Two threads <em>reading</em> at the same time is not a problem. The problem starts as soon as one <strong>writes</strong> while another reads: then sharing the heap requires <strong>explicit synchronization</strong>.</span>
<p><strong>Process execution states.</strong> The scheduler moves a process between five states, depending on whether a CPU is free and on system events:</p>
<ul>
<li><strong>New</strong>: being created.</li>
<li><strong>Ready</strong>: could run, waiting to be given the CPU.</li>
<li><strong>Running</strong>: has the CPU.</li>
<li><strong>Blocked</strong> (waiting): waiting for an event, such as an I/O operation finishing, a lock being released or a semaphore being signalled. Even with a free CPU, it can't run.</li>
<li><strong>Terminated</strong>: finished, either on its own (<code>exit</code>) or because another process killed it.</li>
</ul>
<p>A process that calls <code>exit</code> doesn't disappear right away: it becomes a <strong>zombie</strong>. It has already released its resources, but its entry stays in the process table until the parent reads its exit code (with <code>wait</code>).</p>
<span class="tip">This connects to the whole course: a semaphore <code>wait</code>, a <code>lock()</code> on a taken lock or a <code>recv()</code> with no messages move the process to <strong>blocked</strong>, and the matching <code>signal</code>, <code>unlock</code> or <code>send</code> moves it back to <strong>ready</strong>. Busy waiting, on the other hand, stays <strong>running</strong>, burning CPU for nothing.</span>`,
    },
    {
      title: 'Preemptive vs cooperative',
      html: `
<p>Two models for how control is taken away from a task:</p>
<ul>
<li><strong>Preemptive</strong> (by interruption): the <strong>system decides</strong> when to interrupt a task; it can pause it at any moment, even if it didn't yield voluntarily. This allows sharing the CPU fairly. <em>Example: threads on Linux or Windows.</em></li>
<li><strong>Cooperative</strong>: tasks <strong>yield control voluntarily</strong>; the system can't interrupt a task that doesn't let it. It requires "well-behaved" tasks that yield regularly. <em>Example: async/await in Rust — a Future only makes progress (and only yields) at an <code>await</code>.</em></li>
</ul>
<span class="warn">The downside of the cooperative model: a badly behaved task (a long computation without a single <code>await</code>) <strong>freezes all the others</strong>. In the preemptive model that can't happen, because the OS interrupts it anyway.</span>`,
    },
    {
      title: 'The price: non-determinism',
      html: `
<p>The price of concurrency with shared state: the <strong>scheduler</strong> decides when each thread runs, and that decision <strong>changes between runs</strong>. The result can depend on the <strong>interleaving</strong> of operations → <strong>non-determinism</strong>.</p>
<p>That is where the hardest bugs in practice come from: <strong>race conditions</strong> that show up once every thousand runs, <strong>deadlocks</strong> that only happen under load, and the infamous <em>heisenbugs</em> (you add a <code>println!</code> to debug and the bug disappears because you changed the timing).</p>
<span class="warn">"I ran it 100 times and it worked" is NOT evidence of correctness in concurrency. A concurrent program is correct if it is correct for ALL possible interleavings.</span>`,
    },
    {
      title: 'Threads in Rust: spawn and join',
      html: `
<p>The basic unit: <code>std::thread</code>. Each thread has its own stack; they share the process heap.</p>
<span class="rust">let handle = thread::spawn(move || {
    // runs in parallel
    heavy_work()
});
let result = handle.join().unwrap(); // waits and gets the value back</span>
<ul>
<li><code>spawn</code> takes a <strong><code>move</code> closure</strong>: it takes ownership of what it captures (the thread may outlive the function that created it).</li>
<li><code>join()</code> <strong>blocks</strong> until the thread finishes and returns a <code>Result</code>: it is <code>Err</code> if the thread panicked — the panic is <em>not</em> propagated on its own.</li>
<li>If the <code>JoinHandle</code> is dropped without joining, the thread is <em>detached</em>; when <code>main</code> returns, the process dies and takes every thread with it.</li>
</ul>`,
    },
    {
      title: 'Why Rust: ownership and "fearless concurrency"',
      html: `
<p>The big idea: <strong>data races</strong> need (1) two or more threads accessing the same data, (2) at least one write, (3) no synchronization. Rust's <strong>ownership</strong> system makes that combination <strong>fail to compile</strong>:</p>
<ul>
<li>You have <strong>either one</strong> mutable reference (<code>&amp;mut T</code>) <strong>or</strong> many immutable ones (<code>&amp;T</code>) — never both.</li>
<li><strong><code>Send</code></strong>: the type can be <strong>transferred</strong> to another thread. <strong><code>Sync</code></strong>: it can be <strong>shared by reference</strong> (<code>&amp;T</code> is <code>Send</code>). They are marker traits that the compiler derives and checks.</li>
<li>Example: <code>Rc&lt;T&gt;</code> is not <code>Send</code> (non-atomic counter) → use <code>Arc&lt;T&gt;</code>. <code>RefCell</code> is not <code>Sync</code> → use <code>Mutex</code>.</li>
</ul>
<span class="warn">Rust prevents <em>data races</em> at compile time, but it does NOT prevent logical <em>race conditions</em> (e.g. check-then-act in two steps), NOR deadlocks, NOR starvation. "Fearless concurrency" is not "bugless concurrency".</span>`,
    },
  ],
};
