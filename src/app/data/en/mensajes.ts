import { Section } from '../content';

export const MENSAJES: Section = {
  slug: 'mensajes',
  title: 'Channels and actors',
  short: 'Messages',
  icon: '📬',
  color: '#58a6ff',
  tag: 'Week 7',
  tagline: '"Don\'t communicate by sharing memory: share memory by communicating."',
  topics: [
    {
      title: 'How communication is classified',
      html: `
<p>Channels are the tool for communicating threads or tasks that live inside the same process. Communication models are classified along three axes:</p>
<p><strong>1 · Type of communication</strong></p>
<ul>
<li><strong>Synchronous</strong>: the sender <strong>waits</strong> for the receiver to get the message (blocking). E.g. synchronized <code>send()</code> and <code>recv()</code>.</li>
<li><strong>Asynchronous</strong> (buffered): the sender <strong>doesn't wait</strong>; the message is stored in an intermediate buffer.</li>
</ul>
<p><strong>2 · Addressing</strong>: how is the recipient of a message decided?</p>
<ul>
<li><strong>Symmetric</strong>: both processes know each other explicitly.</li>
<li><strong>Asymmetric</strong>: only the sender or the receiver knows the other.</li>
<li><strong>No addressing</strong>: messages are matched <strong>by content</strong> (as in Linda or tuplespaces).</li>
</ul>
<p><strong>3 · Data flow</strong></p>
<ul>
<li><strong>One-way</strong>: a single direction (sender → receiver).</li>
<li><strong>Two-way</strong>: back and forth (like a full-duplex socket).</li>
</ul>
<p>A <strong>channel</strong> connects processes (or threads), has a name and is <strong>typed</strong> (e.g. a channel of int). It can be synchronous (unbuffered) or asynchronous (with an internal buffer), and is usually one-way.</p>
<p><strong>Selective input</strong>: lets you listen on several channels and react to the first one that receives something. It is the good old <code>select</code>:</p>
<span class="rust">either
   ch1 =&gt; var1
or
   ch2 =&gt; var2
or
   ch3 =&gt; var3</span>`,
    },
    {
      title: 'mpsc channels in Rust',
      widget: 'mpsc-detail',
      html: `
<p>An alternative to shared state: threads pass <strong>messages</strong> through a channel. In Rust, <code>std::sync::mpsc</code>: <strong>multiple producer, single consumer</strong>. The <code>Sender</code> (<strong>tx</strong>) is cloned for N producers; the <code>Receiver</code> (<strong>rx</strong>) is unique.</p>
<span class="rust">let (tx, rx) = mpsc::channel();
thread::spawn(move || {
    let val = String::from("Hello");
    tx.send(val).unwrap();
});
let received = rx.recv().unwrap();</span>
<ul>
<li>They are <strong>one-way</strong>: the reading end goes to one thread and the writing end to another.</li>
<li>They are <strong>typed</strong> (they carry values of a specific type).</li>
<li>Safe for multiple producers but <strong>a single receiver</strong>: the sending end (<code>tx</code>) can be cloned, the receiving end can <strong>not</strong>.</li>
<li>A message <strong>transfers ownership</strong>: after <code>send(data)</code>, the producer can no longer touch it, which avoids two parties accessing the same memory region. The borrow checker turns "don't share memory" into a compiled rule.</li>
<li><code>recv()</code> blocks until there is a message; it returns <code>Err</code> only once <strong>all</strong> senders have been dropped <strong>and the queue is empty</strong>: whatever had already been sent is still received. That's how the end is detected: closing the channel is the natural "join".</li>
<li>Bounded variant: <code>sync_channel(N)</code>: if the buffer is full, <code>send()</code> blocks: <strong>backpressure</strong> for free.</li>
</ul>
<span class="tip"><strong>Philosophers with channels</strong>: define an array of 5 channels of booleans, one per fork, each holding a <code>true</code>. Philosopher i receives from channel i and channel (i+1) mod 5 (waits for both forks) and when done gives them back by sending <code>true</code> to each. The value doesn't matter: it's used as "dummy" data: what synchronizes is the <em>act</em> of sending and receiving. As it stands it can <strong>deadlock</strong>: if all 5 receive from their first channel at once, each one waits for its second one forever. The fix is the same as with semaphores: one of them asks for them in the opposite order, or at most 4 sit down at a time.</span>`,
    },
    {
      title: 'Remote Procedure Calls (RPC)',
      html: `
<p>They let a client <strong>run functions on a server</strong> located on another processor. The idea: when a process wants to call a function that isn't on its machine but on another one, it can't just call <code>myFunction()</code>: it needs a <strong>local representative</strong> of that remote function.</p>
<ul>
<li><strong>Stubs</strong> have to be implemented on both ends: a stub is a small piece of intermediary code that acts as a <strong>bridge</strong> between client and server.</li>
<li>The stubs make up the <strong>remote interfaces</strong> used to compile client and server.</li>
<li>It requires <strong>service location</strong> and <strong>sending the parameters</strong> to the server (<em>parameter marshalling</em>: serializing the arguments to send them over the network).</li>
</ul>`,
    },
    {
      title: 'The actor model',
      widget: 'actors-detail',
      html: `
<p><strong>Motivation: why the model exists.</strong> Programming with shared state and locks has fundamental problems:</p>
<ul>
<li>It's easy to get wrong: <strong>race conditions</strong> if a lock is missing, <strong>deadlocks</strong> if locks are taken in different orders, and it's very hard to reason about every possible interleaving.</li>
<li>Locks <strong>don't compose</strong>: two modules that are correct on their own can deadlock when used together.</li>
<li>Locks <strong>serialize</strong>: with many cores, threads spend more time waiting for the lock than working.</li>
<li>It doesn't work for <strong>distributed systems</strong>: across different machines there is no shared memory to put a lock in.</li>
</ul>
<p>The actor model's proposal (Hewitt, 1973): build the system out of independent entities that <strong>share nothing</strong> and only communicate through <strong>asynchronous messages</strong>. Without shared memory there are no critical sections to protect and no locks to forget. Also:</p>
<ul>
<li>The same model works on <strong>one machine or many</strong>: you send a message to an <em>address</em>, wherever the actor is (location transparency).</li>
<li><strong>It scales</strong>: actors are so lightweight you can have thousands or millions.</li>
<li><strong>Fault tolerance</strong>: if an actor fails, its supervisor decides what to do (restart it, stop it). It's the "let it crash" philosophy of Erlang and Akka.</li>
</ul>
<p><strong>Actor entities.</strong> The actor is the main entity of the model, based on <strong>message passing</strong>: actors are <strong>lightweight</strong> (you can create thousands, instead of threads), encapsulate behaviour and state, and a supervisor actor can create child actors. For each message it receives, an actor can only do three things:</p>
<ol>
<li><strong>Send messages</strong> to other actors whose address it knows.</li>
<li><strong>Create</strong> new actors.</li>
<li><strong>Decide how it will handle the next message</strong>, i.e. change its internal state.</li>
</ol>
<p>It is made of:</p>
<ul>
<li><strong>Address</strong>: where to send it messages. It's its "name" or ID.</li>
<li><strong>Mailbox</strong>: a <strong>FIFO</strong> of the latest messages received.</li>
</ul>
<p>Incoming messages are queued; each actor processes its mailbox <strong>sequentially</strong>. That way actors <strong>avoid critical sections</strong>: each actor has local memory that is only mutated by processing one message at a time.</p>
<ul>
<li>Its internal state is an <strong>implicit mutex</strong>: since it only processes one message at a time, while it handles that message it can't process another one simultaneously → you can never have two things trying to mutate the internal state at once.</li>
<li>Messages are simple <strong>immutable</strong> structures: no races on the data, no locks between the data; once the sender has the message it will send, the receiver can't modify it.</li>
<li>Actors created by another one are <strong>child actors</strong>, and the creator is their <strong>supervisor</strong>. They <strong>share no memory</strong> with other actors.</li>
</ul>
<span class="tip">Why don't actors need a Mutex? Because the state is private and the mailbox serializes access: processing one message at a time IS mutual exclusion. The price: everything becomes asynchronous and the messages have to be designed.</span>`,
    },
    {
      title: 'Actors in Rust: Actix',
      html: `
<p><strong>Actix</strong> uses <strong>Tokio</strong> (an asynchronous runtime) and futures. Each actor runs in an execution context <code>Context&lt;A&gt;</code> that manages its mailbox, runs its logic and can stop or restart it.</p>
<p><strong>What is an Arbiter?</strong> It's <strong>an operating-system thread with its own event loop</strong> (a futures executor). Actors don't get a thread each: they live <strong>inside an Arbiter</strong>, which hosts one or more actors and manages their asynchronous tasks: futures, timers and message passing between actors.</p>
<ul>
<li>When the system starts (<code>System::new()</code> or <code>#[actix::main]</code>) the <strong>System Arbiter</strong>, the main one, is created. A plain <code>.start()</code> puts the actor in the Arbiter it is called from (in <code>main</code>, the System Arbiter).</li>
<li><code>Arbiter::new()</code> creates <strong>another thread</strong> with its own event loop. <code>Actor::start_in_arbiter(&amp;arbiter.handle(), …)</code> starts an actor on that thread.</li>
<li><code>SyncArbiter::start(n, || MyActor)</code> builds a <strong>pool of n threads</strong> for <strong>synchronous</strong> actors (with <code>SyncContext</code>), meant for blocking or CPU-bound work.</li>
</ul>
<p><strong>What is it for?</strong> To decide <strong>which thread each actor runs on</strong>. All the actors in one Arbiter share a single thread: there is concurrency, but no parallelism. To use several cores, actors are spread over several Arbiters. And actors doing heavy work are sent to a SyncArbiter, so they don't stall everyone else's event loop.</p>
<p><strong>To create an actor:</strong></p>
<ol>
<li>Create a struct to represent the actor.</li>
<li>Implement the <code>Actor</code> trait for that struct.</li>
<li>Define a message type (implementing the <code>Message</code> trait).</li>
<li>Implement a handler for that message with the <code>Handler&lt;M&gt;</code> trait.</li>
<li>Spawn the actor with <code>.start()</code>, which runs it inside an Arbiter.</li>
</ol>
<p><strong>Actor lifecycle:</strong></p>
<div class="tablewrap"><table>
<tr><th>State</th><th>Description</th></tr>
<tr><td>Started</td><td>The actor was just initialized. You can override <code>started(&amp;mut self, ctx)</code> to run something as soon as it starts. From here on the context is available.</td></tr>
<tr><td>Running</td><td>The normal state: it's alive, receiving and processing messages. It can stay in this state indefinitely.</td></tr>
<tr><td>Stopping</td><td><code>ctx.stop()</code> was called, or no other actor references it, or its context became empty.</td></tr>
<tr><td>Stopped</td><td>It didn't change its situation from the previous state. End of the lifecycle: it processes no more messages.</td></tr>
</table></div>
<p><strong>Ways to send a message</strong> (all of them called on the actor's address):</p>
<div class="tablewrap"><table>
<tr><th>Method</th><th>Description</th></tr>
<tr><td><code>addr.do_send(msg)</code></td><td><strong>"Fire-and-forget"</strong>: doesn't wait for a reply or return a Result. If the actor is down or the mailbox closed, the message is dropped. Send errors are ignored.</td></tr>
<tr><td><code>addr.try_send(msg)</code></td><td><strong>Immediate synchronous</strong> send: fails if the mailbox is full or closed. Returns <code>Result&lt;(), SendError&gt;</code>.</td></tr>
<tr><td><code>addr.send(msg)</code></td><td><strong>Asynchronous and safe</strong> send: returns a Future you can <code>await</code> to get the actor's reply.</td></tr>
</table></div>
<span class="warn">Actor handlers run as asynchronous operations → make sure they aren't processing-heavy: if something blocks, it <strong>breaks the executor</strong> and with it every actor hosted by that Arbiter.</span>`,
    },
  ],
};
