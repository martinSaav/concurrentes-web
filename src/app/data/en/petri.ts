import { Section } from '../content';

export const PETRI: Section = {
  slug: 'petri',
  title: 'Petri nets',
  short: 'Petri',
  icon: '⚪',
  color: '#a78bfa',
  tag: 'Week 6',
  tagline: 'Model and verify concurrency formally: places, transitions, tokens.',
  topics: [
    {
      title: 'The model: places, transitions, tokens',
      widget: 'petri-detail',
      html: `
<p>A <strong>Petri net</strong> is a <strong>bipartite</strong> directed graph. The <strong>ordinary net</strong> is <span class="formula">PN = (T, P, A)</span>: <strong>transitions</strong> <code>T</code> (bars: the <strong>events</strong> that change the state), <strong>places</strong> <code>P</code> (circles: the <strong>states</strong>/conditions) and <strong>arcs</strong> <code>A ⊆ (T×P) ∪ (P×T)</code>, always from place to transition or vice versa, never between two of the same kind.</p>
<ul>
<li>The <strong>marking function</strong> <span class="formula">M : P → ℕ∪0</span> tells how many <strong>tokens</strong> are in each place. The vector M is THE snapshot of the system state; <code>M₀</code> is the initial marking.</li>
<li>The <strong>general net</strong> adds weights: <span class="formula">PN = (T, P, A, W, M₀)</span> with <code>W : A → ℕ</code>. Firing rule: t is <strong>enabled</strong> ⟺ <span class="formula">M(p) ≥ W(p,t) ∀p ∈ I(t)</span>. Firing consumes <code>W(p,t)</code> from each input and produces <code>W(t,p')</code> in each output, atomically.</li>
<li>Non-determinism is explicit: if several are enabled, <em>any</em> of them may fire. That IS concurrency in the model.</li>
</ul>
<p><strong>Input and Output functions.</strong> They are the other way to describe the arcs: instead of listing pairs, each transition is associated with its places. With them the net is written <span class="formula">PN = (P, T, I, O)</span>:</p>
<ul>
<li><strong>Input function</strong> <span class="formula">I : T → P<sup>∞</sup></span>. <code>I(t)</code> are the <strong>input places</strong> of t, those with an arc into t: <span class="formula">I(t) = { p ∈ P : (p,t) ∈ A }</span>. They are its <em>preconditions</em>.</li>
<li><strong>Output function</strong> <span class="formula">O : T → P<sup>∞</sup></span>. <code>O(t)</code> are the <strong>output places</strong> of t, those t sends an arc to: <span class="formula">O(t) = { p ∈ P : (t,p) ∈ A }</span>. They are its <em>postconditions</em>.</li>
<li>In an <strong>ordinary</strong> net, I(t) and O(t) are <strong>sets</strong>: there is at most one arc between a place and a transition. In a <strong>general</strong> net they are <strong>multisets</strong> (bags, hence P<sup>∞</sup>): a place can appear several times. Its multiplicity <span class="formula">#(p, I(t))</span> is the number of arcs from p to t, i.e. the weight <code>W(p,t)</code>.</li>
</ul>
<p>Example: if t1 needs 2 tokens from p1 and 1 from p2, and produces 2 in p3, then <span class="formula">I(t1) = {p1, p1, p2}</span> and <span class="formula">O(t1) = {p3, p3}</span> (that's the "weighted" net in the simulator). With these functions firing is written in a single formula:</p>
<p><span class="formula">t enabled ⟺ M(p) ≥ #(p, I(t)) ∀p</span> &nbsp;and&nbsp; <span class="formula">M'(p) = M(p) − #(p, I(t)) + #(p, O(t))</span></p>
<span class="tip">Typical interpretations (table from the lectures): input places = preconditions / data / input buffers; transitions = events / computations / processor; output places = postconditions / output data.</span>`,
    },
    {
      title: 'Reachability graph: verifying without running',
      widget: 'reach-detail',
      html: `
<p>The <strong>reachability graph</strong> has one node per <strong>marking reachable</strong> from M₀ and one edge per possible firing. It is the "map of every possible future" of the system, and <strong>properties are verified</strong> on it without running anything:</p>
<ul>
<li><strong>Boundedness</strong>: the net is <em>k-bounded</em> if no place exceeds k tokens in any reachable marking (finite graph). Example 2 from the lectures is NOT bounded: one place grows without limit → infinite graph. When modelling a buffer, that's a buffer that blows up.</li>
<li><strong>Deadlock</strong>: a <strong>dead marking</strong> = a node with no outgoing edges (no transition enabled). If there is none, the net is <strong>deadlock-free</strong>. Careful: that doesn't make it <strong>live</strong>. Liveness requires that <em>every</em> transition can fire again from <em>every</em> reachable marking, and a net can never get stuck and still have a transition that is never enabled again.</li>
<li><strong>Reversibility</strong>: can M₀ be reached again from every marking?</li>
<li><strong>Mutual exclusion</strong>: is there any reachable marking with tokens in P3 and P4 at the same time? If there isn't, exclusion is <strong>proven</strong> for every possible interleaving.</li>
</ul>
<span class="warn">"I tried it a thousand times and it never hung" vs "the reachability graph has no dead markings": the first is anecdotal evidence, the second is a PROOF. That contrast is exactly the value of modelling with Petri nets.</span>`,
    },
    {
      title: 'The lab models (PIPE)',
      html: `
<p>In the lab, nets are modelled with <strong>PIPE</strong> and the usual ones are analysed (the <code>.xml</code> files in the repo):</p>
<ul>
<li><strong>Mutex</strong>: the lock is a PLACE with one token (P2). Entering the CS = a transition that consumes from "outside" AND from the lock; leaving = a transition that gives both back. Exclusion is verified on the reachability graph: there is no marking with both processes in the CS.</li>
<li><strong>Bounded producer-consumer</strong>: two complementary places: <code>buffer</code> (items) and <code>free</code> (with N initial tokens). Depositing consumes a "free" and produces an "item"; withdrawing, the other way round. The sum is invariant = N: the buffer never overflows, proven.</li>
<li><strong>Barber and philosophers</strong>: tokens in a place count waiting customers / free forks; the philosophers' deadlock shows up as a dead marking in the graph.</li>
<li><strong>Banker</strong>: available resources are tokens; allocating/releasing moves them with weights. In the simulator's net each client asks for everything at once, which <em>prevents</em> deadlock (nobody holds part while waiting for the rest). Dijkstra's banker's algorithm, by contrast, <em>avoids</em> it: it grants partial requests only if the resulting state is safe.</li>
</ul>
<p><strong>Readers-writers with unboundedly many readers needs more power</strong>: "the writer enters only if there are NO readers" is a <em>zero</em> test, and classic nets can only test "there are at least W(p,t)". The net is extended with the <strong>inhibitor arc</strong> (it ends in a small circle): it enables the transition only if its place is <strong>empty</strong>.</p>
<p>If there are known to be <strong>at most k readers</strong>, the inhibitor isn't needed: a <strong>general</strong> net (with weights) is enough. A place with k tokens, each reader takes 1 and gives it back, and the writer takes all k at once with an arc of weight k. That way nobody reads while someone writes and nobody writes while someone reads.</p>
<span class="warn">The inhibitor arc is not a detail: it gives Petri nets Turing power and makes general verification undecidable. A net without inhibitor arcs, ordinary or general, can't test for empty; that's why, without a bound on the number of readers, readers-writers can't be done without an inhibitor.</span>`,
    },
    {
      title: 'Solved exam exercise: charging station',
      widget: 'reach-carga',
      html: `
<p><strong>Problem statement</strong> (exam of 3/2/2026): an electric-vehicle charging station works under these rules:</p>
<ol>
<li>Up to <strong>2 vehicles</strong> can charge at the same time.</li>
<li>Once the station has completed <strong>4 charges in a row</strong>, a technician must do <strong>maintenance</strong> before new charges are allowed.</li>
<li>Maintenance can only be done if <strong>no vehicle is charging</strong>.</li>
<li>"Start charge", "finish charge" and "do maintenance" are <strong>atomic</strong>.</li>
</ol>
<p>You're asked to model it with a Petri net, show a reachability graph and explain how the model guarantees rule 3.</p>
<p><strong>5.1 · The model.</strong> Atomic actions are transitions and the statement's "counters" are places with tokens. I use 3 vehicles, so the 2-charger rule is actually put to the test:</p>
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
<p>It is a <strong>general</strong> net, because it has weights, with an <strong>inhibitor arc</strong>. It is also loaded in the simulator of the first topic (preset "Charging station"), with full names.</p>
<p><strong>Interpreting "4 charges in a row":</strong> the <code>quota</code> place lets at most 4 charges <strong>start</strong> between two maintenances. Without it, with 3 finished charges and 1 in progress a fifth one could start, and the station would go past 4 charges before maintenance. It's worth stating this decision in the exam.</p>
<p><strong>5.2 · Reachability graph.</strong> One possible run, with markings <span class="formula">(wait, free, chg, quota, done)</span>:</p>
<span class="rust">M0 (3,2,0,4,0) -t1-> (2,1,1,3,0) -t1-> (1,0,2,2,0)   free = 0: t1 disabled
   -t2-> (2,1,1,2,1) -t2-> (3,2,0,2,2)
   -t1-> (2,1,1,1,2) -t1-> (1,0,2,0,2)                 quota = 0: no more charges start
   -t2-> (2,1,1,0,3) -t2-> (3,2,0,0,4)                 only t3 enabled
   -t3-> (3,2,0,4,0) = M0</span>
<p>The widget's <strong>BFS</strong> button shows the full graph: <strong>12 markings</strong>, none of them dead. The net is <strong>live</strong>, <strong>bounded</strong> (no place goes above 4 tokens) and <strong>reversible</strong>, because M₀ can always be reached again.</p>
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
    },
  ],
};
