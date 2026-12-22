import { Section } from '../content';
import { WORKED, topicLink } from '../finales-kit';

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
<li><strong>Mutual exclusion</strong>: is there any reachable marking with both processes in the critical section? In the "Mutex" net of the simulator, that means tokens in P3 and P4 at the same time. If there is none, exclusion is <strong>proven</strong> for every possible interleaving.</li>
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
<span class="warn">The inhibitor arc is not a detail: it gives Petri nets Turing power and makes general verification undecidable. A net without inhibitor arcs, ordinary or general, can't test for empty; that's why, without a bound on the number of readers, readers-writers can't be done without an inhibitor.</span>
<p>For practice: a final-exam exercise that brings together weighted arcs, an inhibitor arc and the reachability graph, the charging station, is solved step by step in ${topicLink('finales', WORKED.carga, 'Solved finals')}.</p>`,
    },
  ],
};
