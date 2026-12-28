import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type Kind = 'rc' | 'arc';

interface Ref {
  id: number;
  owner: 0 | 1; // 0 = hilo principal, 1 = hilo secundario
}

/** tope de referencias, para que entren en la columna de cada hilo */
const MAX_REFS = 6;

/* la carrera sobre el contador no atómico: quién ejecuta cada instrucción,
   cuánto vale el contador después y si es el paso que rompe todo */
interface RaceStep {
  th: 1 | 2;
  op: 'LOAD' | 'ADD' | 'STORE';
  val: string;
  count: number;
  bad?: boolean;
}
const RACE: RaceStep[] = [
  { th: 1, op: 'LOAD', val: '1', count: 1 },
  { th: 2, op: 'LOAD', val: '1', count: 1, bad: true },
  { th: 1, op: 'ADD', val: '1+1=2', count: 1 },
  { th: 2, op: 'ADD', val: '1+1=2', count: 1 },
  { th: 1, op: 'STORE', val: '2', count: 2 },
  { th: 2, op: 'STORE', val: '2', count: 2, bad: true },
];
const RACE_MS = 750;

/* geometría: hilo principal a la izquierda, hilo 2 a la derecha, el heap en el medio */
interface Geo {
  W: number;
  colW: number;
  mainX: number; // borde izquierdo de la columna del hilo principal
  heapW: number;
  pw: number; // ancho de cada puntero
  rx0: number; // primera columna de la carrera
  rfw: number; // ancho de la columna final de la carrera
}
const WIDE: Geo = { W: 640, colW: 170, mainX: 14, heapW: 160, pw: 92, rx0: 56, rfw: 92 };
const NARROW: Geo = { W: 420, colW: 116, mainX: 6, heapW: 120, pw: 78, rx0: 54, rfw: 64 };
const NARROW_MQ = '(max-width: 720px)';
const H = 222;
const COL_TOP = 36;
const COL_BOT = 212;
const PTR_Y0 = 58;
const PTR_DY = 26;
const HEAP_TOP = 40;
const HEAP_BOT = 204;
const DATA_Y = 170;
const MOVE_Y = 22;
const RH = 176;
const R_T1 = 30;
const R_CNT = 88;
const R_T2 = 146;

const ES = {
  ...COMMON_ES,
  title: 'Arc vs Rc: el contador de referencias',
  caption: 'Clonar sube el contador; dropear lo baja. En 0, el dato se libera.',
  pointer: 'Tipo de puntero',
  diagram:
    'El hilo principal y el hilo 2, cada uno con sus punteros, y en el medio el heap con el contador de referencias y el dato. Todos los punteros apuntan al mismo dato.',
  mainThread: 'hilo principal',
  thread2: 'hilo 2',
  notSpawned: 'no lanzado',
  counter: 'contador',
  atomic: 'atómico',
  notAtomic: 'NO atómico',
  freed: 'liberado',
  moveToThread: 'Mover a otro hilo',
  mainActs: 'Hilo principal',
  t2Acts: 'Hilo 2',
  errBody: '<strong>No compila.</strong> El compilador lo frena <em>antes</em> de que exista el bug.',
  whyDangerous: 'Ver por qué es peligroso',
  raceHead: 'Qué pasaría si Rc cruzara hilos: <code>contador += 1</code> desde dos hilos a la vez',
  raceDiagram:
    'Dos hilos ejecutan contador += 1 entrelazados: los dos leen 1, los dos calculan 2 y los dos escriben 2. El contador queda en 2 en lugar de 3.',
  expected: 'esperado',
  raceOut: (n: number) =>
    `Quedó en <strong class="bad-t">${n}</strong> en vez de <strong class="ok-t">3</strong>: al dropear, el contador llega a 0 <strong>antes de tiempo</strong> y el dato se libera mientras alguien lo usa: <strong class="bad-t">use after free</strong>.`,
  idle: '<strong>Rc</strong> y <strong>Arc</strong> hacen lo mismo (compartir ownership contando referencias), pero <strong>Arc usa un contador atómico</strong>. Probá mover cada uno a otro hilo.',
  pickArc:
    '<strong>Arc</strong>: el contador se actualiza con <strong>operaciones atómicas</strong>. Por eso implementa <code>Send</code> y <code>Sync</code> (siempre que el dato <code>T</code> también lo haga), y sí se puede compartir entre hilos (a costa de ser un poco más lento).',
  pickRc: '<strong>Rc</strong>: contador NO atómico: más rápido, pero solo sirve <strong>dentro de un mismo hilo</strong>. Probá moverlo a otro hilo.',
  cloned: (kind: string, n: number) =>
    `<code>${kind}::clone(&amp;dato)</code> → el contador sube a <strong>${n}</strong>. Ojo: <strong>no se copia el dato</strong>, solo se crea otro puntero al mismo lugar del heap.`,
  freedMsg:
    'El contador llegó a <strong>0</strong> → se ejecuta el <code>Drop</code> y <strong>se libera la memoria</strong>. Ese es todo el mecanismo: el último en irse apaga la luz.',
  full: `El dibujo llega hasta ${MAX_REFS} punteros: para agregar otro, soltá uno.`,
  dropped: (n: number) => `<code>drop()</code> → el contador baja a <strong>${n}</strong>. El dato sigue vivo.`,
  noCompile:
    '<strong>No compila.</strong> <code>Rc&lt;T&gt;</code> no implementa <code>Send</code>, y <code>thread::spawn</code> exige que la closure sea <code>Send</code>: el compilador <strong>rechaza</strong> moverlo a otro hilo (error de trait bound, E0277).',
  moved: (n: number) =>
    `<code>Arc::clone(&amp;dato)</code> movido al hilo 2 con una closure <code>move</code>. Contador: <strong>${n}</strong>. Ahora <strong>dos hilos</strong> son dueños del mismo dato, y el contador atómico banca los clones/drops concurrentes.`,
  raceMsg:
    'Este es el motivo de fondo: el <code>+= 1</code> del contador de <strong>Rc</strong> son tres instrucciones (load/add/store). Con dos hilos se entrelazan y el conteo queda mal. <strong>Arc</strong> usa <code>fetch_add</code> atómico y por eso es seguro.',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Arc vs Rc: the reference count',
  caption: 'Cloning raises the count; dropping lowers it. At 0, the data is freed.',
  pointer: 'Pointer type',
  diagram:
    'The main thread and thread 2, each with its pointers, and in the middle the heap with the reference count and the data. Every pointer points to the same data.',
  mainThread: 'main thread',
  thread2: 'thread 2',
  notSpawned: 'not spawned',
  counter: 'count',
  atomic: 'atomic',
  notAtomic: 'NOT atomic',
  freed: 'freed',
  moveToThread: 'Move to another thread',
  mainActs: 'Main thread',
  t2Acts: 'Thread 2',
  errBody: "<strong>It doesn't compile.</strong> The compiler stops it <em>before</em> the bug can exist.",
  whyDangerous: "See why it's dangerous",
  raceHead: 'What would happen if Rc crossed threads: <code>count += 1</code> from two threads at once',
  raceDiagram:
    'Two threads run count += 1 interleaved: both read 1, both compute 2 and both write 2. The count ends at 2 instead of 3.',
  expected: 'expected',
  raceOut: (n) =>
    `It ended at <strong class="bad-t">${n}</strong> instead of <strong class="ok-t">3</strong>: when the references are dropped, the count reaches 0 <strong>too early</strong> and the data is freed while someone is still using it: <strong class="bad-t">use after free</strong>.`,
  idle: '<strong>Rc</strong> and <strong>Arc</strong> do the same thing (share ownership by counting references), but <strong>Arc uses an atomic counter</strong>. Try moving each one to another thread.',
  pickArc:
    "<strong>Arc</strong>: the count is updated with <strong>atomic operations</strong>. That's why it implements <code>Send</code> and <code>Sync</code> (as long as the data <code>T</code> does too), and can be shared between threads (at the cost of being a bit slower).",
  pickRc: '<strong>Rc</strong>: NON-atomic count: faster, but only usable <strong>within a single thread</strong>. Try moving it to another thread.',
  cloned: (kind, n) =>
    `<code>${kind}::clone(&amp;data)</code> → the count goes up to <strong>${n}</strong>. Careful: <strong>the data isn't copied</strong>, only another pointer to the same place on the heap is created.`,
  freedMsg:
    'The count reached <strong>0</strong> → <code>Drop</code> runs and <strong>the memory is freed</strong>. That is the whole mechanism: the last one out turns off the lights.',
  full: `The drawing stops at ${MAX_REFS} pointers: to add another, drop one.`,
  dropped: (n) => `<code>drop()</code> → the count goes down to <strong>${n}</strong>. The data is still alive.`,
  noCompile:
    "<strong>It doesn't compile.</strong> <code>Rc&lt;T&gt;</code> doesn't implement <code>Send</code>, and <code>thread::spawn</code> requires the closure to be <code>Send</code>: the compiler <strong>rejects</strong> moving it to another thread (a trait-bound error, E0277).",
  moved: (n) =>
    `<code>Arc::clone(&amp;data)</code> moved to thread 2 with a <code>move</code> closure. Count: <strong>${n}</strong>. Now <strong>two threads</strong> own the same data, and the atomic counter handles the concurrent clones/drops.`,
  raceMsg:
    "This is the underlying reason: <strong>Rc</strong>'s count <code>+= 1</code> is three instructions (load/add/store). With two threads they interleave and the count ends up wrong. <strong>Arc</strong> uses an atomic <code>fetch_add</code>, and that's why it's safe.",
};

type Text = typeof ES;

/**
 * Arc vs Rc dibujado: cada hilo es una columna con sus punteros, y todos
 * apuntan (flechas) al mismo dato en el heap, junto al contador de
 * referencias. Mover un Rc a otro hilo choca contra el error de Send; el
 * "por qué" es una línea de tiempo con el LOAD/ADD/STORE entrelazado de dos
 * hilos que pierde un incremento.
 */
@Component({
  selector: 'app-arc-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <div class="seg" role="group" [attr.aria-label]="t().pointer">
            <button type="button" [class.on]="kind() === 'rc'" [attr.aria-pressed]="kind() === 'rc'" (click)="setKind('rc')">Rc&lt;T&gt;</button>
            <button type="button" [class.on]="kind() === 'arc'" [attr.aria-pressed]="kind() === 'arc'" (click)="setKind('arc')">Arc&lt;T&gt;</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram">
          <defs>
            @for (m of markers; track m.id) {
              <marker [attr.id]="'arc-ar-' + m.id" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
                <path d="M0 0 L8 4 L0 8 Z" [style.fill]="m.c" />
              </marker>
            }
          </defs>

          <!-- columnas de los hilos -->
          @for (c of cols(); track c.owner) {
            <rect class="col" [class.off]="c.off" [attr.x]="c.x" [attr.y]="colTop" [attr.width]="G().colW" [attr.height]="colBot - colTop" rx="10" />
            <text class="col-t" [class.off]="c.off" [attr.x]="c.cx" [attr.y]="colTop - 8">{{ c.label }}</text>
          }

          <!-- el heap: contador y dato -->
          <g class="heap" [class.freed]="freed()">
            <rect class="heap-box" [attr.x]="heapX()" [attr.y]="heapTop" [attr.width]="G().heapW" [attr.height]="heapBot - heapTop" rx="12" />
            <text class="heap-t" [attr.x]="heapX() + 10" [attr.y]="heapTop + 15">HEAP</text>
            <text class="cnt-l" [attr.x]="G().W / 2" [attr.y]="heapTop + 36">{{ t().counter }}</text>
            @for (n of [displayCount()]; track n) {
              <text class="cnt pop" [class.zero]="n === 0" [attr.x]="G().W / 2" [attr.y]="heapTop + 74">{{ n }}</text>
            }
            <text class="kind" [class.at]="kind() === 'arc'" [attr.x]="G().W / 2" [attr.y]="heapTop + 94">
              {{ kind() === 'arc' ? t().atomic : t().notAtomic }}
            </text>
            <rect class="data" [attr.x]="heapX() + 10" [attr.y]="dataY - 18" [attr.width]="G().heapW - 20" height="36" rx="7" />
            <text class="data-t" [attr.x]="G().W / 2" [attr.y]="dataY + 5">{{ freed() ? t().freed : 'vec![1, 2, 3]' }}</text>
            @if (freed()) {
              <line class="strike pop" [attr.x1]="heapX() + 16" [attr.y1]="dataY + 12" [attr.x2]="heapX() + G().heapW - 16" [attr.y2]="dataY - 12" />
            }
          </g>

          <!-- punteros y sus flechas al dato -->
          @for (p of ptrs(); track p.id) {
            <path class="ptr-ar" [attr.d]="p.d" marker-end="url(#arc-ar-ptr)" />
            <g class="ptr pop">
              <rect [attr.x]="p.x - G().pw / 2" [attr.y]="p.y - 11" [attr.width]="G().pw" height="22" rx="5" />
              <text [attr.x]="p.x" [attr.y]="p.y + 4">{{ kindName() }} #{{ p.id }}</text>
            </g>
          }

          <!-- el intento de mover al hilo 2 -->
          @if (moveFx(); as fx) {
            <g class="move pop" [attr.data-k]="fx">
              <line [attr.x1]="cols()[0].x + G().colW" [attr.x2]="cols()[1].x - 4" [attr.y1]="moveY" [attr.y2]="moveY"
                    [attr.marker-end]="fx === 'ok' ? 'url(#arc-ar-ok)' : 'url(#arc-ar-err)'" />
              @if (fx === 'err') {
                <circle [attr.cx]="G().W / 2" [attr.cy]="moveY" r="9" />
                <path [attr.d]="xPath(G().W / 2, moveY)" />
                <text [attr.x]="G().W / 2 + 14" [attr.y]="moveY - 6">!Send</text>
              } @else {
                <text [attr.x]="G().W / 2" [attr.y]="moveY - 6" class="mid">move</text>
              }
            </g>
          }
        </svg>
      </div>

      <div class="acts">
        <div class="grp" role="group" [attr.aria-label]="t().mainActs">
          <button type="button" class="act" (click)="clone(0)" [disabled]="freed() || refsOf(0).length === 0 || full()">+ clone()</button>
          <button type="button" class="act" (click)="drop(0)" [disabled]="refsOf(0).length === 0">− drop()</button>
        </div>
        <div class="grp" role="group" [attr.aria-label]="t().t2Acts">
          <button type="button" class="act send" (click)="sendToThread()" [disabled]="freed() || refsOf(0).length === 0 || full()">{{ t().moveToThread }} →</button>
          <button type="button" class="act" (click)="drop(1)" [disabled]="refsOf(1).length === 0">− drop()</button>
        </div>
      </div>

      @if (compileError()) {
        <div class="cerror">
          <div class="ce-head">error[E0277]: <code>Rc&lt;Vec&lt;i32&gt;&gt;</code> cannot be sent between threads safely</div>
          <div class="ce-body">
            <code>the trait \`Send\` is not implemented for \`Rc&lt;Vec&lt;i32&gt;&gt;\`</code><br />
            <span [innerHTML]="t().errBody"></span>
          </div>
          @if (raceShown() === 0) {
            <button type="button" class="btn danger demo" (click)="raceDemo()">{{ t().whyDangerous }}</button>
          }
        </div>
      }

      @if (raceShown() > 0) {
        <div class="race">
          <div class="r-head" [innerHTML]="t().raceHead"></div>
          <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + rh" role="img" [attr.aria-label]="t().raceDiagram">
            <!-- los dos hilos: T1 relleno, T2 hueco (se distinguen sin color) -->
            <circle class="who t1" [attr.cx]="G().rx0 / 2" [attr.cy]="rT1" r="12" />
            <text class="who-t t1" [attr.x]="G().rx0 / 2" [attr.y]="rT1 + 4">T1</text>
            <circle class="who t2" [attr.cx]="G().rx0 / 2" [attr.cy]="rT2" r="12" />
            <text class="who-t" [attr.x]="G().rx0 / 2" [attr.y]="rT2 + 4">T2</text>
            <text class="r-cnt-l" x="2" [attr.y]="rCnt + 4">{{ t().counter }}</text>
            <line class="rail" [attr.x1]="G().rx0" [attr.x2]="G().W - 4" [attr.y1]="rCnt" [attr.y2]="rCnt" />

            @for (s of raceCols(); track s.i) {
              <!-- lectura (contador → hilo) o escritura (hilo → contador) -->
              @if (s.op !== 'ADD') {
                <line class="r-ar pop" [class.bad]="s.bad" [attr.x1]="s.cx" [attr.x2]="s.cx" [attr.y1]="s.ay1" [attr.y2]="s.ay2"
                      [attr.marker-end]="s.bad ? 'url(#arc-ar-err)' : 'url(#arc-ar-r)'" />
              }
              <g class="op pop" [class.bad]="s.bad" [class.t1]="s.th === 1">
                <rect [attr.x]="s.cx - s.w / 2" [attr.y]="s.y - 17" [attr.width]="s.w" height="34" rx="6" />
                <text class="op-t" [attr.x]="s.cx" [attr.y]="s.y - 3">{{ s.op }}</text>
                <text class="op-v" [attr.x]="s.cx" [attr.y]="s.y + 11">{{ s.val }}</text>
              </g>
              <g class="cbox pop" [class.bad]="s.bad && s.op === 'STORE'">
                <rect [attr.x]="s.cx - s.w / 2 + 4" [attr.y]="rCnt - 13" [attr.width]="s.w - 8" height="26" rx="6" />
                <text [attr.x]="s.cx" [attr.y]="rCnt + 5">{{ s.count }}</text>
              </g>
            }

            @if (raceDone()) {
              <g class="fin pop">
                <rect class="exp" [attr.x]="finX() + 8" [attr.y]="rT1 - 13" [attr.width]="G().rfw - 16" height="26" rx="6" />
                <text class="exp-t" [attr.x]="finX() + G().rfw / 2" [attr.y]="rT1 + 5">3</text>
                <text class="exp-l" [attr.x]="finX() + G().rfw / 2" [attr.y]="rT1 + 27">{{ t().expected }}</text>
                <rect class="got" [attr.x]="finX() + 8" [attr.y]="rCnt - 15" [attr.width]="G().rfw - 16" height="30" rx="6" />
                <text class="got-t" [attr.x]="finX() + G().rfw / 2" [attr.y]="rCnt + 6">2</text>
              </g>
            }
          </svg>
          @if (raceDone()) {
            <div class="r-out" [innerHTML]="t().raceOut(2)"></div>
          }
        </div>
      }

      <div class="status" [class.idle]="!msg()">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }
    .col { fill: none; stroke: var(--w-line); stroke-width: 1.5; transition: opacity 0.2s; }
    .col.off { stroke-dasharray: 5 4; opacity: 0.6; }
    .col-t { fill: var(--text); font-size: 12px; font-weight: 700; text-anchor: middle; }
    .col-t.off { fill: var(--st-idle); font-style: italic; font-weight: 400; }

    .heap-box { fill: #0f141b; stroke: var(--st-idle-line); stroke-width: 2; transition: stroke 0.3s; }
    .heap.freed .heap-box { stroke: var(--st-dead); stroke-dasharray: 6 4; }
    .heap-t { fill: var(--st-idle); font-size: 10px; font-weight: 800; letter-spacing: 2px; }
    .cnt-l { fill: var(--st-idle); font-size: 10px; font-weight: 700; text-anchor: middle; text-transform: uppercase; letter-spacing: 1px; }
    .cnt { fill: var(--text); font: 800 34px Consolas, monospace; text-anchor: middle; }
    .cnt.zero { fill: var(--st-dead-fg); }
    .kind { fill: var(--st-dead-fg); font-size: 10.5px; font-weight: 700; text-anchor: middle; }
    .kind.at { fill: var(--st-ok-fg); }
    .data { fill: var(--w-card); stroke: var(--st-act); stroke-width: 1.5; transition: stroke 0.3s; }
    .data-t { fill: var(--text); font: 700 12px Consolas, monospace; text-anchor: middle; }
    .heap.freed .data { stroke: var(--st-dead); fill: var(--st-dead-bg); }
    .heap.freed .data-t { fill: var(--st-dead-fg); }
    .strike { stroke: var(--st-dead); stroke-width: 2; }

    .ptr rect { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 1.3; }
    .ptr text { fill: var(--st-act-fg); font: 700 11px Consolas, monospace; text-anchor: middle; }
    .ptr-ar { fill: none; stroke: var(--st-act); stroke-width: 1.5; opacity: 0.75; }

    .move line { stroke-width: 2; }
    .move[data-k='ok'] line { stroke: var(--st-ok); }
    .move[data-k='err'] line { stroke: var(--st-dead); stroke-dasharray: 5 4; }
    .move circle { fill: var(--st-dead-bg); stroke: var(--st-dead); }
    .move path { stroke: var(--st-dead-fg); stroke-width: 1.8; }
    .move text { fill: var(--st-dead-fg); font: 700 11px Consolas, monospace; }
    .move text.mid { fill: var(--st-ok-fg); text-anchor: middle; }

    .pop { animation: arc-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes arc-pop { from { opacity: 0; transform: scale(0.6); } }

    .acts { display: flex; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap; margin-top: 8px; }
    .grp { display: flex; gap: 6px; flex-wrap: wrap; }
    .act { background: var(--panel-2); color: var(--text); border: 1px solid var(--border); border-radius: 7px; padding: 6px 12px; cursor: pointer; font: inherit; font-size: 0.76rem; font-weight: 600; }
    .act:hover:not(:disabled) { background: #2d3750; }
    .act:disabled { opacity: 0.35; cursor: default; }
    .act.send { font-family: inherit; }

    .cerror { margin-top: 12px; background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 10px; padding: 11px 14px; }
    .ce-head { font-family: Consolas, monospace; font-size: 0.8rem; color: var(--st-dead-fg); font-weight: 700; margin-bottom: 6px; }
    .ce-body { font-size: 0.82rem; color: var(--text); line-height: 1.6; }
    .ce-body code { font-size: 0.76rem; }
    .demo { margin-top: 9px; }

    .race { margin-top: 12px; background: var(--w-stage); border: 1px solid var(--st-dead); border-radius: 10px; padding: 11px 14px; }
    .r-head { font-size: 0.82rem; font-weight: 700; color: var(--text); margin-bottom: 6px; }
    .who { stroke: #e6edf3; stroke-width: 1.5; }
    .who.t1 { fill: #e6edf3; }
    .who.t2 { fill: none; }
    .who-t { fill: #e6edf3; font: 800 10px Consolas, monospace; text-anchor: middle; }
    .who-t.t1 { fill: #0f1419; }
    .rail { stroke: var(--w-line); stroke-dasharray: 2 4; }
    .r-cnt-l { fill: var(--st-idle); font-size: 10px; font-weight: 700; }
    .op rect { fill: var(--w-card); stroke: #e6edf3; stroke-width: 1.3; stroke-dasharray: 4 2; }
    .op.t1 rect { stroke-dasharray: none; }
    .op-t { fill: var(--text); font: 800 12px Consolas, monospace; text-anchor: middle; }
    .op-v { fill: var(--text-dim); font: 700 12px Consolas, monospace; text-anchor: middle; }
    .op.bad rect { stroke: var(--st-dead); fill: var(--st-dead-bg); }
    .op.bad .op-t, .op.bad .op-v { fill: var(--st-dead-fg); }
    .r-ar { stroke: var(--text-dim); stroke-width: 1.5; }
    .r-ar.bad { stroke: var(--st-dead); }
    .cbox rect { fill: #0f141b; stroke: var(--st-idle-line); }
    .cbox text { fill: var(--text); font: 800 14px Consolas, monospace; text-anchor: middle; }
    .cbox.bad rect { stroke: var(--st-dead); }
    .cbox.bad text { fill: var(--st-dead-fg); }
    .exp { fill: var(--st-ok-bg); stroke: var(--st-ok); stroke-dasharray: 4 3; }
    .exp-t { fill: var(--st-ok-fg); font: 800 14px Consolas, monospace; text-anchor: middle; }
    .exp-l { fill: var(--st-ok-fg); font-size: 10px; text-anchor: middle; }
    .got { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-width: 2; }
    .got-t { fill: var(--st-dead-fg); font: 800 17px Consolas, monospace; text-anchor: middle; }
    .r-out { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border); font-size: 0.82rem; line-height: 1.6; }
    .bad-t { color: var(--st-dead-fg); }
    .ok-t { color: var(--st-ok-fg); }

    /* en el celular el SVG se achica bastante: textos más grandes */
    @media (max-width: 720px) {
      .col-t { font-size: 13px; }
      .ptr text, .data-t { font-size: 12px; }
      .kind, .cnt-l, .heap-t { font-size: 11px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .col, .heap-box, .data { transition: none; }
      .pop { animation: none; }
    }
  `,
})
export class ArcDetail implements OnDestroy {
  readonly kind = signal<Kind>('rc');
  readonly refs = signal<Ref[]>([{ id: 1, owner: 0 }]);
  readonly freed = signal(false);
  /** el hilo 2 ya se lanzó: sigue siendo así aunque después suelte su último Arc */
  readonly spawned = signal(false);
  readonly compileError = signal(false);
  /** flecha del último intento de mover al hilo 2 (se borra con la acción siguiente) */
  readonly moveFx = signal<'ok' | 'err' | null>(null);
  /** cuántas instrucciones de la carrera se ven (0 = la carrera no está abierta) */
  readonly raceShown = signal(0);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  readonly h = H;
  readonly rh = RH;
  readonly colTop = COL_TOP;
  readonly colBot = COL_BOT;
  readonly heapTop = HEAP_TOP;
  readonly heapBot = HEAP_BOT;
  readonly dataY = DATA_Y;
  readonly moveY = MOVE_Y;
  readonly rT1 = R_T1;
  readonly rT2 = R_T2;
  readonly rCnt = R_CNT;
  readonly markers = [
    { id: 'ptr', c: 'var(--st-act)' },
    { id: 'ok', c: 'var(--st-ok)' },
    { id: 'err', c: 'var(--st-dead)' },
    { id: 'r', c: 'var(--text-dim)' },
  ];

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);
  private raceTimer = 0;

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    const text = m ? m(t) : t.idle;
    return this.full() ? `${text} ${t.full}` : text;
  });

  private seq = 1;

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  readonly count = computed(() => this.refs().length);
  readonly full = computed(() => this.count() >= MAX_REFS);
  readonly kindName = computed(() => (this.kind() === 'rc' ? 'Rc' : 'Arc'));
  displayCount(): number {
    return this.freed() ? 0 : this.count();
  }

  refsOf(owner: 0 | 1): Ref[] {
    return this.refs().filter((r) => r.owner === owner);
  }

  readonly heapX = computed(() => (this.G().W - this.G().heapW) / 2);

  readonly cols = computed(() => {
    const g = this.G();
    const t = this.t();
    const t2x = g.W - g.mainX - g.colW;
    return [
      { owner: 0, x: g.mainX, cx: g.mainX + g.colW / 2, label: t.mainThread, off: false },
      {
        owner: 1,
        x: t2x,
        cx: t2x + g.colW / 2,
        label: this.spawned() ? t.thread2 : `${t.thread2} (${t.notSpawned})`,
        off: !this.spawned(),
      },
    ];
  });

  /** cada puntero en la columna de su hilo, con una curva hasta el dato */
  readonly ptrs = computed(() => {
    const g = this.G();
    const cols = this.cols();
    const hx = this.heapX();
    const k = [0, 0];
    return this.refs().map((r) => {
      const i = k[r.owner]++;
      const c = cols[r.owner];
      const y = PTR_Y0 + i * PTR_DY;
      const s = r.owner === 0 ? 1 : -1;
      const sx = c.cx + (s * g.pw) / 2;
      const ex = r.owner === 0 ? hx + 6 : hx + g.heapW - 6;
      const ey = DATA_Y + (i - 2) * 3;
      return { id: r.id, x: c.cx, y, d: `M ${sx} ${y} C ${sx + s * 40} ${y}, ${ex - s * 40} ${ey}, ${ex} ${ey}` };
    });
  });

  xPath(x: number, y: number): string {
    return `M${x - 3.5} ${y - 3.5} L${x + 3.5} ${y + 3.5} M${x + 3.5} ${y - 3.5} L${x - 3.5} ${y + 3.5}`;
  }

  /** las instrucciones ya mostradas de la carrera, en columnas de tiempo */
  readonly raceCols = computed(() => {
    const g = this.G();
    const cw = (g.W - 4 - g.rx0 - g.rfw) / RACE.length;
    return RACE.slice(0, this.raceShown()).map((s, i) => {
      const cx = g.rx0 + (i + 0.5) * cw;
      const y = s.th === 1 ? R_T1 : R_T2;
      const up = s.th === 1; // T1 está arriba del contador
      const nearOp = y + (up ? 19 : -19);
      const nearCnt = R_CNT + (up ? -15 : 15);
      const read = s.op === 'LOAD';
      return { ...s, i, cx, y, w: cw - 8, ay1: read ? nearCnt : nearOp, ay2: read ? nearOp : nearCnt };
    });
  });
  readonly raceDone = computed(() => this.raceShown() >= RACE.length);
  readonly finX = computed(() => this.G().W - 4 - this.G().rfw);

  setKind(k: Kind): void {
    if (this.kind() === k) return;
    this.kind.set(k);
    this.reset();
    this.msg.set((t) => (k === 'arc' ? t.pickArc : t.pickRc));
  }

  clone(owner: 0 | 1): void {
    if (this.freed() || this.full()) return;
    this.moveFx.set(null);
    this.seq++;
    this.refs.update((rs) => [...rs, { id: this.seq, owner }]);
    const kind = this.kindName();
    const n = this.count();
    this.msg.set((t) => t.cloned(kind, n));
  }

  drop(owner: 0 | 1): void {
    const mine = this.refsOf(owner);
    if (mine.length === 0) return;
    this.moveFx.set(null);
    const victim = mine[mine.length - 1];
    this.refs.update((rs) => rs.filter((r) => r.id !== victim.id));
    if (this.count() === 0) {
      this.freed.set(true);
      this.msg.set((t) => t.freedMsg);
    } else {
      const n = this.count();
      this.msg.set((t) => t.dropped(n));
    }
  }

  sendToThread(): void {
    if (this.full()) return;
    if (this.kind() === 'rc') {
      this.moveFx.set('err');
      this.compileError.set(true);
      this.msg.set((t) => t.noCompile);
      return;
    }
    this.moveFx.set('ok');
    this.spawned.set(true);
    this.seq++;
    this.refs.update((rs) => [...rs, { id: this.seq, owner: 1 }]);
    const n = this.count();
    this.msg.set((t) => t.moved(n));
  }

  /** el lost update sobre el contador no atómico, instrucción por instrucción */
  raceDemo(): void {
    clearTimeout(this.raceTimer);
    this.msg.set((t) => t.raceMsg);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.raceShown.set(RACE.length);
      return;
    }
    this.raceShown.set(1);
    const step = () => {
      if (this.raceShown() >= RACE.length) return;
      this.raceShown.update((n) => n + 1);
      this.raceTimer = window.setTimeout(step, RACE_MS);
    };
    this.raceTimer = window.setTimeout(step, RACE_MS);
  }

  reset(): void {
    clearTimeout(this.raceTimer);
    this.refs.set([{ id: 1, owner: 0 }]);
    this.freed.set(false);
    this.spawned.set(false);
    this.compileError.set(false);
    this.moveFx.set(null);
    this.raceShown.set(0);
    this.msg.set(null);
    this.seq = 1;
  }

  ngOnDestroy(): void {
    clearTimeout(this.raceTimer);
    this.mq.removeEventListener('change', this.onMq);
  }
}
