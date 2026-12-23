import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

interface NodeSpec {
  id: string;
  x: number; // %
  y: number; // %
  parent?: string;
  /** contenido por rango de pasos: [desdePaso, texto]; se usa el último que aplique */
  content: [number, string][];
  /** paso desde el cual el nodo existe */
  appears: number;
  /** pasos en los que el nodo está activo (resaltado) */
  activeAt: number[];
}

const NODES: NodeSpec[] = [
  {
    id: 'root', x: 50, y: 12, appears: 0, activeAt: [0, 5],
    content: [[0, '7 3 9 1 8 2 6 4'], [5, '1 2 3 4 6 7 8 9']],
  },
  {
    id: 'l', x: 27, y: 42, parent: 'root', appears: 1, activeAt: [1, 4],
    content: [[1, '7 3 9 1'], [4, '1 3 7 9']],
  },
  {
    id: 'r', x: 73, y: 42, parent: 'root', appears: 1, activeAt: [1, 4],
    content: [[1, '8 2 6 4'], [4, '2 4 6 8']],
  },
  {
    id: 'll', x: 14, y: 72, parent: 'l', appears: 2, activeAt: [2, 3],
    content: [[2, '7 3'], [3, '3 7']],
  },
  {
    id: 'lr', x: 38, y: 72, parent: 'l', appears: 2, activeAt: [2, 3],
    content: [[2, '9 1'], [3, '1 9']],
  },
  {
    id: 'rl', x: 62, y: 72, parent: 'r', appears: 2, activeAt: [2, 3],
    content: [[2, '8 2'], [3, '2 8']],
  },
  {
    id: 'rr', x: 86, y: 72, parent: 'r', appears: 2, activeAt: [2, 3],
    content: [[2, '6 4'], [3, '4 6']],
  },
];

interface FjStep {
  threads: number;
  phase: 'fork' | 'work' | 'join' | 'done';
}

const STEPS: FjStep[] = [
  {
    phase: 'fork', threads: 1,
  },
  {
    phase: 'fork', threads: 2,
  },
  {
    phase: 'fork', threads: 4,
  },
  {
    phase: 'work', threads: 4,
  },
  {
    phase: 'join', threads: 2,
  },
  {
    phase: 'join', threads: 1,
  },
  {
    phase: 'done', threads: 1,
  },
];

const ES = {
  title: 'Fork-Join: mergesort en paralelo',
  caption: 'spawn al bajar, join al subir. El paralelismo vive en las hojas.',
  threads: 'Hilos activos:',
  maxPar: '· máximo paralelismo',
  parallel: 'EN PARALELO',
  sorted: 'ORDENADO',
  unsorted: 'SIN PROCESAR',
  working: 'UN HILO TRABAJANDO',
  intro: 'Tocá Reproducir. Vamos a ordenar [7 3 9 1 8 2 6 4] con mergesort paralelo, como en <code>mergesort.rs</code>.',
  outro:
    '<strong>Para fijar:</strong> ¿dónde está la sincronización en fork-join? SOLO en el join. ¿Por qué no hay race conditions? Porque los subproblemas no comparten estado mutable. ¿Qué limita el speedup? La parte secuencial (el merge final) + el costo de crear/coordinar hilos.',
  steps: [
    '<code>mergesort(v)</code> recibe el array completo. Es demasiado grande para ordenarlo directo → <strong>FORK</strong>: lo vamos a partir.',
    '<strong>FORK</strong>: se divide en dos mitades y se hace <code>thread::spawn</code> para cada una. Las mitades son <strong>independientes</strong>: no comparten nada mutable → no hay race conditions posibles.',
    'Cada mitad vuelve a dividirse (recursión) → <strong>4 tareas hoja</strong>. En la práctica se corta por un umbral: crear hilos infinitos cuesta más que ordenar (por eso existe rayon con su pool).',
    'El caso base: las 4 hojas se ordenan <strong>EN PARALELO</strong>, cada una en su hilo. Este es el momento de máximo paralelismo: 4 cores trabajando a la vez.',
    '<strong>JOIN</strong>: cada padre hace <code>handle.join()</code>, se <strong>bloquea</strong> hasta que sus hijos terminan y <strong>mergea</strong> las dos mitades ordenadas. El join es el punto de sincronización: acá se espera y se combina.',
    'JOIN final: el hilo original mergea las dos mitades. Notá la forma del paralelismo: mucho al fondo del árbol, poco arriba. El merge final es <strong>secuencial</strong>, y esa parte no se acelera por más hilos que agregues.',
    '<strong>Array ordenado.</strong> Fork-join en una frase: dividir en subproblemas independientes (fork), resolver en paralelo, esperar y combinar (join). Sin locks: la única sincronización es el join.',
  ],
};

const EN: typeof ES = {
  title: 'Fork-Join: parallel mergesort',
  caption: 'spawn on the way down, join on the way up. The parallelism lives in the leaves.',
  threads: 'Active threads:',
  maxPar: '· maximum parallelism',
  parallel: 'IN PARALLEL',
  sorted: 'SORTED',
  unsorted: 'UNPROCESSED',
  working: 'ONE THREAD WORKING',
  intro: "Press Play. We're going to sort [7 3 9 1 8 2 6 4] with parallel mergesort, as in <code>mergesort.rs</code>.",
  outro:
    "<strong>To remember:</strong> where is the synchronization in fork-join? ONLY in the join. Why are there no races? Because the subproblems don't share mutable state. What limits the speedup? The sequential part (the final merge) + the cost of creating/coordinating threads.",
  steps: [
    "<code>mergesort(v)</code> receives the whole array. It's too big to sort directly → <strong>FORK</strong>: we're going to split it.",
    "<strong>FORK</strong>: it's split into two halves and <code>thread::spawn</code> is called for each one. The halves are <strong>independent</strong>: they share nothing mutable → no races are possible.",
    "Each half is split again (recursion) → <strong>4 leaf tasks</strong>. In practice you stop at a threshold: creating endless threads costs more than sorting (that's why rayon exists, with its pool).",
    'The base case: the 4 leaves are sorted <strong>IN PARALLEL</strong>, each on its own thread. This is the moment of maximum parallelism: 4 cores working at once.',
    '<strong>JOIN</strong>: each parent calls <code>handle.join()</code>, <strong>blocks</strong> until its children finish and <strong>merges</strong> the two sorted halves. The join is the synchronization point: this is where you wait and combine.',
    "Final JOIN: the original thread merges the two halves. Notice the shape of the parallelism: lots at the bottom of the tree, little at the top. The final merge is <strong>sequential</strong>, and that part doesn't speed up no matter how many threads you add.",
    '<strong>Array sorted.</strong> Fork-join in one sentence: split into independent subproblems (fork), solve in parallel, wait and combine (join). No locks: the only synchronization is the join.',
  ],
};

/**
 * Fork-join paso a paso con mergesort (el ejemplo de la materia):
 * árbol de spawns, máximo paralelismo en las hojas, joins que combinan.
 */
@Component({
  selector: 'app-forkjoin-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <app-step-controls [anim]="this" />
      </div>

      <div class="canvas">
        <div class="top">
          <div class="badge" [class.max]="curThreads() === 4">
            {{ t().threads }} <strong>{{ curThreads() }}</strong>
            @if (curThreads() === 4) { {{ t().maxPar }} }
          </div>
          @switch (curPhase()) {
            @case ('fork') { <span class="chip">FORK ↓</span> }
            @case ('work') { <span class="chip act">{{ t().parallel }}</span> }
            @case ('join') { <span class="chip">JOIN ↑</span> }
            @case ('done') { <span class="chip ok">{{ t().sorted }}</span> }
          }
        </div>

        <div class="tree">
          <svg class="wires" viewBox="0 0 100 100" preserveAspectRatio="none">
            @for (n of visibleNodes(); track n.id) {
              @if (n.parent; as p) {
                <line
                  [attr.x1]="nodeX(p)" [attr.y1]="nodeY(p) + 6"
                  [attr.x2]="n.x" [attr.y2]="n.y - 6"
                  [class.hot]="isActive(n)"
                />
              }
            }
          </svg>

          @for (n of visibleNodes(); track n.id) {
            <div
              class="node"
              [class.active]="isActive(n)"
              [class.sorted]="isSorted(n) && !isActive(n)"
              [style.left.%]="n.x"
              [style.top.%]="n.y"
            >
              {{ nodeContent(n) }}
            </div>
          }
        </div>
      </div>
      <div class="legend under">
        <span class="chip">{{ t().unsorted }}</span>
        <span class="chip act">{{ t().working }}</span>
        <span class="chip ok">{{ t().sorted }}</span>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    /* el árbol no se estira más allá de 760px: en pantallas anchas quedaba desparramado */
    .canvas { max-width: 760px; margin: 0 auto; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; overflow: hidden; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 10px 0; }
    .tree { position: relative; height: 270px; }
    .wires { position: absolute; inset: 0; width: 100%; height: 100%; }
    .wires line { stroke: #3a4554; stroke-width: 1; stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; transition: stroke 0.3s; }
    .wires line.hot { stroke: var(--st-act); stroke-dasharray: none; }

    .node {
      position: absolute; transform: translate(-50%, -50%); z-index: 2;
      background: var(--w-card); border: 1.5px solid var(--st-idle-line); border-radius: 8px;
      padding: 5px 10px; font-family: Consolas, monospace; font-size: 0.78rem; color: var(--text);
      white-space: nowrap; transition: border-color 0.25s, background 0.25s;
    }
    .node.active { background: var(--st-act-bg); border: 2px solid var(--st-act); color: #fff; }
    .node.sorted { background: var(--st-ok-bg); border-color: var(--st-ok); color: var(--st-ok-fg); }

    .badge { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 9px; padding: 4px 12px; font-size: 0.74rem; color: var(--text-dim); }
    .badge strong { color: #fff; font-family: Consolas, monospace; }
    .badge.max { border-color: var(--st-act); color: var(--st-act-fg); }
    .badge.max strong { color: var(--st-act-fg); }
    .legend.under { justify-content: center; margin-top: 8px; }

    /* en el celular no entran los dos en un renglón cuando los hilos llegan al máximo */
    @media (max-width: 720px) {
      .top { flex-direction: column; align-items: flex-start; }
    }
  `,
})
export class ForkjoinDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly nodes = NODES;
  readonly t = injectText(ES, EN);

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 700;
  }
  protected override stepDwell(_i: number): number {
    return 3400;
  }

  private curIndex(): number {
    if (this.finished()) return STEPS.length - 1;
    return this.index();
  }

  readonly visibleNodes = computed(() => {
    // antes de arrancar se muestra el array inicial (raíz), no un canvas vacío
    const i = Math.max(this.curIndex(), 0);
    return NODES.filter((n) => n.appears <= i);
  });

  readonly curThreads = computed(() => {
    const i = this.curIndex();
    return i < 0 ? 0 : STEPS[i].threads;
  });

  readonly curPhase = computed(() => {
    const i = this.curIndex();
    return i < 0 ? 'fork' : STEPS[i].phase;
  });

  isActive(n: NodeSpec): boolean {
    const i = this.curIndex();
    return i >= 0 && n.activeAt.includes(i);
  }

  /** ya mergeado/ordenado: le tocó su segundo contenido */
  isSorted(n: NodeSpec): boolean {
    return this.curIndex() >= n.content[n.content.length - 1][0] && n.content.length > 1;
  }

  nodeContent(n: NodeSpec): string {
    const i = this.curIndex();
    let out = n.content[0][1];
    for (const [from, text] of n.content) {
      if (i >= from) out = text;
    }
    return out;
  }

  nodeX(id: string): number {
    return NODES.find((n) => n.id === id)!.x;
  }
  nodeY(id: string): number {
    return NODES.find((n) => n.id === id)!.y;
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return t.outro;
    const i = this.index();
    return i < 0 ? t.intro : t.steps[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
