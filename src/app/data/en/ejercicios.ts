import { Section } from '../content';
import { ejerciciosDiagrams } from '../ejercicios-diagrams';

/** los diagramas (SVG) de los ejercicios tipo final */
const EJD = ejerciciosDiagrams('en');

export const EJERCICIOS: Section = {
  slug: 'ejercicios',
  title: 'Final-exam style exercises',
  short: 'Exercises',
  icon: '✍️',
  color: '#2dd4bf',
  tag: 'Practice',
  tagline: 'Problems like the ones on the final, with hints and a step-by-step explained solution.',
  topics: [
    {
      title: 'One-lane bridge (semaphores)',
      html: `
<p><strong>Problem.</strong> A narrow bridge crosses a river and only lets cars through <strong>in one direction at a time</strong>. Cars arrive from the north and from the south. Using semaphores, write the code each car runs to cross, so that:</p>
<ol>
<li>Cars never cross in opposite directions at the same time.</li>
<li>Several cars going the same way can be on the bridge at once, but <strong>at most 3</strong>.</li>
<li>If the bridge is empty, an arriving car goes through without waiting.</li>
</ol>
<p>You have a function <code>cross()</code> that makes the car cross. Try it on paper before opening the hints.</p>
<details>
<summary>Hint 1: which classic problem does it look like?</summary>
<p><strong>Readers and writers</strong>, but with two groups that exclude each other: cars going the same way share the bridge the way readers share the data. The <strong>first</strong> car of a group to arrive takes the bridge for its whole group, and the <strong>last</strong> one to leave gives it back. The pattern is sometimes called a <em>lightswitch</em>: the first one in turns the light on and the last one out turns it off.</p>
</details>
<details>
<summary>Hint 2: which semaphores do you need?</summary>
<ul>
<li>One counter per direction (<code>northCount</code>, <code>southCount</code>) and a mutex for each (<code>mutexN</code>, <code>mutexS</code>), because several cars modify them.</li>
<li>A binary semaphore <code>bridge</code>: the direction that is crossing holds it.</li>
<li>A general semaphore <code>slots</code> initialized to 3, for the limit on cars on the bridge.</li>
</ul>
</details>
<details>
<summary>Solution</summary>
<span class="rust">bridge     = Semaphore(1)   // owned by one direction at a time
slots      = Semaphore(3)   // at most 3 cars on the bridge
mutexN     = Semaphore(1)   // protects northCount
mutexS     = Semaphore(1)   // protects southCount
northCount = 0
southCount = 0</span>
<p>A car from the north (the south one is the same, with <code>mutexS</code> and <code>southCount</code>):</p>
<span class="rust">// enter: the first car of the group takes the bridge
wait(mutexN)
northCount := northCount + 1
if northCount = 1
    wait(bridge)
signal(mutexN)

// cross: at most 3 at a time
wait(slots)
cross()
signal(slots)

// leave: the last car of the group gives the bridge back
wait(mutexN)
northCount := northCount - 1
if northCount = 0
    signal(bridge)
signal(mutexN)</span>
<p><strong>Why it works:</strong></p>
<ul>
<li><strong>Exclusion between directions</strong>: a direction gets onto the bridge only when its first car gets <code>bridge</code>, and lets go of it when its counter is back to 0. Meanwhile, the first car of the other direction stays blocked in <code>wait(bridge)</code>.</li>
<li><strong>The other cars going the same way</strong>: if the first one is waiting for <code>bridge</code>, it still holds <code>mutexN</code>, so the ones arriving behind it stop at <code>wait(mutexN)</code> and all go through when the bridge is freed. If the direction already has the bridge, the counter is above 0 and they go straight through.</li>
<li><strong>Capacity</strong>: <code>slots</code> lets at most 3 cars be between <code>wait(slots)</code> and <code>signal(slots)</code>, that is, on the bridge.</li>
<li><strong>Empty bridge</strong>: <code>bridge</code> is 1 and <code>slots</code> is 3, so the first car doesn't block anywhere.</li>
</ul>
<span class="warn">Order matters, and it has to be <strong>the same in both directions</strong>: first the direction (<code>bridge</code>), then the place (<code>slots</code>). If only the south did it the other way round, three cars from the south could hold all 3 places while waiting for <code>bridge</code>. A car from the north that already has the bridge needs a place to cross and never gets one, so the north never lets go of the bridge: deadlock. If both swapped it there would be no deadlock, but the cars waiting for their turn would hold places and fewer would cross at once.</span>
</details>
<details>
<summary>Think about it: is this solution fair?</summary>
<p>No. If cars keep arriving from the north without a break, <code>northCount</code> never gets back to 0 and the ones from the south wait forever: that is <strong>starvation</strong>, just like the writers in readers and writers.</p>
<p>One way to fix it is a <strong>turnstile</strong>: one more semaphore, <code>turnstile = Semaphore(1)</code>, that every car goes through when it arrives. A north car's entry becomes:</p>
<span class="rust">wait(turnstile)
wait(mutexN)
northCount := northCount + 1
if northCount = 1
    wait(bridge)
signal(mutexN)
signal(turnstile)</span>
<p>When the first car from the south is left waiting for <code>bridge</code>, it still holds the turnstile: new cars from the north can no longer join their group, the north group empties and the bridge goes to the south. This assumes semaphores wake waiters in arrival order (FIFO). With the general definition, which wakes any one of them, starvation is still possible in theory.</p>
</details>`,
    },
    {
      title: 'GPU pool (monitors)',
      html: `
<p><strong>Problem.</strong> A server has <strong>10 identical GPUs</strong>. Each job asks for <strong>k GPUs together</strong> (with 1 ≤ k ≤ 10), uses them and then gives them all back. Write a monitor <code>GpuPool</code> with two operations, <code>acquire(k)</code> and <code>release(k)</code>, so that:</p>
<ol>
<li>It never hands out more GPUs than are free.</li>
<li>A job that doesn't have enough free GPUs waits blocked, without using CPU.</li>
<li>When GPUs are released, every job that now fits can go on.</li>
</ol>
<p>Use the summary's monitor notation (<code>waitC</code>, <code>signalC</code>). Try it on paper before opening the hints.</p>
<details>
<summary>Hint 1: why isn't a counting semaphore enough?</summary>
<p>The obvious idea is <code>gpus = Semaphore(10)</code> and having each job call <code>wait(gpus)</code> k times. Think about what happens if two jobs that need 8 arrive at the same time: each can grab 5 and then wait for the 3 it's missing, which the other one holds. That is <strong>hold and wait</strong>: deadlock. The k GPUs have to be taken <strong>all at once</strong>, and that is a condition on the state ("at least k are free"), which is exactly what a monitor handles.</p>
</details>
<details>
<summary>Hint 2: who should release wake up?</summary>
<p>The waiting jobs ask for <strong>different</strong> amounts. If <code>release</code> wakes only one and that one needs more than is free, it goes back to sleep, and a smaller job that would have fit stays asleep while GPUs sit free. You need to wake them all and let each one check its own condition. For that, use <code>signalAllC(c)</code>: it wakes everyone waiting on <code>c</code>, like <code>notify_all()</code> in Rust.</p>
</details>
<details>
<summary>Solution</summary>
<span class="rust">monitor GpuPool
  free: integer := 10
  enough: condition

  operation acquire(k)
    while free &lt; k
      waitC(enough)
    free := free - k

  operation release(k)
    free := free + k
    signalAllC(enough)</span>
<p><strong>Why it works:</strong></p>
<ul>
<li><strong>No hand-written mutex</strong>: the monitor's operations run one at a time, so <code>free</code> is never read and written by two jobs at once.</li>
<li><strong>All at once</strong>: a job subtracts its k GPUs in a single step, and only when k are free. Nobody holds part of them while waiting for the rest, so the deadlock from hint 1 can't happen.</li>
<li><strong><code>while</code>, not <code>if</code></strong>: the signaler stays inside the monitor until it leaves, and another job can get in before the woken one and take the GPUs. When the woken job resumes, it has to check again.</li>
<li><strong><code>signalAllC</code>, not <code>signalC</code></strong>: each job waits for a different amount, so waking the first one in the queue isn't enough (hint 2).</li>
</ul>
<span class="warn">With <code>signalC</code> the solution seems to work in tests and fails in one specific case: 4 GPUs are free, the first job in the queue needs 6 and goes back to sleep, and a job that needs 2 keeps waiting even though it fits. It isn't forever, because some later <code>release</code> will wake it, but in the meantime there are free GPUs going unused and point 3 isn't met.</span>
</details>
<details>
<summary>Think about it: is this solution fair?</summary>
<p>No. A job that needs all 10 GPUs can wait forever if small jobs keep arriving: all 10 are almost never free at the same time. That is <strong>starvation</strong>.</p>
<p>The fix is to serve jobs <strong>in arrival order</strong>, with numbers like in a queue at a shop. Add <code>next := 0</code> and <code>serving := 0</code> to the monitor, and <code>acquire</code> becomes:</p>
<span class="rust">  operation acquire(k)
    my := next
    next := next + 1
    while my != serving or free &lt; k
      waitC(enough)
    free := free - k
    serving := serving + 1
    signalAllC(enough)   // the next in line may fit too</span>
<p>The price: a 1-GPU job waits behind a 10-GPU job even if 9 are free. You gain fairness and lose utilization: it's the same trade-off as in readers and writers.</p>
</details>`,
    },
    {
      title: 'Printer and scanner (Petri nets)',
      html: `
<p><strong>Problem.</strong> Two processes share a <strong>printer</strong> and a <strong>scanner</strong>. Each one repeats this forever:</p>
<ul>
<li><strong>P1</strong> takes the printer, then the scanner, uses both and releases them together.</li>
<li><strong>P2</strong> takes the scanner, then the printer, uses both and releases them together.</li>
</ul>
<ol>
<li>Model the system as a Petri net: places, transitions, the I and O functions, and the initial marking M₀.</li>
<li>Build the reachability graph.</li>
<li>Is there a deadlock? If there is, show the dead marking and a firing sequence that reaches it.</li>
<li>Change the net so there is no deadlock, and check it with the new reachability graph.</li>
</ol>
<details>
<summary>Hint 1: what is a place in this system?</summary>
<p>Each free resource is a place with one token: taking the resource consumes that token and releasing it puts it back. Each process has one place per stage: holding nothing, holding the first resource, holding both. The process's token marks which stage it is in.</p>
</details>
<details>
<summary>Hint 2: where should you look for the deadlock?</summary>
<p>A deadlock is a <strong>dead marking</strong>: a node of the graph with no outgoing edges. Think about what happens if each process manages to take its first resource before the other one takes its second.</p>
</details>
<details>
<summary>Solution</summary>
<p><strong>1. The net.</strong> Places: <code>p1</code>, <code>p2</code>, <code>p3</code> (P1 holding nothing, the printer, both), <code>p4</code>, <code>p5</code>, <code>p6</code> (P2 holding nothing, the scanner, both), <code>printer</code> and <code>scanner</code> (the resource is free).</p>
<div class="tablewrap"><table>
<tr><th>Transition</th><th>I(t)</th><th>O(t)</th><th>What it does</th></tr>
<tr><td>t1</td><td>{p1, printer}</td><td>{p2}</td><td>P1 takes the printer</td></tr>
<tr><td>t2</td><td>{p2, scanner}</td><td>{p3}</td><td>P1 takes the scanner</td></tr>
<tr><td>t3</td><td>{p3}</td><td>{p1, printer, scanner}</td><td>P1 releases both</td></tr>
<tr><td>t4</td><td>{p4, scanner}</td><td>{p5}</td><td>P2 takes the scanner</td></tr>
<tr><td>t5</td><td>{p5, printer}</td><td>{p6}</td><td>P2 takes the printer</td></tr>
<tr><td>t6</td><td>{p6}</td><td>{p4, printer, scanner}</td><td>P2 releases both</td></tr>
</table></div>
${EJD.impresoraRed}
<p>With the order <code>(p1, p2, p3, p4, p5, p6, printer, scanner)</code>, the initial marking is <span class="formula">M₀ = (1,0,0,1,0,0,1,1)</span>.</p>
<p><strong>2. The reachability graph</strong> has 6 markings:</p>
${EJD.impresoraGrafo}
<p><strong>3. Yes, there is a deadlock</strong>: <code>M4</code> is a dead marking. It's reached with <code>t1, t4</code> (or <code>t4, t1</code>): P1 holds the printer and waits for the scanner, P2 holds the scanner and waits for the printer. All 4 Coffman conditions hold, with the circular wait in plain sight.</p>
<p><strong>4. Fix: the same order for both.</strong> P2 also takes the printer first: <code>t4</code> gets <code>I = {p4, printer}</code> and <code>t5</code> gets <code>I = {p5, scanner}</code>. The new graph has 5 markings and none of them is dead:</p>
${EJD.impresoraGrafoArreglado}
<p>Whoever takes the printer first ends up with both resources: the other one can't start without it. The circular wait is broken.</p>
<span class="tip">Another valid fix: have each process take both resources in <strong>a single transition</strong> (for example, <code>I = {p1, printer, scanner}</code>). That breaks hold and wait: nobody keeps one resource while waiting for the other.</span>
</details>
<details>
<summary>Think about it: is the fixed net live? Is it bounded?</summary>
<p><strong>Live</strong>: yes. From any reachable marking you can get back to M₀ (every path ends in <code>t3</code> or <code>t6</code>), and from M₀ every transition can fire again. Careful: that is what makes it live, not just the absence of dead markings.</p>
<p><strong>Bounded</strong>: it is 1-bounded, because no place ever holds more than one token in any marking of the graph. Invariants show it too: <code>p1 + p2 + p3 = 1</code> (P1 is in exactly one stage), and the same for P2.</p>
</details>`,
    },
    {
      title: 'Transfers that hang (Rust)',
      html: `
<p><strong>Problem.</strong> This program compiles, but when you run it, it almost always hangs forever. The times it does finish, it prints <code>100 100</code>. Explain why and fix it <strong>without</strong> replacing the two locks with a single global one.</p>
<span class="rust">use std::sync::{Arc, Mutex};
use std::thread;

struct Account {
    id: u32,
    balance: Mutex&lt;i64&gt;,
}

fn transfer(from: &amp;Account, to: &amp;Account, amount: i64) {
    let mut a = from.balance.lock().unwrap();
    let mut b = to.balance.lock().unwrap();
    *a -= amount;
    *b += amount;
}

fn main() {
    let x = Arc::new(Account { id: 1, balance: Mutex::new(100) });
    let y = Arc::new(Account { id: 2, balance: Mutex::new(100) });

    let (x1, y1) = (Arc::clone(&amp;x), Arc::clone(&amp;y));
    let t1 = thread::spawn(move || {
        for _ in 0..10_000 {
            transfer(&amp;x1, &amp;y1, 1);
        }
    });
    let (x2, y2) = (Arc::clone(&amp;x), Arc::clone(&amp;y));
    let t2 = thread::spawn(move || {
        for _ in 0..10_000 {
            transfer(&amp;y2, &amp;x2, 1);
        }
    });

    t1.join().unwrap();
    t2.join().unwrap();
    println!("{} {}", x.balance.lock().unwrap(), y.balance.lock().unwrap());
}</span>
<details>
<summary>Hint 1: what does each thread hold right before it hangs?</summary>
<p>Look at the order in which each thread takes the locks. <code>t1</code> calls <code>transfer(x, y)</code> and <code>t2</code> calls <code>transfer(y, x)</code>: look for an interleaving where each one holds one lock and waits for the other.</p>
</details>
<details>
<summary>Hint 2: which Coffman condition can you break?</summary>
<p>Mutual exclusion, hold and wait, no preemption and circular wait. With two locks, the easiest one to break is the <strong>circular wait</strong>: if every thread takes the locks in the same order, nobody can wait in a circle. What global order do you already have on each account?</p>
</details>
<details>
<summary>Solution</summary>
<p><strong>Why it hangs:</strong> <code>t1</code> takes the lock on <code>x</code> and, before it takes the one on <code>y</code>, <code>t2</code> takes the one on <code>y</code>. Now <code>t1</code> waits for <code>y</code> and <code>t2</code> waits for <code>x</code>, forever. All 4 Coffman conditions hold: the <code>Mutex</code> is exclusive, each thread holds one lock while waiting for the other, nobody takes a lock away from another thread, and the wait is circular. Whether it happens depends on the interleaving: with few transfers, one thread can finish before the other one starts and the program ends fine. With 10,000 per thread, they almost always cross.</p>
<p><strong>Fix:</strong> always lock the account with the lower <code>id</code> first. That way both threads ask for the locks in the same order and there is no circular wait:</p>
<span class="rust">fn transfer(from: &amp;Account, to: &amp;Account, amount: i64) {
    // always lock the account with the lower id first
    let (first, second) = if from.id &lt; to.id { (from, to) } else { (to, from) };
    let mut f = first.balance.lock().unwrap();
    let mut s = second.balance.lock().unwrap();
    if first.id == from.id {
        *f -= amount;
        *s += amount;
    } else {
        *s -= amount;
        *f += amount;
    }
} // both guards are dropped here: the locks are released</span>
<span class="tip">Rust protects you from <strong>data races</strong> (it doesn't compile if two threads can touch the same data without synchronization), but <strong>not from deadlocks</strong>: this program is safe Rust and it hangs anyway.</span>
</details>
<details>
<summary>Think about it: what if you release the first lock before taking the second?</summary>
<p>Then there's no deadlock, because nobody holds a lock while waiting for another. But the transfer stops being <strong>atomic</strong>: between the two steps, another thread that adds up both balances sees 199 instead of 200, with one unit "in the air". Making the change while holding both locks is what keeps the invariant that the sum is 200.</p>
<p>Another case: what happens with <code>transfer(&amp;x, &amp;x, 1)</code>? The same thread asks twice for the same <code>Mutex</code>, and according to the <code>std</code> docs that may hang or panic. It's worth starting with <code>if from.id == to.id { return; }</code>.</p>
</details>`,
    },
  ],
};
