import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';

interface NodeSpec {
  id: string;
  x: number; // %
  y: number; // %
  parent?: string;
  /** contenido por rango de pasos: [desdePaso, texto] — se usa el último que aplique */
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
  msg: string;
  threads: number;
  phase: 'fork' | 'work' | 'join' | 'done';
}

const STEPS: FjStep[] = [
  {
    phase: 'fork', threads: 1,
    msg: '<code>mergesort(v)</code> recibe el array completo. Es demasiado grande para ordenarlo directo → <strong>FORK</strong>: lo vamos a partir.',
  },
  {
    phase: 'fork', threads: 2,
    msg: '<strong>FORK</strong>: se divide en dos mitades y se hace <code>thread::spawn</code> para cada una. Las mitades son <strong>independientes</strong>: no comparten nada mutable → no hay carreras posibles.',
  },
  {
    phase: 'fork', threads: 4,
    msg: 'Cada mitad vuelve a dividirse (recursión) → <strong>4 tareas hoja</strong>. En la práctica se corta por un umbral: crear hilos infinitos cuesta más que ordenar (por eso existe rayon con su pool).',
  },
  {
    phase: 'work', threads: 4,
    msg: 'El caso base: las 4 hojas se ordenan <strong>EN PARALELO</strong>, cada una en su hilo. Este es el momento de máximo paralelismo: 4 cores trabajando a la vez.',
  },
  {
    phase: 'join', threads: 2,
    msg: '<strong>JOIN</strong>: cada padre hace <code>handle.join()</code> — se <strong>bloquea</strong> hasta que sus hijos terminan — y <strong>mergea</strong> las dos mitades ordenadas. El join es el punto de sincronización: acá se espera y se combina.',
  },
  {
    phase: 'join', threads: 1,
    msg: 'JOIN final: el hilo original mergea las dos mitades. Notá la forma del paralelismo: mucho al fondo del árbol, poco arriba — el merge final es <strong>secuencial</strong>, y esa parte no se acelera por más hilos que agregues.',
  },
  {
    phase: 'done', threads: 1,
    msg: '<strong>Array ordenado.</strong> Fork-join en una frase: dividir en subproblemas independientes (fork), resolver en paralelo, esperar y combinar (join). Sin locks: la única sincronización es el join.',
  },
];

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
          <div class="title">Fork-Join: mergesort en paralelo</div>
          <div class="caption">spawn al bajar, join al subir. El paralelismo vive en las hojas.</div>
        </div>
        <app-step-controls [anim]="this" />
      </div>

      <div class="canvas">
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

        <div class="badge" [class.max]="curThreads() === 4">
          Hilos activos: <strong>{{ curThreads() }}</strong>
          @if (curThreads() === 4) { · máximo paralelismo }
        </div>
        <div class="phase">
          @switch (curPhase()) {
            @case ('fork') { <span class="chip">FORK ↓</span> }
            @case ('work') { <span class="chip act">EN PARALELO</span> }
            @case ('join') { <span class="chip">JOIN ↑</span> }
            @case ('done') { <span class="chip ok">ORDENADO</span> }
          }
        </div>
      </div>
      <div class="legend under">
        <span class="chip">SIN PROCESAR</span>
        <span class="chip act">UN HILO TRABAJANDO</span>
        <span class="chip ok">ORDENADO</span>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    /* el árbol no se estira más allá de 760px: en pantallas anchas quedaba desparramado */
    .canvas { position: relative; min-height: 300px; max-width: 760px; margin: 0 auto; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; overflow: hidden; }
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

    .badge { position: absolute; top: 10px; left: 10px; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 9px; padding: 4px 12px; font-size: 0.74rem; color: var(--text-dim); }
    .badge strong { color: #fff; font-family: Consolas, monospace; }
    .badge.max { border-color: var(--st-act); color: var(--st-act-fg); }
    .badge.max strong { color: var(--st-act-fg); }
    .phase { position: absolute; top: 10px; right: 10px; }
    .legend.under { justify-content: center; margin-top: 8px; }
  `,
})
export class ForkjoinDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly nodes = NODES;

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
    if (this.finished()) {
      return '<strong>Para fijar:</strong> ¿dónde está la sincronización en fork-join? SOLO en el join. ¿Por qué no hay carreras? Porque los subproblemas no comparten estado mutable. ¿Qué limita el speedup? La parte secuencial (el merge final) + el costo de crear/coordinar hilos.';
    }
    const i = this.index();
    if (i < 0) return 'Tocá Reproducir. Vamos a ordenar [7 3 9 1 8 2 6 4] con mergesort paralelo, como en <code>mergesort.rs</code>.';
    return STEPS[i].msg;
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
