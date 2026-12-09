import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Task {
  id: number;
  size: number; // >1 se subdivide; 1 se ejecuta y termina
}

type WState = 'idle' | 'act' | 'steal' | 'wait';

/** tramo de la línea de tiempo de un worker: [a, b) ms en el mismo estado */
interface Seg {
  s: WState;
  a: number;
  b: number;
}

interface Worker {
  id: number;
  deque: Task[];
  current: Task | null;
  t: number;
  dur: number;
  done: number;
  steals: number;
  blocked: number; // ms esperando el lock de la cola compartida
  rest: number; // ms de pausa antes de buscar trabajo (para que se vea cada paso)
  restS: WState; // estado que muestra durante la pausa
  out: Task[]; // subtareas que espera dejar en la cola compartida (necesita el lock)
  tl: Seg[];
}

interface Flying {
  task: Task;
  from: number;
  to: number;
  t: number;
  k: number; // slot del que salió en el deque de la víctima (contando desde el fondo)
}

/** bloque dibujado: centro (x, y), ancho según el tamaño y progreso si se ejecuta */
interface Block {
  id: number;
  size: number;
  x: number;
  y: number;
  w: number;
  p: number; // 0..1 mientras se ejecuta; -1 si espera en una cola
  pop: boolean; // recién creada: entra con animación
}

const NW = 4;
const START_SIZE = 5;
const LEAVES = 2 ** (START_SIZE - 1);
const FLIGHT_MS = 550;
const LOCK_MS = 200; // cuánto retiene el lock quien entra a la cola compartida

/* geometría del SVG: una columna por worker; en el celular, columnas más
   angostas para que los cuatro entren sin scroll */
interface Cols {
  W: number; // ancho del viewBox
  col: number; // ancho de cada columna
  tube: number; // ancho del deque
  tlw: number; // ancho de la línea de tiempo
  b0: number; // ancho de un bloque = b0 + tamaño * bk
  bk: number;
}
const WIDE: Cols = { W: 640, col: 160, tube: 100, tlw: 120, b0: 20, bk: 13 };
const NARROW: Cols = { W: 420, col: 105, tube: 84, tlw: 90, b0: 16, bk: 12 };
const NARROW_MQ = '(max-width: 720px)';
const Q_TOP = 22;
const Q_BOT = 186;
const PITCH = 24;
const MAXV = 6; // bloques visibles por deque
/** centro del bloque k-ésimo contando desde el fondo del deque */
const slotY = (k: number) => Q_BOT - 14 - k * PITCH;
const SH_Y = 34; // fila de la cola compartida
const SH_X0 = 72;

interface Layout {
  exec: number; // bloque en ejecución
  hex: number; // centro del worker
  done: number; // tareas terminadas
  tl: number; // línea de tiempo
  h: number; // alto del viewBox
}
const PER: Layout = { exec: 206, hex: 244, done: 288, tl: 310, h: 322 }; // con lugar para "ladrón"/"víctima"
const SHR: Layout = { exec: 118, hex: 158, done: 192, tl: 214, h: 226 };

/** relleno de cada bloque: más grande, más claro */
const SIZE_FILL = ['#202a36', '#26323f', '#2c3a49', '#334354', '#3a4c5f'];

function hexPts(cx: number, cy: number, r = 22): string {
  return Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

const ES = {
  ...COMMON_ES,
  title: 'Work stealing: cómo se reparten las tareas',
  captionPer: 'El dueño saca del <strong>fondo</strong> de su deque; el ladrón roba del <strong>tope</strong>. Casi nunca se pisan: solo compiten por el último elemento.',
  captionShared: 'Una sola cola protegida por un <strong>lock</strong>: para tomar una tarea hay que esperar turno.',
  whereTasks: 'Dónde viven las tareas',
  perWorker: 'Deque por worker',
  shared: 'Cola compartida',
  diagram: 'Cuatro workers con sus colas de tareas; los que se quedan sin trabajo les roban a los demás.',
  thief: 'ladrón',
  victim: 'víctima',
  lgIdle: 'ocioso',
  lgRun: 'ejecuta',
  lgSteal: 'roba',
  lgWait: 'espera el lock',
  lgDone: 'tarea terminada',
  lgSize: 'ancho = tamaño de la tarea',
  lgTime: 'línea de tiempo',
  tasksDone: 'tareas hechas',
  elapsed: 'tiempo total',
  steals: 'robos',
  contention: 'espera por el lock',
  idlePer: 'Todo el trabajo arranca en <strong>W1</strong>, como un fork-join recién lanzado. Dale play.',
  idleShared: 'Todo el trabajo arranca en la <strong>cola compartida</strong>. Dale play.',
  runPer: 'W1 trabaja; los demás no tienen nada en su deque y salen a <strong>robar</strong>.',
  runShared: 'Para sacar <strong>o dejar</strong> una tarea hay que tomar el lock: las líneas punteadas son los que esperan.',
  stole: (w: number, v: number) =>
    `<strong>W${w}</strong> se quedó sin trabajo: le roba a <strong>W${v}</strong> la tarea del tope, la más grande.`,
  finishedPer: (n: number, steals: number) =>
    `Listo: <strong>${n}</strong> tareas con <strong>${steals} robos</strong>, y casi sin sincronizar.`,
  finishedShared: (n: number, s: string) =>
    `Listo: <strong>${n}</strong> tareas, pero se perdieron <strong>${s}s</strong> esperando el lock.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Work stealing: how tasks get shared out',
  captionPer: 'The owner takes from the <strong>bottom</strong> of its deque; the thief steals from the <strong>top</strong>. They almost never collide: they only compete for the last element.',
  captionShared: 'A single queue guarded by a <strong>lock</strong>: taking a task means waiting your turn.',
  whereTasks: 'Where tasks live',
  perWorker: 'Deque per worker',
  shared: 'Shared queue',
  diagram: 'Four workers with their task queues; the ones that run out of work steal from the others.',
  thief: 'thief',
  victim: 'victim',
  lgIdle: 'idle',
  lgRun: 'running',
  lgSteal: 'stealing',
  lgWait: 'waits for the lock',
  lgDone: 'task done',
  lgSize: 'width = task size',
  lgTime: 'timeline',
  tasksDone: 'tasks done',
  elapsed: 'total time',
  steals: 'steals',
  contention: 'lock wait',
  idlePer: 'All the work starts in <strong>W1</strong>, like a freshly launched fork-join. Press play.',
  idleShared: 'All the work starts in the <strong>shared queue</strong>. Press play.',
  runPer: 'W1 works; the others have nothing in their deques and go out to <strong>steal</strong>.',
  runShared: 'Taking <strong>or adding</strong> a task requires the lock: the dashed lines are the workers waiting for it.',
  stole: (w, v) =>
    `<strong>W${w}</strong> ran out of work: it steals the task on top of <strong>W${v}</strong>'s deque, the biggest one.`,
  finishedPer: (n, steals) =>
    `Done: <strong>${n}</strong> tasks with <strong>${steals} steals</strong>, and almost no synchronization.`,
  finishedShared: (n, s) =>
    `Done: <strong>${n}</strong> tasks, but <strong>${s}s</strong> were lost waiting for the lock.`,
};

type Text = typeof ES;

/**
 * Work stealing dibujado: cada worker tiene su deque (una columna); saca
 * del FONDO y, si se queda sin nada, roba del TOPE de otro (el robo vuela
 * en arco). Toggle a "cola compartida única" con lock para ver la
 * contención que justifica el diseño. Debajo de cada worker, sus tareas
 * terminadas y su línea de tiempo (ejecuta / roba o espera / ocioso).
 */
@Component({
  selector: 'app-workstealing-detail',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="perWorker() ? t().captionPer : t().captionShared"></div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().whereTasks">
            <button type="button" [class.on]="perWorker()" [attr.aria-pressed]="perWorker()" (click)="setMode(true)">{{ t().perWorker }}</button>
            <button type="button" [class.on]="!perWorker()" [attr.aria-pressed]="!perWorker()" (click)="setMode(false)">{{ t().shared }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="stage">
        <div class="svgw">
          <svg [attr.viewBox]="'0 0 ' + C().W + ' ' + L().h" role="img" [attr.aria-label]="t().diagram">
            <defs>
              <marker id="ws-arrow" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
                <path d="M0 0 L8 4 L0 8 Z" fill="#e0a43a" />
              </marker>
            </defs>

            @if (perWorker()) {
              @for (g of geo(); track $index) {
                <rect class="tube" [attr.x]="g.cx - C().tube / 2" [attr.y]="qTop" [attr.width]="C().tube" [attr.height]="qBot - qTop" rx="10" />
                <line class="wire" [attr.x1]="g.cx" [attr.y1]="qBot" [attr.x2]="g.cx" [attr.y2]="L().hex - 19" />
              }
            } @else {
              <rect class="tube" x="64" y="16" [attr.width]="C().W - 88" height="36" rx="8" />
              @for (g of geo(); track $index) {
                <line class="lk-line" [attr.data-st]="lockLine($index)" x1="36" y1="46" [attr.x2]="g.cx" [attr.y2]="L().exec - 14" />
              }
              <g class="lock" [class.held]="lockOwner() !== null">
                <path d="M30 31 v-5 a6 6 0 0 1 12 0 v5" />
                <rect x="26" y="30" width="20" height="16" rx="3" />
              </g>
              @if (sharedRow().more; as m) { <text class="more" [attr.x]="C().W - 40" y="38">+{{ m }}</text> }
            }

            @for (w of workers(); track w.id; let i = $index) {
              <g class="wk" [attr.data-st]="states()[i]">
                <polygon class="hx" [attr.points]="geo()[i].hex" />
                <text class="hx-t" [attr.x]="geo()[i].cx" [attr.y]="L().hex + 4">W{{ i + 1 }}</text>
                @if (roles()[i]; as r) {
                  <text class="role" [class.thief]="r === 'thief'" [attr.x]="geo()[i].cx" [attr.y]="L().hex + 35">
                    {{ r === 'thief' ? t().thief : t().victim }}
                  </text>
                }
                @for (d of dots()[i]; track d) {
                  <rect class="dot" [attr.x]="geo()[i].cx - 35 + (d % 8) * 9" [attr.y]="L().done + (d >= 8 ? 9 : 0)" width="7" height="7" rx="1.5" />
                }
                <rect class="track" [attr.x]="geo()[i].cx - C().tlw / 2" [attr.y]="L().tl" [attr.width]="C().tlw" height="6" rx="3" />
                @for (s of tl()[i]; track $index) {
                  <rect class="sg" [attr.data-s]="s.s" [attr.x]="s.x" [attr.y]="L().tl" [attr.width]="s.w" height="6" />
                }
              </g>
            }

            @for (b of blocks(); track b.id) {
              <g class="blk" [style.transform]="tr(b.x, b.y)">
                <g [class.pop]="b.pop">
                  <rect class="bb" [class.run]="b.p >= 0" [attr.fill]="fill(b.size)" [attr.x]="-b.w / 2" y="-10" [attr.width]="b.w" height="20" rx="3" />
                  @if (b.p >= 0) { <rect class="bp" [attr.x]="-b.w / 2" y="-10" [attr.width]="b.w * b.p" height="20" rx="3" /> }
                  <text class="bn" y="4">{{ b.size }}</text>
                </g>
              </g>
            }
            @for (m of more(); track $index) {
              @if (m) { <text class="more" [attr.x]="geo()[$index].cx" [attr.y]="slotTop + 4">+{{ m }}</text> }
            }

            @for (f of flights(); track f.id) {
              <path class="arc" [attr.d]="f.d" marker-end="url(#ws-arrow)" />
              <g class="blk fly" [style.transform]="tr(f.x, f.y)">
                <rect class="bb steal" [attr.fill]="fill(f.size)" [attr.x]="-f.w / 2" y="-10" [attr.width]="f.w" height="20" rx="3" />
                <text class="bn" y="4">{{ f.size }}</text>
              </g>
            }
          </svg>
        </div>

        <div class="lg">
          <span><i class="sw idle"></i>{{ t().lgIdle }}</span>
          <span><i class="sw act"></i>{{ t().lgRun }}</span>
          <span><i class="sw wait"></i>{{ perWorker() ? t().lgSteal : t().lgWait }}</span>
          <span><i class="sw ok"></i>{{ t().lgDone }}</span>
          <span><i class="sw sz"></i>{{ t().lgSize }}</span>
          <span><i class="sw tl"></i>{{ t().lgTime }}</span>
        </div>
      </div>

      <div class="mets">
        <div class="stat"><div class="s-k">{{ t().tasksDone }}</div><div class="s-v">{{ totalDone() }}/{{ leaves }}</div></div>
        <div class="stat"><div class="s-k">{{ t().elapsed }}</div><div class="s-v">{{ (clock() / 1000).toFixed(1) }}s</div></div>
        <div class="stat"><div class="s-k">{{ t().steals }}</div><div class="s-v">{{ totalSteals() }}</div></div>
        <div class="stat" [class.bad]="totalBlocked() > 0">
          <div class="s-k">{{ t().contention }}</div>
          <div class="s-v">{{ (totalBlocked() / 1000).toFixed(1) }}s</div>
        </div>
      </div>

      <div class="st-line" [innerHTML]="statusMsg()"></div>
    </div>
  `,
  styles: `
    .svgw svg { display: block; width: 100%; height: auto; }
    .tube { fill: #0f141b; stroke: var(--w-line); }
    .wire { stroke: var(--st-idle-line); stroke-width: 1.5; }
    .lk-line { stroke: var(--st-idle-line); }
    .lk-line[data-st='act'] { stroke: var(--st-act); stroke-width: 2; }
    .lk-line[data-st='wait'] { stroke: var(--st-wait); stroke-width: 1.5; stroke-dasharray: 4 3; }
    .lock { fill: none; stroke: var(--st-idle); stroke-width: 2; transition: stroke 0.15s; }
    .lock rect { fill: var(--w-card); }
    .lock.held { stroke: var(--st-act); }
    .lock.held rect { fill: var(--st-act-bg); }

    .hx { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.2s, stroke 0.2s; }
    .wk[data-st='act'] .hx { fill: var(--st-act-bg); stroke: var(--st-act); }
    .wk[data-st='steal'] .hx, .wk[data-st='wait'] .hx { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }
    .hx-t { fill: #e6edf3; font-size: 12px; font-weight: 800; text-anchor: middle; }
    .role { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .role.thief { fill: var(--st-wait-fg); }
    .dot { fill: var(--st-ok); animation: ws-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    .track { fill: #0d1117; stroke: var(--w-line); stroke-width: 0.5; }
    .sg { fill: var(--st-act); }
    .sg[data-s='steal'], .sg[data-s='wait'] { fill: var(--st-wait); }

    .blk { transition: transform 0.32s ease; }
    .blk.fly { transition: none; }
    .pop { animation: ws-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    .bb { stroke: #5a6b80; }
    .bb.run { stroke: var(--st-act); }
    .bb.steal { stroke: var(--st-wait); stroke-width: 1.5; }
    .bp { fill: var(--st-act); opacity: 0.55; }
    .bn { fill: #d5dde6; font: 700 11px Consolas, monospace; text-anchor: middle; pointer-events: none; }
    .more { fill: var(--text-dim); font: 700 10px Consolas, monospace; text-anchor: middle; }
    .arc { fill: none; stroke: var(--st-wait); stroke-width: 1.5; stroke-dasharray: 5 4; animation: ws-march 0.6s linear infinite; }
    @keyframes ws-pop { from { opacity: 0; transform: scale(0.5); } }
    @keyframes ws-march { to { stroke-dashoffset: -9; } }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 3px; }
    .sw.idle { border-color: var(--st-idle); background: var(--w-card); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok); }
    .sw.sz { width: 24px; border: 1px solid #5a6b80; background: #2c3a49; }
    .sw.tl { width: 24px; height: 6px; border: none; background: linear-gradient(90deg, var(--st-act) 55%, var(--st-wait) 55% 75%, #0d1117 75%); }

    .mets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .mets .stat { flex: 1; min-width: 110px; }
    .s-v { font: 800 1.05rem Consolas, monospace; color: var(--text); }
    .stat.bad { border-color: var(--st-wait); }
    .stat.bad .s-v { color: var(--st-wait-fg); }
    .st-line { margin-top: 10px; min-height: 2.8em; font-size: 0.86rem; line-height: 1.5; color: var(--text-dim); }
    .st-line strong { color: var(--text); }

    /* en el celular el viewBox es más angosto pero igual se achica: textos un poco más grandes */
    @media (max-width: 720px) {
      .hx-t { font-size: 15px; }
      .role, .bn { font-size: 13px; }
      .more { font-size: 12px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .blk, .hx, .lock { transition: none; }
      .pop, .dot, .arc { animation: none; }
    }
  `,
})
export class WorkstealingDetail implements OnDestroy {
  readonly running = signal(false);
  readonly perWorker = signal(true);
  readonly workers = signal<Worker[]>(this.fresh());
  readonly shared = signal<Task[]>([]);
  readonly lockOwner = signal<number | null>(null);
  /** robos en curso (varios ladrones pueden robar a la vez, uno por ladrón) */
  readonly flying = signal<Flying[]>([]);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  readonly leaves = LEAVES;
  readonly qTop = Q_TOP;
  readonly qBot = Q_BOT;
  readonly slotTop = slotY(MAXV - 1);

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly C = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly L = computed(() => (this.perWorker() ? PER : SHR));
  readonly geo = computed(() => {
    const L = this.L();
    return Array.from({ length: NW }, (_, i) => ({ cx: this.cx(i), hex: hexPts(this.cx(i), L.hex) }));
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : this.perWorker() ? t.idlePer : t.idleShared;
  });

  readonly totalDone = computed(() => this.workers().reduce((a, w) => a + w.done, 0));
  readonly totalSteals = computed(() => this.workers().reduce((a, w) => a + w.steals, 0));
  readonly totalBlocked = computed(() => this.workers().reduce((a, w) => a + w.blocked, 0));

  readonly states = computed<WState[]>(() => this.workers().map((w) => this.stateOf(w)));

  readonly roles = computed(() => {
    const r: ('thief' | 'victim' | null)[] = Array(NW).fill(null);
    for (const f of this.flying()) {
      r[f.to] = 'thief';
      r[f.from] = 'victim';
    }
    return r;
  });

  readonly dots = computed(() => this.workers().map((w) => Array.from({ length: w.done }, (_, k) => k)));

  /** tramos de la línea de tiempo en coordenadas del SVG (lo ocioso es el fondo) */
  readonly tl = computed(() => {
    const ws = this.workers();
    const T = Math.max(this.clock(), 4000);
    const tw = this.C().tlw;
    return ws.map((w) => {
      const x0 = this.cx(w.id) - tw / 2;
      return w.tl
        .filter((s) => s.s !== 'idle')
        .map((s) => ({ s: s.s, x: x0 + (s.a / T) * tw, w: Math.max(0.6, ((s.b - s.a) / T) * tw) }));
    });
  });

  /** cola compartida: bloques en fila desde la cabeza (al lado del lock) */
  readonly sharedRow = computed(() => {
    const items: Block[] = [];
    const q = this.shared();
    const max = this.C().W - 50; // deja lugar para el "+n"
    let x = SH_X0;
    for (const tk of q) {
      const w = this.bw(tk.size);
      if (x + w > max) break;
      items.push(this.block(tk, x + w / 2, SH_Y, -1));
      x += w + 4;
    }
    return { items, more: q.length - items.length };
  });

  /** cuántos bloques no entran en cada deque (se muestran como "+n" arriba) */
  readonly more = computed(() =>
    this.workers().map((w) => (this.perWorker() && w.deque.length > MAXV ? w.deque.length - (MAXV - 1) : 0)),
  );

  /**
   * Todos los bloques en un solo @for ordenado por id: el mismo elemento
   * pasa de la cola al slot de ejecución y la transición CSS lo desliza.
   */
  readonly blocks = computed<Block[]>(() => {
    const per = this.perWorker();
    const L = this.L();
    const out: Block[] = [];
    for (const w of this.workers()) {
      const cx = this.cx(w.id);
      if (w.current) out.push(this.block(w.current, cx, L.exec, Math.min(1, w.t / w.dur)));
      // las dos mitades esperando el lock para entrar a la cola compartida
      w.out.forEach((tk, j) => out.push(this.block(tk, cx + (j ? 1 : -1) * (this.bw(tk.size) / 2 + 2), L.exec, -1)));
      if (per) {
        const n = w.deque.length;
        const vis = n > MAXV ? MAXV - 1 : n;
        for (let i = n - vis; i < n; i++) out.push(this.block(w.deque[i], cx, slotY(n - 1 - i), -1));
      }
    }
    if (!per) out.push(...this.sharedRow().items);
    return out.sort((a, b) => a.id - b.id);
  });

  /** robos en vuelo: arco de la víctima (tope) al fondo del deque del ladrón */
  readonly flights = computed(() =>
    this.flying().map((f) => {
      const x0 = this.cx(f.from);
      const y0 = slotY(f.k);
      const x1 = this.cx(f.to);
      const y1 = slotY(0);
      const cx = (x0 + x1) / 2;
      const cy = (48 - y0 - y1) / 2; // el arco culmina en y = 12
      const u = ease(f.t);
      const a = (1 - u) * (1 - u);
      const b = 2 * (1 - u) * u;
      const c = u * u;
      return {
        id: f.task.id,
        d: `M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`,
        x: a * x0 + b * cx + c * x1,
        y: a * y0 + b * cy + c * y1,
        size: f.task.size,
        w: this.bw(f.task.size),
      };
    }),
  );

  private seq = 100;
  private rafId = 0;
  private lastTs = 0;
  private lockTimer = 0;
  /** ms simulados desde el arranque (sin contar pausas) */
  readonly clock = signal(0);
  /** tareas que llegaron volando: ya se vieron, no entran con animación */
  private readonly landed = new Set<number>();

  private fresh(): Worker[] {
    const ws: Worker[] = Array.from({ length: NW }, (_, id) => ({
      id,
      deque: [],
      current: null,
      t: 0,
      dur: 1,
      done: 0,
      steals: 0,
      blocked: 0,
      rest: 0,
      restS: 'idle',
      out: [],
      tl: [],
    }));
    // con deques, todo el trabajo arranca en W1 (fork-join recién lanzado);
    // con cola compartida, la tarea inicial vive en la cola global
    if (this.perWorker()) ws[0].deque.push({ id: 1, size: START_SIZE });
    return ws;
  }

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  /** centro de la columna del worker i */
  private cx(i: number): number {
    const c = this.C();
    return c.col / 2 + i * c.col;
  }

  /** ancho de un bloque: proporcional al tamaño de la tarea */
  private bw(size: number): number {
    const c = this.C();
    return c.b0 + size * c.bk;
  }

  private block(tk: Task, x: number, y: number, p: number): Block {
    return { id: tk.id, size: tk.size, x, y, w: this.bw(tk.size), p, pop: !this.landed.has(tk.id) };
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  fill(size: number): string {
    return SIZE_FILL[Math.min(size, SIZE_FILL.length) - 1];
  }

  private isBlocked(w: Worker): boolean {
    const o = this.lockOwner();
    const wants = w.out.length > 0 || this.shared().length > 0;
    return !this.perWorker() && !w.current && wants && o !== null && o !== w.id;
  }

  private stateOf(w: Worker): WState {
    if (w.current) return 'act';
    if (w.rest > 0) return w.restS;
    if (this.perWorker()) return this.flying().some((f) => f.to === w.id) ? 'steal' : 'idle';
    return this.isBlocked(w) ? 'wait' : 'idle';
  }

  lockLine(i: number): string {
    if (this.lockOwner() === i) return 'act';
    return this.states()[i] === 'wait' ? 'wait' : '';
  }

  setMode(v: boolean): void {
    if (this.perWorker() === v) return;
    this.perWorker.set(v);
    this.reset();
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      if (this.totalDone() === LEAVES) this.reset();
      if (!this.msg()) this.msg.set((t) => (this.perWorker() ? t.runPer : t.runShared));
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    const per = this.perWorker();
    const ws = this.workers().map((w) => ({ ...w, deque: [...w.deque], out: [...w.out], tl: [...w.tl] }));

    // tareas en vuelo (robos): cada una aterriza en el fondo del deque de su ladrón
    const flying: Flying[] = [];
    for (const f of this.flying()) {
      const nt = f.t + dt / FLIGHT_MS;
      if (nt >= 1) {
        const thief = ws[f.to];
        thief.deque.push(f.task);
        thief.rest = 120;
        thief.restS = 'steal';
        this.landed.add(f.task.id);
      } else {
        flying.push({ ...f, t: nt });
      }
    }
    this.flying.set(flying);

    // el lock de la cola compartida se libera solo
    if (!per && this.lockOwner() !== null) {
      this.lockTimer -= dt;
      if (this.lockTimer <= 0) this.lockOwner.set(null);
    }

    for (const w of ws) {
      // al terminar la pausa sigue en el mismo tick: así saca su tarea antes
      // de que otro worker la vea disponible para robar
      if (w.rest > 0) {
        w.rest -= dt;
        if (w.rest > 0) continue;
      }

      // ejecutar la tarea actual
      if (w.current) {
        w.t += dt;
        if (w.t >= w.dur) {
          const task = w.current;
          w.current = null;
          if (task.size > 1) {
            // fork: dos subtareas al fondo de su propio deque (o a la cola compartida)
            const a = { id: this.seq++, size: task.size - 1 };
            const b = { id: this.seq++, size: task.size - 1 };
            if (per) {
              w.deque.push(a, b);
              w.rest = 120; // que se vean las dos mitades antes de sacar una
              w.restS = 'act';
            } else {
              w.out = [a, b]; // para dejarlas en la cola compartida también hace falta el lock
            }
          } else {
            w.done++;
          }
        }
        continue;
      }

      // buscar trabajo
      if (per) {
        if (w.deque.length > 0) {
          // el dueño saca del FONDO
          w.current = w.deque.pop()!;
          w.t = 0;
          w.dur = 420 + Math.random() * 260;
        } else if (!flying.some((f) => f.to === w.id)) {
          // robar del TOPE del deque más cargado (no a uno en pausa: si recién
          // recibió una tarea robada, se la volverían a robar en ping-pong)
          const victim = ws
            .filter((v) => v.id !== w.id && v.deque.length > 0 && v.rest <= 0)
            .sort((a, b) => b.deque.length - a.deque.length)[0];
          if (victim) {
            const k = Math.min(victim.deque.length - 1, MAXV - 1);
            const task = victim.deque.shift()!;
            w.steals++;
            flying.push({ task, from: victim.id, to: w.id, t: 0, k });
            this.flying.set([...flying]);
            const thief = w.id + 1;
            const from = victim.id + 1;
            this.msg.set((t) => t.stole(thief, from));
          }
        }
      } else if (w.out.length > 0 || this.shared().length > 0) {
        // cola compartida: tanto para dejar como para tomar hay que tener el lock
        if (this.lockOwner() === null) {
          this.lockOwner.set(w.id);
          this.lockTimer = LOCK_MS;
          if (w.out.length > 0) {
            const out = w.out;
            this.shared.update((s) => [...s, ...out]);
            w.out = [];
            w.rest = LOCK_MS; // ocupado dentro de la sección crítica
            w.restS = 'act';
          } else {
            w.current = this.shared()[0];
            this.shared.update((s) => s.slice(1));
            w.t = 0;
            w.dur = 420 + Math.random() * 260;
          }
        } else if (this.lockOwner() !== w.id) {
          w.blocked += dt;
        }
      }
    }

    // línea de tiempo: extender el último tramo o abrir uno nuevo
    const simT = this.clock() + dt;
    this.clock.set(simT);
    for (const w of ws) {
      const s = this.stateOf(w);
      const last = w.tl[w.tl.length - 1];
      if (last && last.s === s) w.tl[w.tl.length - 1] = { ...last, b: simT };
      else w.tl.push({ s, a: simT - dt, b: simT });
    }

    this.workers.set(ws);

    // ¿terminó todo?
    if (this.totalDone() === LEAVES && ws.every((w) => !w.current)) {
      this.running.set(false);
      const n = this.totalDone();
      const steals = this.totalSteals();
      const s = (this.totalBlocked() / 1000).toFixed(1);
      this.msg.set((t) => (per ? t.finishedPer(n, steals) : t.finishedShared(n, s)));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.landed.clear();
    this.clock.set(0);
    this.workers.set(this.fresh());
    this.shared.set(this.perWorker() ? [] : [{ id: 1, size: START_SIZE }]);
    this.lockOwner.set(null);
    this.flying.set([]);
    this.msg.set(null);
    this.seq = 100;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
