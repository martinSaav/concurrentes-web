import { Section } from '../content';

export const DISTRIBUIDOS: Section = {
  slug: 'distribuidos',
  title: 'Distributed systems',
  short: 'Distributed',
  icon: '🌐',
  color: '#4dd0e1',
  tag: 'Weeks 8–11',
  tagline: 'When threads are processes on different machines and messages get lost.',
  topics: [
    {
      title: 'What changes when you distribute',
      html: `
<p>Distributed concurrency = the "threads" are processes on different machines that can only communicate over the <strong>network (sockets)</strong>. The shared-memory tools disappear (there is no global Mutex) and new problems show up: <strong>messages that get lost or delayed</strong>, <strong>nodes that crash</strong>, and <strong>nobody has the clock or the global picture</strong> of the system.</p>
<p>The three big problems the course covers: <strong>distributed mutual exclusion</strong> (centralized, token ring, Ricart-Agrawala), <strong>leader election</strong> (ring, bully) and <strong>transactions/atomic commit</strong> (two-phase commit).</p>
<p>The <strong>concrete challenges</strong> of moving from channels (centralized communication) to sockets (distributed):</p>
<ul>
<li>Separate memory spaces.</li>
<li><strong>Serialization</strong> and the need to define a protocol.</li>
<li>Connections and disconnections.</li>
<li><strong>Loss and/or reordering</strong> of packets.</li>
<li>Unsynchronized clocks.</li>
<li><em>Unresponsive</em> entities: knowing that someone connected, how long a message takes to travel, and no guarantee that data reaches its destination.</li>
</ul>
<span class="tip">The conceptual leap: with shared memory, synchronization comes from the hardware (atomic instructions). In a distributed system EVERYTHING is built from messages that can be lost and delayed, and a slow node is indistinguishable from a dead one (that's why timeouts are the universal, if imperfect, failure-detection tool).</span>`,
    },
    {
      title: 'Sockets: the client-server model',
      widget: 'sockets-detail',
      html: `
<p><strong>Sockets</strong> allow communication between two different processes, either on the same machine or on two different ones. In the client-server model:</p>
<ul>
<li><strong>Client</strong>: it's <strong>active</strong>, because it starts the interaction with the server.</li>
<li><strong>Server</strong>: it's <strong>passive</strong>, because it waits to receive the clients' requests. It's <em>pre-existing</em>: it must be running before anyone wants to connect.</li>
</ul>
<p><strong>Architectures</strong>: <strong>two-tier</strong> (the client talks directly to the server) or <strong>three-tier</strong> with <em>middleware</em> (a software layer between client and server that provides security and load balancing). <strong>Server types</strong>: <em>iterative</em> (handles requests one at a time) or <em>concurrent</em> (handles several at once).</p>
<p><strong>Service types:</strong></p>
<ul>
<li><strong>Connectionless</strong>: data is sent to the receiver, with no flow or error control.</li>
<li><strong>Connectionless with ACK</strong>: for each piece of data received, the receiver sends an acknowledgement.</li>
<li><strong>Connection-oriented (three phases)</strong>: connection setup, data exchange and teardown. There is flow and error control; resources are reserved to set up and carry out the communication.</li>
</ul>
<p><strong>Sockets in UNIX</strong>: <code>STREAM</code> → TCP (guaranteed delivery of the byte stream); <code>DATAGRAM</code> → UDP (no delivery guarantee, connectionless); <code>RAW</code> → lets you send IP packets; <code>SEQUENCED PACKET</code> → like stream but preserving record boundaries (SPP).</p>
<p><strong>Server sequence</strong>: <code>socket()</code> reserves resources → <code>bind()</code> assigns it a local address (essential: the client needs to know where to connect) → <code>listen()</code> turns it into a <strong>passive socket</strong> (it starts listening and queues incoming connections) → <code>accept()</code> takes an already established connection off the queue and returns a file descriptor to talk to that client. <strong><code>accept()</code> is blocking</strong>: if there is no connection, the program waits.</p>
<p><strong>Client sequence</strong>: <code>socket()</code> → <code>connect()</code>, which starts the TCP connection to the server (the handshake), also <strong>blocking</strong>. Then both use <code>read()</code>/<code>write()</code> (or <code>send()</code>/<code>recv()</code> on stream, <code>sendto()</code>/<code>recvfrom()</code> on datagram) and close with <code>close()</code>.</p>
<span class="rust">// Rust: creating the socket and binding it is a single step
let listener = TcpListener::bind(addr)?;
for stream in listener.incoming() {
    let stream = stream.unwrap();   // each stream = one open connection
}
// client
let socket = TcpStream::connect("localhost:8080")?;</span>
<span class="warn"><strong>Closing a TCP connection is unilateral</strong>: either end can send a close message, and each side decides to close the connection on its end. That's why it goes close → close ACK is received ← close is sent ← and a final ACK is sent →. In Rust, the connection is closed when the <code>TcpStream</code> is dropped (<code>shutdown()</code> lets you close only writing, only reading, or both).</span>
<p><strong>What is a socket?</strong> An abstraction provided by the operating system to send and receive data between processes, on the same machine or over the network. A connection is identified by <em>(source IP, source port, destination IP, destination port, protocol)</em>.</p>
<p><strong>What concurrency model do they use?</strong> The socket itself doesn't impose any: it's the server that decides how to handle many connections at once. The options are exactly the course's models:</p>
<ul>
<li><strong>One thread per connection</strong>: the <code>for stream in listener.incoming()</code> above with a <code>thread::spawn</code> per client. It's simple, but doesn't scale to thousands of clients (each thread has its own stack).</li>
<li><strong>Thread pool</strong>: a fixed number of threads that share the connections. It bounds memory, but a slow client takes up a whole thread.</li>
<li><strong>Asynchronous</strong> (event loop): one task per connection over a few threads, suspended on every read or write. It's what scales best with lots of I/O.</li>
<li><strong>Actors</strong>: each connection or session is an actor that receives messages. That's how a chat server is typically built with Actix.</li>
</ul>
<p><strong>The OSI model.</strong> It splits the problem of "making two applications communicate" into <strong>7 layers</strong>. Each one uses the services of the layer below and offers services to the layer above, so you can change how one layer works without touching the others:</p>
<div class="tablewrap"><table>
<tr><th>Layer</th><th>Goal</th><th>Capabilities / examples</th></tr>
<tr><td>7 · Application</td><td>Provide network services to user applications</td><td>HTTP, FTP, SMTP, DNS</td></tr>
<tr><td>6 · Presentation</td><td>Make both ends interpret the data the same way</td><td>Format conversion, compression, encryption</td></tr>
<tr><td>5 · Session</td><td>Manage the dialogue between applications</td><td>Open, maintain and close sessions; checkpoints and recovery</td></tr>
<tr><td>4 · Transport</td><td>End-to-end communication between <strong>processes</strong></td><td>Ports, segmentation, flow control; TCP (reliable, ordered) or UDP (lightweight). Sockets live here</td></tr>
<tr><td>3 · Network</td><td>Carry packets to their destination, across several networks</td><td>IP addresses, routing, fragmentation</td></tr>
<tr><td>2 · Data link</td><td>Error-free transmission between two physically connected nodes</td><td>Frames, MAC addresses, error detection (CRC), medium access</td></tr>
<tr><td>1 · Physical</td><td>Send bits over the physical medium</td><td>Voltages, connectors, frequencies, signals</td></tr>
</table></div>
<span class="tip">For the course, what matters is the <strong>transport</strong> layer: TCP gives you a reliable, ordered byte stream (which is why messages have to be delimited: serialization and protocol), and UDP gives you loose datagrams that can be lost or arrive out of order (what, for example, Ricart-Agrawala uses).</span>`,
    },
    {
      title: "Lamport's logical clocks",
      widget: 'lamport-detail',
      html: `
<p>In a distributed system <strong>there is no global clock</strong>: each machine has its own and they never match exactly. If we order events by each one's local time, something absurd can happen: <strong>a message received "before" it was sent</strong>.</p>
<p>Lamport's idea: you don't need to know <em>what time it is</em>, it's enough for everyone to agree on the <strong>order</strong> of the events that can be related. For that he defines the <strong>happened-before</strong> relation (<span class="formula">a → b</span>, "a happened before b"):</p>
<ul>
<li>If a and b are events of the <strong>same process</strong> and a happens first → <span class="formula">a → b</span>.</li>
<li>If a is the <strong>sending</strong> of a message and b its <strong>receipt</strong> → <span class="formula">a → b</span>.</li>
<li>It's <strong>transitive</strong>: if a → b and b → c, then a → c.</li>
<li>If neither a → b nor b → a, the events are <strong>concurrent</strong>: you can't say which came first, and it doesn't matter.</li>
</ul>
<p>Each process keeps a counter <strong>C</strong> and applies three rules:</p>
<ol>
<li>Before each local event, it <strong>increments</strong> its counter: <span class="formula">C = C + 1</span>.</li>
<li>When <strong>sending</strong> a message, it attaches its value of C as a <strong>timestamp</strong>.</li>
<li>When <strong>receiving</strong> a message with timestamp ts: <span class="formula">C = max(C, ts) + 1</span>. If its clock was behind, it moves it forward.</li>
</ol>
<p>That guarantees the <strong>clock condition</strong>: if <span class="formula">a → b</span> then <span class="formula">C(a) &lt; C(b)</span>. To get a <strong>total order</strong> (so two events never tie), ties are broken by process number: the pair <span class="formula">(C, id)</span>. This is what Ricart-Agrawala, transaction timestamps and wait-die / wound-wait use.</p>
<span class="warn">The implication only goes one way. <span class="formula">C(a) &lt; C(b)</span> does <strong>NOT</strong> imply a → b: the two events may be concurrent and have received different numbers by chance. Lamport guarantees that causality is respected, not that it can be deduced from the numbers.</span>`,
    },
    {
      title: 'Distributed mutual exclusion',
      widget: 'distmutex-detail',
      html: `
<p>The same critical-section problem, without shared memory. You still have to guarantee the same as on a single machine: <strong>at most one process in the critical section</strong> and <strong>no deadlock</strong> (safety), <strong>no starvation</strong> (liveness) and, if possible, serving requests in order.</p>
<p><strong>Why it's harder than on a single computer:</strong></p>
<ul>
<li><strong>No shared memory</strong>: there is no lock or variable everyone can see, and no atomic instructions (test-and-set) to coordinate them. Every agreement is built from messages.</li>
<li><strong>No global clock</strong>: to decide "who asked first", each machine's time isn't enough. You need logical clocks (Lamport) to order the requests.</li>
<li><strong>Messages are unreliable</strong>: they have variable delays and can be lost, duplicated or arrive out of order. A permission can arrive late or never.</li>
<li><strong>Partial failures</strong>: a process, the coordinator or the token holder can crash while the rest keeps running. If the one that crashes was in the critical section, it has to be detected and the resource recovered.</li>
<li><strong>A slow process is indistinguishable from a crashed one</strong>: the only tool is the timeout, and it's imperfect. Pick it badly and a live process is declared dead.</li>
<li><strong>Partial knowledge</strong>: each process only knows its local state and what reaches it in messages. Nobody has the global picture: how many processes there are, who is inside, who is waiting.</li>
<li><strong>Communication cost</strong>: on one machine, entering the critical section is an atomic instruction. Here it costs several messages (3, 2(n − 1), …) and the network latency.</li>
<li><strong>Dynamic group and partitions</strong>: processes join and leave the group, and if the network splits, each half may believe the other side crashed. That way two processes can end up in the critical section.</li>
</ul>
<p>The three classic approaches:</p>
<ul>
<li><strong>Centralized</strong> (<code>centralizedmutex.rs</code>): a coordinator with a queue. REQUEST → GRANT → RELEASE: only <strong>3 messages per access</strong>, fair order. Cons: bottleneck and <strong>single point of failure</strong>.</li>
<li><strong>Token ring</strong> (<code>tokenring.rs</code>): a single <strong>token</strong> circulates around the ring; only its holder enters the CS. No coordinator and no starvation (the token passes through everyone). Cons: constant messages even if nobody wants to enter, and if the holder dies the token has to be <strong>detected as lost and regenerated</strong> (making sure there aren't two).</li>
<li><strong>Distributed (Ricart-Agrawala)</strong>: needs no leader; each process asks all the others for permission using Lamport timestamps. It's covered with its animation in the next topic.</li>
</ul>
<p><strong>Comparison</strong> (the course's summary):</p>
<div class="tablewrap"><table>
<tr><th>Algorithm</th><th>Messages per entry/exit</th><th>Delay before entering</th><th>Problems</th></tr>
<tr><td>Centralized</td><td>3</td><td>2</td><td>Coordinator crash</td></tr>
<tr><td>Distributed</td><td>2(n − 1)</td><td>2(n − 1)</td><td>Crash of <strong>any</strong> process</td></tr>
<tr><td>Token ring</td><td>1 to ∞</td><td>0 to n − 1</td><td>Lost token, process crash</td></tr>
</table></div>
<p><strong>The centralized algorithm is the simplest and the most efficient.</strong> The distributed one replaces the single point of failure with <em>n</em> points of failure: if any process crashes, its silence is wrongly interpreted as a <strong>denial of permission</strong>, blocking every later attempt to enter the critical section.</p>
<p><strong>When is each one a good fit?</strong></p>
<ul>
<li><strong>Centralized</strong>: small systems with a reliable server or central infrastructure. Example: a server managing the queue of a shared printer in an office.</li>
<li><strong>Distributed</strong>: networks without a central server, like P2P systems or sensors that share an antenna and coordinate with messages and timestamps.</li>
<li><strong>Token ring</strong>: stable networks with fixed nodes, like machines on a production line that take turns modifying a shared parameter.</li>
</ul>
<span class="warn">"Does the token ring guarantee mutual exclusion?" Yes, trivially: there is ONE token. The trick questions are about failures: what happens if the token is lost? And what if a regeneration bug creates two?</span>`,
    },
    {
      title: 'Ricart-Agrawala: mutual exclusion with timestamps',
      widget: 'ricart-detail',
      html: `
<p>The <strong>distributed</strong> mutual exclusion algorithm: there is no coordinator and no token. To enter the critical section, a process builds a message with the <strong>name of the critical section</strong>, its <strong>process number</strong> and its Lamport <strong>timestamp</strong>, and <strong>broadcasts</strong> it to everyone. It enters only once it has received <strong>OK from the remaining n − 1</strong>.</p>
<p>When it receives a request, each process applies one of three rules:</p>
<ol>
<li><strong>It isn't in the critical section and doesn't want to enter</strong> → it replies OK.</li>
<li><strong>It's in the critical section</strong> → it doesn't reply and <strong>queues</strong> the request.</li>
<li><strong>It also wants to enter</strong> → it compares its timestamp with the message's and <strong>the lower one wins</strong>. If the other's is lower, it replies OK; if its own is lower, it doesn't reply and queues it.</li>
</ol>
<p>When it leaves the critical section, it sends OK to <strong>everyone it had queued</strong> and removes them from the queue.</p>
<p><strong>Why does the lower timestamp win?</strong> It's the process that asked first. Statistically it has done more work, and we don't want it blocked waiting: we'd rather it finish sooner. Also, since the oldest timestamp always ends up winning, there is no <strong>starvation</strong>.</p>
<ul>
<li><strong>Advantage</strong>: it guarantees mutual exclusion <strong>without deadlock or starvation</strong>, and without depending on a leader.</li>
<li><strong>Cost</strong>: <span class="formula">2(n − 1)</span> messages per access (n − 1 requests + n − 1 OKs), versus the centralized one's 3.</li>
<li><strong>Disadvantages</strong>: the single point of failure becomes <strong>n points of failure</strong>. If a process crashes, it never replies, and its silence is interpreted as a denial: nobody else gets in. It can be mitigated by always replying, both to grant and to deny, and treating a timeout as "the recipient is down". It also requires every process to know the group's membership list (who joins, who leaves and who crashed), and everyone takes part in every decision, so it becomes a bottleneck.</li>
</ul>
<span class="tip">It's best implemented over <strong>UDP</strong>: with TCP you'd have to keep connections open between every pair of processes. And although it's "fully distributed", it ends up worse than the centralized one in messages and fault tolerance. It's an algorithm for understanding the idea, not for production.</span>`,
    },
    {
      title: 'Leader election: ring and bully',
      widget: 'leader-detail',
      html: `
<p>Many distributed algorithms need a <strong>coordinator</strong> (the centralized one above, 2PC…). When it dies, another one has to be chosen: typically <strong>the live node with the highest id</strong>. The election starts when a node <strong>detects by timeout</strong> that the leader isn't responding.</p>
<ul>
<li><strong>Ring</strong> (<code>ring.rs</code>): the ELECTION message goes around collecting live ids; when it returns to the initiator the maximum is known, and a second lap (COORDINATOR) announces it. Predictable cost: <strong>O(n)</strong>, about 2n hops.</li>
<li><strong>Bully</strong> (<code>bully.rs</code>): you send ELECTION to every id <strong>higher</strong> than yours. If any of them replies OK, you step down and it carries on. The one that gets no OK proclaims itself with COORDINATOR. Worst case <strong>O(n²)</strong> (the lowest one starts), best case O(n). And if a node with a high id comes back to life, it <strong>"bullies" the current leader</strong> and takes the job. Hence the name.</li>
</ul>
<p><strong>When is each one a good fit?</strong> <strong>Bully</strong> when there is a hierarchy between nodes and you want the most capable one to win quickly (data centers, clusters), even if it generates more traffic. <strong>Ring</strong> when the network is small and stable, with a fixed topology and low consumption (sensors): it uses few messages, although it's slower and depends on the ring being healthy. In both, if several processes start an election at the same time, nothing bad happens: they end up converging on the same leader.</p>
<span class="tip">Classic question: can there be TWO leaders? With a network partition (or badly tuned timeouts), yes: each half elects its own. The course's algorithms assume clean failures (crash-stop) and a reliable network; the general case is the consensus problem.</span>`,
    },
    {
      title: 'Transactions: ACID properties',
      html: `
<p>A <strong>transaction</strong> is a set of operations executed as a unit. Its <strong>primitives</strong>:</p>
<ul>
<li><strong>BEGIN TRANSACTION</strong>: marks the start.</li>
<li><strong>END TRANSACTION</strong>: ends it and tries to commit ("tries" because conditions may have changed and it may not be possible to apply it).</li>
<li><strong>ABORT TRANSACTION</strong>: ends it forcibly and <strong>restores the previous values</strong>.</li>
<li><strong>READ / WRITE</strong>: read and write data from a file or other object.</li>
</ul>
<p><strong>Preconditions</strong> for them to run successfully: the resources exist (the data it wants to read/modify), the resources are locked (locks acquired), state conditions (the state guarantees coherence and consistency before running) and business-rule validation.</p>
<p><strong>The ACID properties:</strong></p>
<ul>
<li><strong>Atomic</strong> (Atomicity): the transaction <strong>can't be split</strong>. We confirm that a <em>whole</em> transaction finished, not bit by bit.</li>
<li><strong>Consistent</strong> (Consistency): it upholds all of the system's <strong>invariants</strong> (it respects the constraints). Banking example: a transfer between accounts <strong>takes the system from one valid state to another</strong>: the total sum of money doesn't change.</li>
<li><strong>Isolated or serialized</strong> (Isolation): concurrent transactions <strong>don't interfere with each other</strong>. In a concurrent system, the result is as if the operations had run one after another, serialized.</li>
<li><strong>Durable</strong> (Durability): once the changes are committed, they are <strong>permanent</strong>. It rests on the premise that the system stores the information on disk.</li>
</ul>
<span class="warn">An exception to durability: <strong>nested transactions</strong> aren't durable. The parent transaction may fail to commit, and that undoes all of that transaction's changes and all of the child transaction's. The child's changes weren't durable, because it was contained inside a bigger one.</span>
<p><strong>System requirements</strong>: independent processes that can fail at random, communication errors handled transparently by the communication layer, and servers built on <strong>stable storage</strong> (data stays once written; the probability of losing it is extremely small).</p>`,
    },
    {
      title: 'How transactions are implemented',
      html: `
<p><strong>1 · Private Workspace.</strong> When a transaction starts, the process gets a <strong>copy of every file</strong> it has access to. It works on the local copy, and on commit it checks for conflicts (whether another process made changes); if there are none, the changes are persisted.</p>
<ul>
<li><strong>Advantage</strong>: isolation, and less overhead than the WAL because it doesn't need the same level of detailed logging.</li>
<li><strong>Disadvantage</strong>: extremely expensive except with optimizations. <em>Example: Google Docs.</em></li>
</ul>
<p><strong>2 · Writeahead Log (WAL).</strong> A log file is written <strong>beforehand</strong>. Files are modified <em>in place</em>, but a list of the applied changes is kept: first the list is written, then the file is modified. On commit a commit record is written to the log; if the transaction aborts, <strong>the log is read backwards to undo the changes (rollback)</strong>.</p>
<ul>
<li><strong>Advantages</strong>: it's <strong>robust</strong> against power problems (if something was being modified and a failure happens, it's put back into a valid state by returning it to the start of the interrupted transaction); it guarantees <strong>durability</strong>; it makes <strong>recovery</strong> from failures easier.</li>
<li><strong>Disadvantage</strong>: everything has to be written twice (to the log before applying the changes). <em>Example: PostgreSQL.</em></li>
</ul>
<p><strong>3 · Two-phase commit</strong>: the one in the next section.</p>`,
    },
    {
      title: 'Concurrency control I: two-phase locking',
      widget: 'twopl-detail',
      html: `
<p>Concurrency control is about synchronizing and <strong>ordering</strong> the execution of transactions, and about avoiding deadlocks. The first approach is <strong>locking</strong>:</p>
<p><strong>Two-Phase Locking (2PL)</strong>: the transaction has two phases and never goes back:</p>
<ol>
<li><strong>Growing phase</strong>: all the locks it will use are taken.</li>
<li><strong>Shrinking phase</strong>: the locks are released, and <strong>no new ones can be taken</strong>.</li>
</ol>
<ul>
<li><strong>Advantage</strong>: it guarantees that transactions are <em>serializable</em>. The point where it finishes acquiring everything is called the <strong>locked point</strong>.</li>
<li><strong>Disadvantage</strong>: <strong>deadlocks</strong> can happen: if two different transactions are requesting crossed sets of locks, there's a good chance they get stuck.</li>
<li><strong>Strict 2PL</strong>: a variant where shrinking happens <strong>after the commit</strong>. It prevents another transaction from reading data that will later be undone (dirty reads and cascading aborts), at the cost of holding the locks longer.</li>
</ul>`,
    },
    {
      title: 'Concurrency control II: optimistic and timestamps',
      widget: 'optimistic-detail',
      html: `
<p><strong>Optimistic concurrency</strong> (the GitHub model). Changes are made <strong>without locking</strong>, because it assumes there won't be conflicts. The process modifies the files without any control; on commit <strong>it checks</strong> whether other transactions modified the same files and, if so, <strong>the transaction is aborted</strong>.</p>
<ul>
<li><strong>Difference from private workspace</strong>: both work on a private copy, but private workspace on its own doesn't say what to do if someone else modified the same thing. Optimistic control adds the <strong>validation</strong> on commit, and aborts if there is a conflict.</li>
<li><strong>Advantage</strong>: deadlock-free, so it favours parallelism.</li>
<li><strong>Disadvantage</strong>: redoing everything can be expensive under high load.</li>
</ul>
<p><strong>Timestamps</strong>. There are unique global timestamps to guarantee order (see <strong>Lamport's clocks</strong> algorithm). Each file has two timestamps (read and write) indicating which transaction did the last operation of each kind. Each transaction gets a timestamp when it starts and it's compared with the file's:</p>
<ul>
<li>If it's <strong>greater</strong>, the transaction is in order and the operation proceeds.</li>
<li>If it's <strong>smaller</strong>, the transaction <strong>is aborted</strong> (it's older than the file's last modification).</li>
</ul>
<p>The effect is that transactions are serialized <strong>in the order of their timestamps</strong>: one that arrives late to a piece of data a newer one already touched doesn't wait, it aborts and starts over with a new timestamp.</p>
<ul>
<li><strong>Advantages</strong>: <strong>deadlock-free</strong>, because nobody waits for anybody: the operation proceeds or the transaction aborts. There are no locks to take or release. It guarantees serializability without a lock coordinator.</li>
<li><strong>Disadvantages</strong>: with <strong>high contention</strong> it aborts often. If many transactions touch the same data, the ones arriving "late" abort and retry over and over. Two timestamps have to be stored and compared <strong>for every piece of data</strong>. It needs <strong>unique, global</strong> timestamps (Lamport). And if a transaction reads data written by another that later aborts, it has to be aborted too (<strong>cascading aborts</strong>), except in the strict variant.</li>
</ul>
<span class="tip">Optimistic concurrency pays off when there are far more <strong>queries than modifications</strong>, because the same files are almost never edited at once, so the cost of redoing work is almost never paid.</span>`,
    },
    {
      title: 'Which to choose: 2PL, timestamps or optimistic',
      html: `
<p>All three guarantee <strong>serializable</strong> transactions. What changes is <strong>when they detect a conflict</strong> and <strong>what they do</strong> about it:</p>
<div class="tablewrap"><table>
<tr><th></th><th>2PL (pessimistic)</th><th>Timestamps</th><th>Optimistic</th></tr>
<tr><td>When it detects the conflict</td><td><strong>Before</strong>: when requesting the lock</td><td><strong>During</strong>: on every read or write</td><td><strong>At the end</strong>: in the commit validation</td></tr>
<tr><td>What it does on a conflict</td><td><strong>Waits</strong> for the lock to be released</td><td><strong>Aborts</strong> and restarts with another timestamp</td><td><strong>Aborts</strong> and redoes everything</td></tr>
<tr><td>Deadlock</td><td><strong>Can happen</strong>: it has to be detected or prevented</td><td>No (nobody waits)</td><td>No (nobody waits)</td></tr>
<tr><td>Cost without conflicts</td><td>Taking and releasing locks, even if nobody competes</td><td>Keeping and comparing timestamps per piece of data</td><td><strong>Almost zero</strong>: it only validates at the end</td></tr>
<tr><td>Cost with many conflicts</td><td>Waiting: throughput drops, but <strong>no work is lost</strong></td><td>Many aborts and retries</td><td>Lots and lots of aborts: <strong>all the work done is thrown away</strong></td></tr>
<tr><td>Ideal for</td><td>High contention, especially writes to the same data</td><td>Low or medium contention, when you don't want to wait or risk deadlocks</td><td>Far more reads than writes and few conflicts</td></tr>
</table></div>
<p><strong>The key variable is contention</strong>, i.e. how often two transactions want the same data at the same time:</p>
<ul>
<li><strong>Low contention</strong>: <strong>optimistic</strong> wins. It pays no locks and almost never aborts.</li>
<li><strong>High contention with writes</strong> (many clients fighting over the same data at a peak hour): optimistic and timestamps <strong>degrade</strong>. Almost every transaction aborts and retries, and those retries add more load right at the peak: a snowball effect. With <strong>2PL</strong> transactions queue up instead of redoing work, and throughput is more stable.</li>
<li>If you choose 2PL you need <strong>deadlock handling</strong> (wait-die, wound-wait or timeouts) and <strong>short transactions</strong>: take the locks as late as possible and only on what's needed, so they're held for less time. The <strong>strict</strong> variant also prevents another transaction from reading data that is later undone.</li>
<li>They can also be <strong>combined</strong>: read-only queries go without locks (optimistic or with versions), and writes that collide go with locks.</li>
</ul>
<span class="tip">In a design exercise, justify it with the context: <strong>ratio of reads to writes</strong>, <strong>probability of conflict</strong> (do many want the same data at once?) and <strong>how much an abort costs</strong> (how much work is lost and how long does a retry take?). Many conflicts → pessimistic. Few → optimistic.</span>`,
    },
    {
      title: 'Distributed transactions: two-phase commit',
      widget: 'twophase-detail',
      html: `
<p>A transaction touches data on several nodes and must be <strong>atomic</strong>: <strong>all or none</strong> commit. 2PC solves it with a coordinator and two phases (<code>twophase_coordinator.rs</code> / <code>twophase_stakeholder.rs</code>):</p>
<ol>
<li><strong>Voting</strong>: PREPARE to everyone. Each participant gets everything ready, writes it to its <strong>durable log</strong> (write-ahead) and votes YES or NO. Voting YES is a <strong>promise</strong>: "I can commit even if I crash and restart".</li>
<li><strong>Decision</strong>: all YES → COMMIT; any NO or timeout → ABORT. The coordinator <strong>writes the decision to its log before sending it</strong>; the decision is irreversible.</li>
</ol>
<ul>
<li>A participant that votes NO can abort unilaterally (nothing can end in a commit without its YES).</li>
<li>One that voted YES is left <strong>in an uncertain state</strong>: it can no longer decide on its own, and it still holds its locks.</li>
</ul>
<span class="warn">The famous weakness: 2PC is <strong>BLOCKING</strong>. If the coordinator dies after collecting the votes and before communicating the decision, the uncertain participants are stuck (holding locks) until it comes back. That's why 3PC and consensus protocols (Paxos/Raft) exist. Try it in the simulation.</span>`,
    },
    {
      title: 'Solved final-exam exercise: buying plane tickets with 2PL',
      html: `
<p><strong>The problem</strong> (final-exam style): an airline sells tickets online. Buying one means <strong>reserving the seat</strong> in the flights system and <strong>charging the customer</strong> in the payments system, which debits their account and credits the airline. Many customers buy at the same time. You are asked for a solution with a transaction model using <strong>two-phase locking</strong>.</p>
<p><strong>What can go wrong without concurrency control:</strong></p>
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
<li><strong>Global lock order</strong>, the simplest: always seats before accounts, seats sorted by number and accounts by id. That breaks Coffman's circular wait.</li>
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
<tr><td>✅ Normal purchase</td><td>Reservation OK, pays within the deadline, both participants vote YES, COMMIT: the seat is SOLD and the charge is made.</td></tr>
<tr><td>✅ Two users want the last seat</td><td>The first one to take the lock reserves it. The second blocks on the lock, then sees RESERVED and gets UNAVAILABLE. No overbooking.</td></tr>
<tr><td>❌ Payment rejected</td><td>Payments votes NO, the coordinator sends ABORT to everyone, and the seat goes back to FREE. There's no seat reserved without payment and no charge without a seat.</td></tr>
<tr><td>❌ The deadline expires</td><td>The user doesn't pay in time: the reservation expires and the seat goes back to FREE. If they try to pay later, the "not expired" check fails in the PREPARE and they aren't charged.</td></tr>
<tr><td>❌ The lock server or the coordinator crashes</td><td>Locks and reservations have an <strong>expiry</strong>, so they aren't held forever. If the coordinator crashes in the middle of 2PC, the participants that voted YES wait; when it comes back, the coordinator reads its <strong>log</strong> and resends the decision. To avoid depending on a single node, the service is replicated and, if the leader crashes, another one is elected (bully or ring).</td></tr>
<tr><td>❌ A participant crashes after voting YES</td><td>When it comes back it reads its log, sees it was "prepared" and asks the coordinator for the decision: it can't decide on its own.</td></tr>
</table></div>`,
    },
    {
      title: 'Distributed deadlock',
      widget: 'waitgraph-detail',
      html: `
<p>With transactions taking locks on several nodes, deadlock comes back, but now <strong>nobody sees the whole wait-for graph</strong>: each node only knows its own edges. The extra difficulties compared to a single machine:</p>
<ul>
<li>The cycle can be <strong>spread across several nodes</strong>: each one sees a piece that, on its own, has no cycle.</li>
<li>Information travels <strong>with delay and out of order</strong>: what a node knows about the others may be stale. That produces <strong>false deadlocks</strong> (cycles that no longer exist) or lets real cycles slip through.</li>
<li>There is no global clock to order the events of the different nodes.</li>
<li>Nodes and the network can fail: a node that doesn't respond may look blocked.</li>
<li>Detecting costs messages, and the victim to abort has to be chosen <strong>consistently</strong>, so as not to abort two transactions for the same cycle.</li>
</ul>
<p>Strategies:</p>
<ul>
<li><strong>Detection</strong>: build the global graph (a central detector that gathers the local graphs, or <em>edge chasing</em>: <em>probe</em> messages that follow the wait chains; if your probe comes back to you, there's a cycle → you abort a victim transaction).</li>
<li><strong>Prevention with timestamps</strong>: wait-die and wound-wait. They are covered with their animation in the next topic.</li>
<li><strong>Timeouts</strong>: the most used in practice: you waited too long for a lock, abort and retry. Simple, with false positives.</li>
</ul>
<p><strong>Centralized detection</strong>: the coordinator process keeps the resource-usage graph; processes send it messages when they acquire/release a resource and it updates the graph. <strong>A deadlock happens when a cycle appears</strong>. Problem: messages can arrive out of order and produce <strong>false deadlocks</strong> (a possible solution: Lamport global timestamps).</p>
<p><strong>Distributed detection</strong>: when a process has to wait for a resource, it sends a <em>probe message</em> to the process holding it. The message contains: the id of the process that blocks, the id of the sender and of the recipient. On receiving it, the process updates the sender id and the recipient id, and forwards it to the processes holding the resource it needs. <strong>If the message comes back to the original process, there's a cycle in the graph.</strong> Advantage: there's no coordinator → no single point of failure.</p>
<p><strong>Comparison: pros, cons and when each one is a good fit</strong></p>
<div class="tablewrap"><table>
<tr><th></th><th>Centralized</th><th>Distributed (probes)</th></tr>
<tr><td>Pros</td><td><strong>Simple</strong> to implement. The coordinator has the <strong>whole picture</strong> and finds any cycle by traversing the graph. Choosing a single victim is easy.</td><td><strong>No single point of failure</strong> and no bottleneck: the load is spread. It only generates messages when someone blocks.</td></tr>
<tr><td>Cons</td><td><strong>Single point of failure</strong>: if the coordinator crashes, nobody detects anything. It's a <strong>bottleneck</strong>, because everyone reports every lock they take and release. It gives <strong>false deadlocks</strong> if messages arrive out of order.</td><td><strong>More complex</strong>. With long wait chains, probes generate many messages. Several processes can detect the same cycle at once and abort too many. If a lock is released while the probe is travelling, it may report a cycle that no longer exists.</td></tr>
<tr><td>When it fits</td><td>Small or medium systems, with a reliable or replicated node, where deadlocks are rare. Example: a database with a central lock manager.</td><td>Large systems, without a node that can be trusted, that need high availability.</td></tr>
</table></div>
<span class="tip">Whichever detector you use: if deadlocks are <strong>very frequent</strong> it's better to <strong>prevent</strong> them (wait-die or wound-wait) than to detect them. If they are <strong>extremely rare</strong>, a <strong>timeout</strong> is usually enough.</span>
<span class="tip">The connection with Coffman: all these techniques attack <strong>circular wait</strong>, just like the global resource order in the philosophers, but here the cycle has to be discovered (or prevented) with messages, because there's no shared memory to look at it in.</span>`,
    },
    {
      title: 'Deadlock prevention: wait-die and wound-wait',
      widget: 'waitdie-detail',
      html: `
<p>Instead of detecting the cycle and breaking it afterwards, these algorithms <strong>prevent it from forming</strong>. Each transaction is given a <strong>unique, global timestamp when it starts</strong> (with Lamport clocks): lower timestamp = older transaction.</p>
<p>When T1 is about to block waiting for a resource held by T2, the timestamps are compared:</p>
<p><strong>Wait-die</strong></p>
<ul>
<li>If <span class="formula">T1 &lt; T2</span> (the requester is older) → T1 <strong>waits</strong>: <em>wait</em>.</li>
<li>If <span class="formula">T1 &gt; T2</span> (the requester is younger) → T1 <strong>aborts</strong>: <em>die</em>. The young one doesn't wait for the old one.</li>
</ul>
<p><strong>Wound-wait</strong></p>
<ul>
<li>If <span class="formula">T1 &lt; T2</span> (the requester is older) → T2 <strong>aborts</strong> so the old one can take the resource: <em>wound</em>, the old one "wounds" the young one.</li>
<li>If <span class="formula">T1 &gt; T2</span> (the requester is younger) → T1 <strong>waits</strong>: <em>wait</em>.</li>
</ul>
<p><strong>Why is it always the younger one that aborts in both?</strong> The older transaction has statistically performed more operations. It's better to minimize aborts of the old one, because undoing its work is more expensive.</p>
<span class="tip">Why they work: in wait-die only an old one can wait for a young one, and in wound-wait only a young one can wait for an old one. Waits always go in <strong>a single age direction</strong>, so a cycle can't close, which is Coffman's <strong>circular wait</strong>. And since the aborted transaction restarts <strong>with its original timestamp</strong>, over time it becomes the oldest and stops aborting: no starvation.</span>`,
    },
    {
      title: 'Distributed environments: entities and behaviour',
      html: `
<p>The formal model for reasoning about distributed systems. An <strong>entity</strong> is the environment's unit of computation: it can be a process, a processor, etc. Each entity has these <strong>capabilities</strong>:</p>
<ul>
<li><strong>Read and write access to a local memory</strong> (not shared with other entities), which includes a status register <em>status(x)</em> and an input value register <em>value(x)</em>.</li>
<li><strong>Local processing.</strong></li>
<li><strong>Communication</strong>: preparing, transmitting and receiving messages.</li>
<li><strong>Setting and resetting a local clock.</strong></li>
</ul>
<p>The entity is <strong>reactive</strong>: it only responds to <strong>external events</strong>. The possible events are: <em>arrival of a message</em> from another entity, <em>the clock going off</em>, and a <em>spontaneous impulse</em> (from outside the system). Except for the spontaneous impulse, all events are generated within the system's boundaries.</p>
<p><strong>Rules and behaviour:</strong></p>
<ul>
<li><strong>Action</strong>: a finite, indivisible sequence of operations. It's <strong>atomic</strong>: it runs without interruptions.</li>
<li><strong>Rule</strong>: a relation between the event that occurs and the state the entity is in when that event occurs, such that <span class="formula">state × event → action</span>.</li>
<li><strong>Behaviour</strong> B(x): the set of all the rules an entity x obeys. For every possible event and state <strong>there must be exactly one rule</strong>. It's also called x's <em>protocol</em> or <em>distributed algorithm</em>.</li>
</ul>
<p>The environment's collective behaviour is <span class="formula">B(E) = B(x) : ∀x ∈ E</span>. It's <strong>homogeneous</strong> if every entity has the same behaviour: <span class="formula">∀x,y ∈ E, B(x) = B(y)</span>.</p>
<span class="tip">An important property: <strong>every collective behaviour can be made homogeneous</strong>. If there's a leader entity that does different operations from the rest, we can restructure the "leader" condition as an internal state: given quality X, do behaviour Y. The reaction is different, but the collective system has become homogeneous.</span>`,
    },
    {
      title: 'Axioms, restrictions and complexity',
      html: `
<p>An entity communicates with others through <strong>messages</strong> (finite sequences of bits). It may only be able to communicate with a subset of the rest:</p>
<ul>
<li><span class="formula">N_out(x) ⊆ E</span>: entities x can send a message to directly.</li>
<li><span class="formula">N_in(x) ⊆ E</span>: entities x can receive a message from directly.</li>
</ul>
<p><strong>Axioms</strong> (always assumed):</p>
<ul>
<li><strong>Finite communication delays</strong>: in the absence of failures, delays have a finite duration.</li>
<li><strong>Local orientation</strong>: an entity can tell its in-neighbours and out-neighbours apart, that is, it can tell which neighbour sends it a message, and it can send a message to a specific neighbour.</li>
</ul>
<p><strong>Reliability restrictions</strong>: <em>guaranteed delivery</em> (any message sent will be received with its content intact), <em>partial reliability</em> (no failures will occur), <em>total reliability</em> (no failures have occurred or will occur).</p>
<p><strong>Time restrictions</strong>: <em>bounded delays</em> (there is a constant Δ such that, in the absence of failures, the delay of any message is at most Δ), <em>unit delays</em> (the delay of any message on a link equals one unit of time) and <em>synchronized clocks</em> (all local clocks tick simultaneously and the tick interval is constant).</p>
<p><strong>Cost and complexity</strong>: the measures for comparing distributed algorithms:</p>
<ul>
<li><strong>Amount of communication activity</strong>: number of transmissions or message cost (M), and workload per entity. It's important to compare how many messages the algorithm needs <strong>as a function of the number of entities</strong> (for example, number of messages for a leader election).</li>
<li><strong>Time</strong>: total execution time of the protocol, and <strong>ideal execution time</strong> (measured under certain conditions: unit delays and synchronized clocks).</li>
</ul>
<p><strong>Compared with a centralized system:</strong> in a sequential algorithm the cost is measured in computation steps (time complexity) and memory used. In a distributed environment, each entity's local processing is considered cheap: what dominates is <strong>communication</strong>, i.e. how many messages are sent and how long they take to arrive. That's why two algorithms that solve the same thing are compared by their number of messages as a function of n (for example, 3 versus 2(n − 1) in mutual exclusion, or O(n) versus O(n²) in leader election).</p>`,
    },
    {
      title: 'Time, events and knowledge',
      html: `
<p>Entities are <strong>reactive</strong>: they only respond to events they receive. Types of events: <em>spontaneous impulse</em>, <em>receipt of a message</em> and <em>clock alarm going off</em>.</p>
<p>Different <strong>delays</strong> result in different executions of the protocol, with possibly <strong>different results</strong>. Events trigger actions that can generate new events; if they happen, the new events will occur at a future time: <span class="formula">Future(t)</span>. An execution is described by the sequence of events that occurred.</p>
<p><strong>States and configurations</strong>: entities have an internal state they can fully access (read and write). It's denoted by the letter <strong>sigma</strong>: the internal state of x at instant t, <span class="formula">σ(x,t)</span>, is the content of x's registers and the value of the clock c<sub>x</sub> at instant t. The internal state changes as events occur.</p>
<p>If an entity x receives the same event in two different executions, and σ1 = σ2, then <strong>x's new internal state will be the same in both executions</strong>: local determinism within global non-determinism.</p>
<p><strong>Knowledge</strong>: the information/data available in an environment where multiple systems/nodes operate together. <em>Local knowledge</em> is the content of x's local memory and the information derived from it; in the absence of failures, <strong>local knowledge can't be lost</strong>. Types:</p>
<ul>
<li><strong>Metric information</strong>: numeric information about the network. E.g. number of nodes in the graph (n = |V|), number of edges (m = |E|), diameter of the graph.</li>
<li><strong>Topological properties</strong>: knowledge about properties of the topology. E.g. the graph is a ring, the graph is acyclic.</li>
<li><strong>Topological maps</strong>: a map of the entity's neighbourhood up to a distance d. E.g. the graph's adjacency matrix.</li>
</ul>
<span class="tip">Why knowledge matters: many distributed algorithms <strong>are only possible</strong> if the entities have certain prior knowledge. For example, electing a leader on a ring is very different if the entities know how many of them there are (n) than if they don't.</span>`,
    },
  ],
};
