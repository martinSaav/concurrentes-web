import { Section } from '../content';

export const FORKJOIN: Section = {
  slug: 'forkjoin',
  title: 'Fork-Join and data parallelism',
  short: 'Fork-Join',
  icon: '🔱',
  color: '#4caf50',
  tag: 'Week 2',
  tagline: 'Split the work, join the results: rayon, work stealing, MapReduce, SIMD and GPU.',
  topics: [
    {
      title: 'The fork-join model',
      widget: 'forkjoin-detail',
      html: `
<p>A pattern for <strong>data parallelism</strong>: the computation (<em>task</em>) is split into smaller sub-computations (<em>subtasks</em>) that are solved in parallel, and their results are <strong>joined</strong> to build the solution of the original computation. The execution graph is a tree: ideal for divide &amp; conquer.</p>
<p><strong>Conditions the problem must meet</strong> for this model to apply:</p>
<ul>
<li>It can be <strong>split into subtasks</strong> (one thread per subtask).</li>
<li>The <strong>results of each subtask can be joined</strong> to get the overall result.</li>
<li>It can be solved <strong>recursively</strong>.</li>
<li>Each subtask is <strong>independent / isolated</strong>: it has all the data it needs before it starts, and needs no new data from other tasks or from anyone else.</li>
</ul>
<p><strong>The big advantage</strong>: the subtasks don't need to synchronize with each other (the join is the only synchronization point) and the result is <strong>deterministic</strong>. There are no race conditions because tasks don't compete for resources; threads are isolated and the program produces the same result regardless of how fast each one runs.</p>
<p>Course examples: <code>mergesort.rs</code> (each half is sorted in a thread and the merge is the join) and <code>wordcountpar.rs</code> (each thread counts a chunk of the file and the HashMaps are added up at the end).</p>
<p>Ideal performance: <span class="formula">t(sequential) / N(threads)</span>, i.e. linear speedup. It can deviate if one task is big and another small, plus the cost of combining the results.</p>
<p><strong>Drawbacks of the model:</strong></p>
<ul>
<li><strong>It only works for some problems</strong>: those that can be split into independent subtasks. If subtasks need each other's data, it doesn't apply.</li>
<li><strong>Unbalanced tasks</strong>: the join waits for the slowest one. If one subtask is much heavier than the rest, the other threads sit idle (work stealing mitigates this).</li>
<li><strong>Cost of splitting and joining</strong>: creating subtasks and combining results isn't free. If the split is too fine, that cost outweighs the gain.</li>
</ul>
<p>Typical use: processing many images or files independently, and joining the results at the end.</p>`,
    },
    {
      title: 'Work stealing',
      widget: 'workstealing-detail',
      html: `
<p>A <strong>scheduling</strong> algorithm for tasks across threads. Free/idle threads (those that finished their subtasks) try to <strong>steal</strong> tasks from busy ones to balance the load.</p>
<ul>
<li>Each thread has its own <strong>double-ended queue (deque)</strong> of tasks ready to run.</li>
<li>When it finishes a task, it pushes the subtasks it created <strong>onto the back</strong> of its queue.</li>
<li>When it needs work, it takes the next one <strong>from the back</strong> of its own queue.</li>
<li>If its queue is empty, it steals a task <strong>from the front</strong> of another thread's queue (chosen at random).</li>
</ul>
<p><strong>Why steal from the front and not the back?</strong> Because the owner thread is taking tasks from the back: one takes from the front and the other from the back, so they <strong>almost never collide</strong>. They only compete when a single element is left, and that case is settled with an atomic operation (a compare-and-swap).</p>
<p><strong>Why one deque per thread and not a single shared queue?</strong> With a single queue, every thread would compete for access: each one wanting to add or take a task would have to wait its turn, increasing the time needed and the <strong>need for synchronization</strong> (the queue would have to be locked). With one deque per thread, workers <strong>only communicate when they need to</strong> → less synchronization, less complexity, better performance.</p>
<p>Two more arguments in favour of work stealing:</p>
<ul>
<li><strong>Cache locality</strong>: each thread keeps working on the subtasks it created itself, taking them from the back of its deque (LIFO). They are the most recent and their data is still in that core's cache. With a single queue, each subtask can end up on any core and its data has to be fetched from memory again.</li>
<li><strong>Steal rarely, steal big</strong>: in divide &amp; conquer, the tasks at the <strong>front</strong> of the deque are the oldest, which are the <strong>biggest</strong> (not split yet). The thief takes a large chunk of work that it will split in its own deque, and won't need to steal again for a good while. Steals, which along with that last-element case are the only thing that needs synchronization, are rare.</li>
</ul>
<p>Also, with <strong>static partitioning</strong> (splitting the work into N fixed parts up front), if one part turns out heavier, the other threads sit idle. Work stealing balances <strong>dynamically</strong>: whoever finishes first helps the one lagging behind.</p>`,
    },
    {
      title: 'Rayon and MapReduce',
      html: `
<p>Creating an OS thread per subtask is expensive and doesn't scale (recursive mergesort = thousands of tasks). <strong>Rayon</strong> uses a <strong>worker pool</strong> (≈ one per core) with built-in work stealing. It allows:</p>
<span class="rust">// 2 tasks in parallel
let (v1, v2) = rayon::join(fn1, fn2);

// N tasks in parallel
vec.par_iter().for_each(|value| { do_something(value); });

// map + reduce
let s = ['a','b','c','d','e'].par_iter()
    .map(|c| ...)
    .reduce(|| String::new(),
            |mut a: String, b: String| { a.push_str(&amp;b); a });</span>
<ul>
<li><code>par_iter()</code> creates a parallel iterator: the library handles the threads and distributes the work: it splits the vector into chunks (not one task per element) and spreads them across the threads with work stealing.</li>
<li><code>reduce()</code> and <code>reduce_with()</code> combine the results.</li>
</ul>
<p><strong>MapReduce</strong> is the programming model for processing large volumes of data with this idea: it splits the work in two parts (<strong>map</strong> the data and then <strong>reduce</strong> it) and does it in parallel across many computers.</p>
<span class="tip">Rayon guarantees <em>potential</em> parallelism: with a single core, <code>join(a,b)</code> simply runs sequentially. The program expresses the structure; the runtime decides how much real parallelism there is.</span>`,
    },
    {
      title: 'Vectorization: SIMD',
      widget: 'simd-detail',
      html: `
<p>Fork-join has a cost floor: <strong>even launching a task costs</strong> computation and memory accesses (locality is lost), and CPU cores are few. When the problem is <strong>a simple computation over a huge data set</strong> (processing audio, images or video, training neural networks) and <strong>each data item is independent</strong>, there is a finer tool: vectorization.</p>
<p>When clock frequencies stopped rising (in the mid-2000s, with the end of <em>Dennard scaling</em>), the extra transistors that Moore's law kept delivering could no longer be turned into single-core speed. Some of them went into more <strong>ALUs operating concurrently on the same registers</strong>: that is what the <strong>SIMD</strong> (<em>Single Instruction, Multiple Data</em>) instruction sets use. They weren't born then (on x86, MMX is from 1997 and SSE from 1999), but their registers have kept getting wider since: 128 bits in SSE, 256 in AVX and 512 in AVX-512. On ARM, the equivalent is NEON.</p>
<ul>
<li>Each variable (register) is a <strong>fixed-size vector</strong>, usually 128 to 512 bits.</li>
<li>It is divided into <strong>N lanes</strong> according to the data size. A 512-bit register holds 16 32-bit integers, or 8 64-bit floats.</li>
<li><strong>Vertical</strong> operations: between different registers, in the same lane. <span class="formula">[x0 x1 x2 x3] + [y0 y1 y2 y3] = [x0+y0 … x3+y3]</span>, in a single instruction.</li>
<li><strong>Horizontal</strong> operations: reduce a vector to a scalar (<span class="formula">x0+x1+x2+x3</span>). They are <strong>slower</strong>.</li>
</ul>
<p>The lab implements the same thing in four ways: converting the image <code>totk.jpg</code> to grayscale.</p>
<div class="tablewrap"><table>
<tr><th>Example</th><th>How it parallelizes</th></tr>
<tr><td><code>base.rs</code></td><td>It doesn't: a nested <code>for</code> that walks pixel by pixel on one thread.</td></tr>
<tr><td><code>ryon.rs</code></td><td>Fork-join with <code>rayon::scope</code>: one task per image row.</td></tr>
<tr><td><code>simd.rs</code></td><td>NEON intrinsics from <code>std::arch::aarch64</code>: <code>vmulq_f32</code> (vertical) and <code>vaddvq_f32</code> (horizontal), 8 pixels per iteration.</td></tr>
<tr><td><code>wgpu.rs</code> + <code>wgpu.wgsl</code></td><td>GPU: one thread per pixel (next topic). In <code>CUDA.ipynb</code>, the same in CUDA.</td></tr>
</table></div>
<span class="warn">In <code>ryon.rs</code> each task writes a different row of the output image: there is no real race, but the compiler can't prove it. That's why the example wraps the pointer in a <code>SendPointer</code> with <code>unsafe impl Send/Sync</code> and writes with <code>ptr::write_bytes</code>. The guarantee that the regions don't overlap comes from the programmer, not from Rust.</span>`,
    },
    {
      title: 'GPU: throughput over latency',
      widget: 'gpu-detail',
      html: `
<p>The GPU takes the SIMD idea to the extreme: thousands of cheap threads running the same program on different data.</p>
<div class="tablewrap"><table>
<tr><th>CPU</th><th>GPU</th></tr>
<tr><td>Designed to <strong>minimize latency</strong></td><td>Designed to <strong>maximize throughput</strong></td></tr>
<tr><td>Large caches</td><td>More transistors dedicated to <strong>ALUs</strong></td></tr>
<tr><td>Complex logic: pipelining, branch prediction, etc.</td><td>RAM wait times are <strong>hidden by interleaving</strong> the execution of different threads</td></tr>
<tr><td>Few threads per core: context switches are <strong>expensive</strong></td><td><strong>Very cheap</strong> context switches: up to one per clock cycle</td></tr>
</table></div>
<p><strong>Programming model: a thread hierarchy.</strong></p>
<ul>
<li>The program is divided into a <strong>grid</strong> of independent <strong>workgroups</strong>, each with N <strong>threads</strong> (in CUDA: <em>blocks</em> and <em>threads</em>).</li>
<li>The threads of a workgroup share the same shared memory space. Each <strong>thread</strong> is like a SIMD <em>lane</em>: the hardware runs them in fixed-size groups (the <em>warp</em> of the next point) that <strong>share the program counter</strong> and advance in lockstep. A large workgroup holds several such groups, and each one can be at a different instruction.</li>
<li>Performance is best when the number of threads in a workgroup is a <strong>multiple of 32</strong>, because implementations define operations over that many lanes ("<em>warp</em>" in CUDA, "<em>SIMD-group</em>" in Metal).</li>
<li>Each thread knows which data item is its own from its indices: <code>workgroup_id</code>, <code>local_invocation_id</code> and <code>global_invocation_id = workgroup_id × size + local</code>. That is what <code>threadindexing.rs</code> prints.</li>
</ul>
<p><strong>WGSL</strong> (WebGPU Shading Language) is the kernel language used in the lab: Rust-like, strongly typed and portable (it runs on Vulkan, Metal and Direct3D 12). From Rust it is used through the <strong><code>wgpu</code></strong> crate.</p>
<span class="rust">@compute @workgroup_size(32) fn computeSomething(
  @builtin(num_workgroups) num_workgroups: vec3&lt;u32&gt;,
  @builtin(global_invocation_id) global_invocation_id: vec3&lt;u32&gt;) {
    let xy = global_invocation_id.x + (global_invocation_id.y * num_workgroups.x * 32);
    let pixel = result[xy];
    let gray = u32(f32(pixel &amp; 0xFF) * 0.299 + f32((pixel &gt;&gt; 8) &amp; 0xFF) * 0.587
                 + f32((pixel &gt;&gt; 16) &amp; 0xFF) * 0.114) &amp; 0xFF;
    result[xy] = gray | (gray &lt;&lt; 8) | (gray &lt;&lt; 16);   // the top byte (alpha) ends up 0
}</span>
<p><strong>The typical program</strong> (host = CPU, device = GPU):</p>
<ol>
<li>Declare and allocate memory on the host and on the device.</li>
<li>Initialize the data on the host.</li>
<li>Transfer the data from host to device (and between mappable and non-mappable memory).</li>
<li>Run one or more shaders (functions that run on the GPU) and wait for them to finish.</li>
<li>Transfer the results from device to host (non-mappable → mappable → host).</li>
</ol>
<span class="warn">Steps 3 and 5 aren't free: copying the data to the GPU and back can cost more than the computation. That's why <code>wgpu.rs</code> measures upload, execution and download separately. The GPU pays off when there is <strong>a lot</strong> of computation per transferred byte.</span>`,
    },
  ],
};
