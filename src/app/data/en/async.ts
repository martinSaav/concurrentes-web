import { Section } from '../content';

export const ASYNC: Section = {
  slug: 'async',
  title: 'Async/await',
  short: 'Async',
  icon: '⚡',
  color: '#ffd54f',
  tag: 'Week 3',
  tagline: 'Thousands of I/O tasks without thousands of threads: futures, poll, executor.',
  topics: [
    {
      title: 'The problem with threads',
      widget: 'timeline-detail',
      html: `
<p>An OS thread isn't free: each one reserves its own <strong>stack</strong>: 2 MiB by default in Rust (the main thread on Linux gets 8 MiB). It is virtual memory: only the pages the thread actually touches take up RAM, but the reserved space still adds up. If an application creates thousands of threads (a server with thousands of open connections), <strong>memory demand</strong> becomes the bottleneck long before the CPU does.</p>
<p>And most of those threads aren't even working: they are <strong>blocked in a system call</strong> waiting for the network or the disk. Look at the timeline of a typical synchronous request: <code>connect</code>, <code>write_all</code>, <code>read_to_string</code>. Between each of them, the thread spends most of its time <strong>waiting</strong>, unable to do anything else.</p>
<div class="tablewrap"><table>
<tr><th>Feature</th><th>Async/await</th><th>Traditional threads</th></tr>
<tr><td>Memory use</td><td>Much lower: <strong>~1 KB per task</strong></td><td>Higher: <strong>2 MiB of reserved stack</strong> per thread in Rust (only what's used takes RAM)</td></tr>
<tr><td>Creation time</td><td>Very fast (<strong>~300 ns</strong>)</td><td>Slower (<strong>~15 µs</strong> or more)</td></tr>
<tr><td>Context switch</td><td>Very efficient: doesn't involve the operating system</td><td>Expensive: switching stack, registers, etc.</td></tr>
<tr><td>Scalability</td><td>Excellent: can handle <strong>thousands/millions</strong> of tasks</td><td>Limited: tens/thousands of threads</td></tr>
<tr><td>Resource blocking</td><td>Avoids blocking when used correctly</td><td>Blocking is common (mutexes, semaphores, etc.)</td></tr>
<tr><td>Idle CPU use</td><td>Very low (waits without blocking)</td><td>Very low too: a blocked thread uses no CPU. What it costs is its stack and the context switch to wake it up</td></tr>
</table></div>
<p><strong>Pros and cons of each model:</strong></p>
<div class="tablewrap"><table>
<tr><th></th><th>Async (tasks)</th><th>OS threads</th></tr>
<tr><td>Pros</td><td>Very lightweight: thousands or millions of tasks with little memory. Creating them and switching between them is cheap, because it doesn't go through the OS. While waiting for I/O they don't take up a thread. The code looks like synchronous code.</td><td><strong>Real parallelism</strong>: they use every core. They are <strong>preemptive</strong>: the OS takes the CPU away from a thread even if it doesn't yield, so a slow one doesn't stall the others. Simpler code, no <code>async</code>/<code>await</code>, no Pin and no executor. Any blocking library works.</td></tr>
<tr><td>Cons</td><td><strong>Cooperative</strong>: tasks only switch at an <code>.await</code>. A long computation or a blocking call <strong>freezes the executor</strong> and all its tasks. It adds nothing for CPU-bound work. It adds complexity: futures, Pin, <code>'static</code>, and you need a runtime and async libraries.</td><td>Expensive in memory (2 MiB of reserved stack per thread in Rust) and slow to create. Context switches go through the OS. With thousands of connections it doesn't scale: most threads spend their time blocked waiting. They share memory, so they bring race conditions and locks.</td></tr>
<tr><td>Example use</td><td>A web or chat server with thousands of open connections, a crawler making many HTTP requests, a proxy. All of that is lots of I/O and little computation.</td><td>Image processing, matrix multiplication, file compression, the parallel word count. All of that is lots of computation, spread across cores (or with rayon).</td></tr>
</table></div>
<span class="tip">For massive I/O, async wins by several orders of magnitude. For CPU-bound work, threads are still the tool: async doesn't give you more cores.</span>`,
    },
    {
      title: 'Rust async tasks',
      html: `
<p><strong>Asynchronous tasks</strong> interleave work on a single thread (or a small pool). They are much <strong>lighter</strong> than threads, faster to create and with less memory overhead → you can have <strong>thousands or tens of thousands</strong> in a program.</p>
<p>The nice part: async code <strong>looks like</strong> synchronous code. It's almost the same, except for the blocking operations, which are handled differently. Compare a server's acceptor loop:</p>
<span class="rust">// synchronous: one thread per connection
for socket in listener.incoming() {
    let groups = chat_table.clone();
    thread::spawn(|| serve(socket?, groups));
}

// asynchronous: one TASK per connection
let mut conns = listener.incoming();
while let Some(socket) = conns.next().await {
    let groups = chat_table.clone();
    task::spawn(async { serve(socket?, groups).await });
}</span>
<p>Same skeleton: <code>.await</code> marks where the task may yield control, and <code>spawn</code> launches tasks instead of threads.</p>`,
    },
    {
      title: 'Futures: the piñata model',
      widget: 'poll-detail',
      html: `
<p>Rust models "a result that isn't there yet" with the <code>Future</code> trait:</p>
<span class="rust">trait Future {
    type Output;
    fn poll(self: Pin&lt;&amp;mut Self&gt;, cx: &amp;mut Context) -&gt; Poll&lt;Self::Output&gt;;
}
enum Poll&lt;T&gt; { Ready(T), Pending }</span>
<ul>
<li><code>poll()</code> asks "are you done yet?". It returns <code>Ready(output)</code> if so, <code>Pending</code> if not yet. <strong>It never blocks</strong>: it answers right away and returns.</li>
<li>The course's <strong>piñata</strong> 🪅 model: the only thing you can do with a future is <strong>hit it with poll</strong> until the value falls out. Each poll <strong>advances as far as it can</strong> and saves its state for the next one.</li>
<li>The OS provides the system calls (epoll/kqueue) that say <em>when</em> it's worth polling again; you don't poll blindly.</li>
</ul>
<p>The <strong><code>async-std</code></strong> crate provides async versions of the std I/O (including an asynchronous <code>Read</code>). The animation follows the lecture's <code>cheapo_request</code> poll by poll.</p>`,
    },
    {
      title: 'async fn and await expressions',
      html: `
<p>When compiled, an <code>async fn</code> becomes a <strong>state machine</strong>. The key points:</p>
<ul>
<li>Calling an async fn <strong>returns immediately</strong>, before running the body: it returns a <code>Future</code> that holds the arguments and space for the local variables.</li>
<li>When it's polled the first time, the body runs <strong>up to the first <code>await</code></strong>. If the sub-future isn't ready, it returns <code>Pending</code> and the whole function returns Pending.</li>
<li>The <code>await</code> expression takes ownership of the future and polls it: if it's <code>Ready</code>, the value is unwrapped and execution <strong>continues</strong>; if it's <code>Pending</code>, it propagates Pending to its caller.</li>
<li>The future <strong>stores the point to resume from</strong>: the next poll continues from that await, not from the start. That's why local variables live inside the future, not on the stack.</li>
</ul>
<span class="warn"><code>await</code> expressions can only be used inside <code>async</code> functions or blocks. It makes sense: they are exactly the points where that code needs to be able to pause and yield, something a plain synchronous function can't do.</span>`,
    },
    {
      title: 'Executors: block_on, spawn and the pool',
      widget: 'async-detail',
      html: `
<p>Futures are lazy: <strong>someone has to poll them</strong>. That someone is the <strong>executor</strong>.</p>
<ul>
<li><strong><code>block_on(future)</code></strong>: a <strong>synchronous</strong> function that runs a future until it gets its final value. It's the <em>adapter</em> from the async world to the synchronous one (typically in <code>main</code>). It knows how long to sleep between polls thanks to the waker: no busy-waiting. <span class="warn">Never call it inside an async function: it blocks the whole thread and every other task with it.</span></li>
<li><strong><code>task::spawn_local(future)</code></strong>: adds a future to the pool that <code>block_on</code> is already running, so it gets polled <em>together with</em> the others. Analogous to <code>thread::spawn</code>, but the tasks share a thread. Lifetimes must be <code>'static</code>.</li>
<li><strong><code>task::spawn(future)</code></strong>: puts it in a <strong>thread pool</strong> dedicated to polling futures, so no separate block_on is needed.</li>
</ul>
<p>The key: switching from one task to another happens <strong>only at <code>await</code>s</strong>. All async execution is really a series of synchronous calls to <code>poll</code> that return quickly. The animation shows the executor sharing one thread among three tasks, and what happens if one of them hogs it.</p>`,
    },
    {
      title: "Long computations: don't block the executor",
      html: `
<p>The Achilles' heel of the cooperative model: since task switching <strong>only happens at an <code>await</code></strong>, a function doing a <strong>long computation without awaits</strong> gives no other task a chance. The executor is held hostage.</p>
<p>The two tools for that:</p>
<ul>
<li><strong><code>task::yield_now().await</code></strong>: helps concurrency by yielding control voluntarily. The first time it's polled it returns <code>Pending</code> (and reschedules itself); the next time, <code>Ready(())</code>. Useful to break up a heavy loop.</li>
<li><strong><code>task::spawn_blocking(closure)</code></strong>: sends blocking or heavy work to a dedicated <strong>OS thread</strong>, so the executor doesn't freeze.</li>
</ul>
<span class="warn">The course's mental rule (the Drake meme): async <strong>YES</strong> for calling external services, reading files, serving HTTP requests. Async <strong>NO</strong> for computing a factorial, multiplying matrices, the philosophers or shared state with locks: that's CPU work and goes with threads/rayon.</span>`,
    },
    {
      title: 'The Pin type (why it exists)',
      html: `
<p>An async fn's state machine often contains <strong>references to its own local variables</strong> (self-references): a pointer to another field of the same future. If that future were <strong>moved</strong> in memory, the pointer would still point to the old address → garbage.</p>
<ul>
<li>That's why <code>poll</code> takes <code>Pin&lt;&amp;mut Self&gt;</code>: <strong><code>Pin</code></strong> is a promise that the value <strong>won't move</strong> from its place in memory.</li>
<li>Almost every type implements the auto-trait <strong><code>Unpin</code></strong> (like <code>Send</code>/<code>Sync</code>): for them Pin changes nothing. Only types marked <code>!Unpin</code> (like futures with self-references) are really "pinned down".</li>
<li>With a <code>!Unpin</code> type, Pin makes it <strong>impossible</strong> to call methods that need <code>&amp;mut T</code> and could move it (like <code>mem::swap</code>).</li>
</ul>
<span class="tip">Understanding the "why" is enough: futures reference themselves, moving them would break those pointers, and Pin is the type-level guarantee that they don't move. You don't need to fight Pin's API; you need to explain the problem it solves.</span>`,
    },
  ],
};
