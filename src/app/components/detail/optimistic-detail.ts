import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

type Lane = 'A' | 'B';

/* el escenario de cada modo, como figuras de una línea de tiempo (un paso
   por columna). Cada figura aparece en el paso indicado y queda. */
interface Bar {
  lane: Lane;
  s: number; // primer paso
  e: number; // último paso
  kind: 'work' | 'wait';
  endAs?: 'ok' | 'wasted'; // en qué se convierte al llegar a endAt
  endAt?: number;
}
interface Arrow {
  lane: Lane;
  at: number;
  dir: 'read' | 'commit' | 'reject';
  v?: number; // versión leída
}
interface Ver {
  s: number;
  v: number;
}
interface Lock {
  lane: Lane;
  s: number;
  e: number;
}
interface Scenario {
  vers: Ver[];
  bars: Bar[];
  arrows: Arrow[];
  locks: Lock[];
}

const OPTIMISTIC: Scenario = {
  vers: [{ s: 0, v: 1 }, { s: 4, v: 2 }, { s: 7, v: 3 }],
  bars: [
    { lane: 'A', s: 1, e: 4, kind: 'work', endAs: 'ok', endAt: 4 },
    { lane: 'B', s: 2, e: 5, kind: 'work', endAs: 'wasted', endAt: 5 },
    { lane: 'B', s: 6, e: 7, kind: 'work', endAs: 'ok', endAt: 7 },
  ],
  arrows: [
    { lane: 'A', at: 1, dir: 'read', v: 1 },
    { lane: 'B', at: 2, dir: 'read', v: 1 },
    { lane: 'A', at: 4, dir: 'commit' },
    { lane: 'B', at: 5, dir: 'reject' },
    { lane: 'B', at: 6, dir: 'read', v: 2 },
    { lane: 'B', at: 7, dir: 'commit' },
  ],
  locks: [],
};

const PESSIMISTIC: Scenario = {
  vers: [{ s: 0, v: 1 }, { s: 4, v: 2 }, { s: 7, v: 3 }],
  bars: [
    { lane: 'A', s: 1, e: 4, kind: 'work', endAs: 'ok', endAt: 4 },
    { lane: 'B', s: 2, e: 4, kind: 'wait' },
    { lane: 'B', s: 5, e: 7, kind: 'work', endAs: 'ok', endAt: 7 },
  ],
  arrows: [
    { lane: 'A', at: 2, dir: 'read', v: 1 },
    { lane: 'A', at: 4, dir: 'commit' },
    { lane: 'B', at: 6, dir: 'read', v: 2 },
    { lane: 'B', at: 7, dir: 'commit' },
  ],
  locks: [
    { lane: 'A', s: 1, e: 4 },
    { lane: 'B', s: 5, e: 7 },
  ],
};

const STEPS = 8;

/* geometría: una columna por paso; en el celular, columnas más angostas */
interface Geo {
  W: number;
  x0: number;
  cw: number;
}
const WIDE: Geo = { W: 640, x0: 76, cw: 69 };
const NARROW: Geo = { W: 420, x0: 44, cw: 46 };
const NARROW_MQ = '(max-width: 720px)';
const H = 216;
const LANE_Y: Record<Lane, number> = { A: 40, B: 176 };
const DATA_Y = 108;
const BAR_H = 16;
const VER_H = 26;

const ES = {
  title: 'Optimista vs pesimista: dos clientes, un dato',
  caption: 'Los dos leen lo mismo y los dos quieren escribir. ¿Qué pasa?',
  control: 'Control de concurrencia',
  optimistic: 'Optimista',
  withLocks: 'Con locks',
  diagram:
    'Línea de tiempo con dos clientes y el dato compartido: lecturas y commits como flechas, el trabajo de cada cliente como barras.',
  data: 'dato',
  lgWork: 'trabaja',
  lgOk: 'commiteado',
  lgWasted: 'trabajo descartado',
  lgWait: 'bloqueado',
  lgLock: 'tiene el lock',
  lgArrow: 'lee / escribe',
  wasted: 'trabajo descartado',
  blocked: 'tiempo bloqueado',
  steps: (n: number) => `${n} ${n === 1 ? 'paso' : 'pasos'}`,
  intro: 'Tocá Reproducir. Escenario clásico: dos clientes leen el mismo dato y los dos quieren modificarlo.',
  outroPess:
    '<strong>Cuándo conviene</strong>: el pesimista, cuando hay <strong>muchas escrituras sobre los mismos datos</strong>: abortar y rehacer sería carísimo.',
  outroOpt:
    '<strong>Cuándo conviene</strong>: el optimista, cuando hay <strong>muchas más consultas que modificaciones</strong>: los conflictos son raros y casi nunca se paga rehacer. Es el modelo de Git/GitHub.',
  opt: [
    'El dato está en <strong>v1</strong>. En el modelo <strong>optimista</strong> se asume que los conflictos son raros: <strong>nadie toma locks</strong>.',
    '<strong>A lee</strong> el dato y anota que leyó la <strong>v1</strong>. No bloquea nada.',
    '<strong>B lee el mismo dato</strong>, también en v1. El conflicto ya está latente… y nadie se enteró.',
    'Los dos modifican <strong>su copia local</strong> a la vez: cero bloqueos, paralelismo total.',
    '<strong>A commitea</strong>: el dato sigue en la versión que leyó (v1), así que se aplica y pasa a <strong>v2</strong>.',
    '<strong>B intenta commitear</strong>: leyó v1, pero el dato ya está en v2. <strong>Conflicto: B aborta</strong> y todo su trabajo se descarta.',
    'B <strong>reintenta desde cero</strong>: vuelve a leer, ahora la v2, y rehace su trabajo.',
    'Ahora la versión coincide: B commitea y el dato pasa a <strong>v3</strong>. Sin deadlocks, muy paralelo; pero rehacer es caro con mucha carga.',
  ],
  pess: [
    'Mismo escenario con <strong>locks (2PL)</strong>: antes de tocar el dato hay que tomar el lock.',
    '<strong>A toma el lock</strong>: ahora es el único que puede tocar el dato.',
    'A lee la v1. <strong>B pide el lock y se bloquea</strong>: espera sin hacer nada útil. Ese es el costo, y también la garantía.',
    'A trabaja tranquilo: nadie puede ver un estado intermedio.',
    'A commitea y el dato pasa a <strong>v2</strong>. En <em>strict</em> 2PL el lock se suelta recién ahora.',
    'A suelta el lock y <strong>B despierta</strong> con él. Ni conflicto ni trabajo tirado: B esperó su turno.',
    'B lee el valor <strong>ya actualizado</strong> (v2): nunca ve un dato viejo.',
    'B commitea y el dato pasa a <strong>v3</strong>. Cero trabajo descartado, pero B estuvo bloqueado; y con locks cruzados puede haber <strong>deadlock</strong>.',
  ],
};

const EN: typeof ES = {
  title: 'Optimistic vs pessimistic: two clients, one piece of data',
  caption: 'Both read the same thing and both want to write. What happens?',
  control: 'Concurrency control',
  optimistic: 'Optimistic',
  withLocks: 'With locks',
  diagram:
    'Timeline with two clients and the shared data: reads and commits as arrows, each client’s work as bars.',
  data: 'data',
  lgWork: 'working',
  lgOk: 'committed',
  lgWasted: 'discarded work',
  lgWait: 'blocked',
  lgLock: 'holds the lock',
  lgArrow: 'reads / writes',
  wasted: 'discarded work',
  blocked: 'time blocked',
  steps: (n) => `${n} ${n === 1 ? 'step' : 'steps'}`,
  intro: 'Press Play. Classic scenario: two clients read the same data and both want to modify it.',
  outroPess:
    '<strong>When it fits</strong>: pessimistic, when there are <strong>many writes to the same data</strong>: aborting and redoing would be very expensive.',
  outroOpt:
    '<strong>When it fits</strong>: optimistic, when there are <strong>far more queries than modifications</strong>: conflicts are rare and redoing is almost never paid. It’s the Git/GitHub model.',
  opt: [
    'The data is at <strong>v1</strong>. The <strong>optimistic</strong> model assumes conflicts are rare: <strong>nobody takes locks</strong>.',
    '<strong>A reads</strong> the data and notes it read <strong>v1</strong>. It locks nothing.',
    '<strong>B reads the same data</strong>, also at v1. The conflict is already latent… and nobody noticed.',
    'Both modify <strong>their local copy</strong> at once: zero blocking, full parallelism.',
    '<strong>A commits</strong>: the data is still at the version it read (v1), so the change applies and it moves to <strong>v2</strong>.',
    '<strong>B tries to commit</strong>: it read v1, but the data is already at v2. <strong>Conflict: B aborts</strong> and all its work is thrown away.',
    'B <strong>retries from scratch</strong>: it reads again, now v2, and redoes its work.',
    'Now the version matches: B commits and the data moves to <strong>v3</strong>. Deadlock-free and very parallel; but redoing is expensive under heavy load.',
  ],
  pess: [
    'Same scenario with <strong>locks (2PL)</strong>: before touching the data you have to take the lock.',
    '<strong>A takes the lock</strong>: it is now the only one that can touch the data.',
    'A reads v1. <strong>B asks for the lock and blocks</strong>: it waits doing nothing useful. That is the cost, and also the guarantee.',
    'A works undisturbed: nobody can see an intermediate state.',
    'A commits and the data moves to <strong>v2</strong>. In <em>strict</em> 2PL the lock is released only now.',
    'A releases the lock and <strong>B wakes up</strong> holding it. No conflict, no wasted work: B waited its turn.',
    'B reads the <strong>already updated</strong> value (v2): it never sees stale data.',
    'B commits and the data moves to <strong>v3</strong>. Zero discarded work, but B was blocked; and crossed locks can lead to <strong>deadlock</strong>.',
  ],
};

/**
 * Control de concurrencia como línea de tiempo: arriba el cliente A, abajo
 * el B y en el medio el dato con sus versiones. Las lecturas y commits son
 * flechas; el trabajo, barras que terminan verdes (commit) o rayadas en rojo
 * (abortado). Optimista: sin locks, verifica al commitear y el perdedor
 * rehace. Pesimista (2PL): el lock se ve como una tira sobre quien lo tiene
 * y el otro espera (barra punteada).
 */
@Component({
  selector: 'app-optimistic-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
          <div class="seg" role="group" [attr.aria-label]="t().control">
            <button type="button" [class.on]="!pess()" [attr.aria-pressed]="!pess()" (click)="setPess(false)">{{ t().optimistic }}</button>
            <button type="button" [class.on]="pess()" [attr.aria-pressed]="pess()" (click)="setPess(true)">{{ t().withLocks }}</button>
          </div>
        </div>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram">
          <defs>
            <pattern id="opt-waste" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--st-dead-bg)" />
              <rect width="3" height="6" fill="var(--st-dead)" opacity="0.55" />
            </pattern>
            @for (m of markers; track m.id) {
              <marker [attr.id]="'opt-ar-' + m.id" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
                <path d="M0 0 L8 4 L0 8 Z" [style.fill]="m.c" />
              </marker>
            }
          </defs>

          <!-- carriles -->
          @for (ln of lanes; track ln.id) {
            <line class="rail" [attr.x1]="G().x0" [attr.x2]="G().x0 + 8 * G().cw" [attr.y1]="ln.y" [attr.y2]="ln.y" />
            <circle class="who" [attr.cx]="G().x0 / 2" [attr.cy]="ln.y" r="13" />
            <text class="who-t" [attr.x]="G().x0 / 2" [attr.y]="ln.y + 4">{{ ln.id }}</text>
          }
          <text class="lane-t" [attr.x]="G().x0 / 2" [attr.y]="dataY + 4">{{ t().data }}</text>

          <!-- columna del paso actual -->
          @if (cur() >= 0) {
            <rect class="now" [attr.x]="colX(cur())" y="12" [attr.width]="G().cw" [attr.height]="h - 24" rx="6" />
          }

          <!-- versiones del dato -->
          @for (v of vers(); track v.v) {
            <g class="ver pop" [class.cur]="v.last">
              <rect [attr.x]="v.x + 3" [attr.y]="dataY - verH / 2" [attr.width]="v.w - 6" [attr.height]="verH" rx="6" />
              <text [attr.x]="v.x + v.w / 2" [attr.y]="dataY + 5">v{{ v.v }}</text>
            </g>
          }

          <!-- locks: tira sobre el carril de quien lo tiene -->
          @for (l of locks(); track $index) {
            <g class="lk pop">
              <rect class="strip" [attr.x]="l.x + 3" [attr.y]="l.y" [attr.width]="l.w - 6" [style.width.px]="l.w - 6" height="4" rx="2" />
              <g [attr.transform]="'translate(' + (l.x + 10) + ',' + (l.y + 2) + ')'">
                <path d="M-3.5 -1 v-3 a3.5 3.5 0 0 1 7 0 v3" />
                <rect x="-5.5" y="-1" width="11" height="8" rx="1.5" />
              </g>
            </g>
          }

          <!-- trabajo de cada cliente -->
          @for (b of bars(); track $index) {
            <rect class="bar pop" [attr.data-k]="b.k" [attr.x]="b.x + 3" [attr.y]="b.y - barH / 2"
                  [attr.width]="b.w - 6" [style.width.px]="b.w - 6" [attr.height]="barH" rx="4" />
          }

          <!-- lecturas y commits -->
          @for (a of arrows(); track $index) {
            <g class="ar pop" [attr.data-d]="a.dir">
              <line [attr.x1]="a.x" [attr.y1]="a.y1" [attr.x2]="a.x" [attr.y2]="a.y2" [attr.marker-end]="'url(#opt-ar-' + a.dir + ')'" />
              @if (a.v) {
                <text class="ar-v" [attr.x]="a.x + 6" [attr.y]="(a.y1 + a.y2) / 2 + 4">v{{ a.v }}</text>
              }
              @if (a.dir === 'reject') {
                <g class="x" [attr.transform]="'translate(' + a.x + ',' + (a.y1 + a.y2) / 2 + ')'">
                  <circle r="8" />
                  <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" />
                </g>
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw work"></i>{{ t().lgWork }}</span>
          <span><i class="sw ok"></i>{{ t().lgOk }}</span>
          <span><i class="sw waste"></i>{{ t().lgWasted }}</span>
          <span><i class="sw wait"></i>{{ t().lgWait }}</span>
          <span><i class="sw lock"></i>{{ t().lgLock }}</span>
          <span><i class="sw arr">↕</i>{{ t().lgArrow }}</span>
        </div>
      </div>

      <div class="mets">
        <div class="stat" [class.bad]="wastedSteps() > 0">
          <div class="s-k">{{ t().wasted }}</div><div class="s-v">{{ t().steps(wastedSteps()) }}</div>
        </div>
        <div class="stat" [class.warn]="blockedSteps() > 0">
          <div class="s-k">{{ t().blocked }}</div><div class="s-v">{{ t().steps(blockedSteps()) }}</div>
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }
    .rail { stroke: var(--w-line); stroke-dasharray: 2 4; }
    .who { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; }
    .who-t { fill: #e6edf3; font-size: 12px; font-weight: 800; text-anchor: middle; }
    .lane-t { fill: var(--text-dim); font-size: 10px; font-weight: 700; text-anchor: middle; }
    .now { fill: #ffffff; opacity: 0.04; }

    .ver rect { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1.5; }
    .ver text { fill: var(--text-dim); font: 800 13px Consolas, monospace; text-anchor: middle; }
    .ver.cur rect { stroke: #e6edf3; }
    .ver.cur text { fill: var(--text); }

    .strip { fill: var(--st-act); transition: width 0.35s ease; }
    .lk path, .lk g rect { fill: var(--w-stage); stroke: var(--st-act); stroke-width: 1.4; }

    .bar { transition: width 0.35s ease, fill 0.25s, stroke 0.25s; stroke-width: 1.5; }
    .bar[data-k='work'] { fill: var(--st-act-bg); stroke: var(--st-act); }
    .bar[data-k='ok'] { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .bar[data-k='wasted'] { fill: url(#opt-waste); stroke: var(--st-dead); }
    .bar[data-k='wait'] { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }

    .ar line { stroke-width: 2; }
    .ar[data-d='read'] line { stroke: var(--text-dim); }
    .ar[data-d='commit'] line { stroke: var(--st-ok); }
    .ar[data-d='reject'] line { stroke: var(--st-dead); stroke-dasharray: 4 3; }
    .ar-v { fill: var(--text-dim); font: 700 10px Consolas, monospace; }
    .x circle { fill: var(--st-dead-bg); stroke: var(--st-dead); }
    .x path { stroke: var(--st-dead-fg); stroke-width: 1.8; }

    .pop { animation: opt-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes opt-pop { from { opacity: 0; transform: scale(0.6); } }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 20px; height: 9px; border: 1.5px solid; border-radius: 3px; font-style: normal; }
    .sw.work { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .sw.waste { border-color: var(--st-dead); background: repeating-linear-gradient(45deg, var(--st-dead-bg) 0 3px, #7a2b2e 3px 5px); }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.lock { height: 4px; border: none; background: var(--st-act); }
    .sw.arr { width: auto; height: auto; border: none; color: var(--text-dim); font-weight: 800; }

    .mets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .mets .stat { flex: 1; min-width: 130px; }
    .s-v { font: 800 1.05rem Consolas, monospace; color: var(--text); }
    .stat.bad { border-color: var(--st-dead); }
    .stat.bad .s-v { color: var(--st-dead-fg); }
    .stat.warn { border-color: var(--st-wait); }
    .stat.warn .s-v { color: var(--st-wait-fg); }

    /* en el celular el SVG se achica bastante: textos más grandes */
    @media (max-width: 720px) {
      .ver text { font-size: 15px; }
      .ar-v { font-size: 13px; }
      .lane-t { font-size: 12px; }
      .who-t { font-size: 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .bar, .strip { transition: none; }
      .pop { animation: none; }
    }
  `,
})
export class OptimisticDetail extends SteppedAnim implements OnDestroy {
  readonly pess = signal(false);
  readonly t = injectText(ES, EN);

  readonly steps = STEPS;
  readonly h = H;
  readonly dataY = DATA_Y;
  readonly barH = BAR_H;
  readonly verH = VER_H;
  readonly markers = [
    { id: 'read', c: 'var(--text-dim)' },
    { id: 'commit', c: 'var(--st-ok)' },
    { id: 'reject', c: 'var(--st-dead)' },
  ];
  readonly lanes = [
    { id: 'A' as Lane, y: LANE_Y.A },
    { id: 'B' as Lane, y: LANE_Y.B },
  ];

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly sc = computed<Scenario>(() => (this.pess() ? PESSIMISTIC : OPTIMISTIC));

  /** paso que se muestra: -1 antes de arrancar (solo la v1), el último al terminar */
  readonly cur = computed(() => {
    if (this.finished()) return STEPS - 1;
    return this.index();
  });
  private readonly shown = computed(() => Math.max(this.cur(), 0));

  constructor() {
    super();
    this.mq.addEventListener('change', this.onMq);
  }

  protected stepCount(): number {
    return STEPS;
  }
  protected override stepTravel(_i: number): number {
    return 450;
  }
  protected override stepDwell(_i: number): number {
    return 3400;
  }

  colX(i: number): number {
    return this.G().x0 + i * this.G().cw;
  }

  readonly vers = computed(() => {
    const k = this.shown();
    const vs = this.sc().vers.filter((v) => v.s <= k);
    return vs.map((v, j) => {
      const end = j + 1 < vs.length ? vs[j + 1].s : STEPS;
      return { v: v.v, x: this.colX(v.s), w: (end - v.s) * this.G().cw, last: j === vs.length - 1 };
    });
  });

  readonly locks = computed(() => {
    const k = this.cur();
    return this.sc()
      .locks.filter((l) => l.s <= k)
      .map((l) => ({
        x: this.colX(l.s),
        w: (Math.min(l.e, k) - l.s + 1) * this.G().cw,
        y: LANE_Y[l.lane] - BAR_H / 2 - 8,
      }));
  });

  readonly bars = computed(() => {
    const k = this.cur();
    return this.sc()
      .bars.filter((b) => b.s <= k)
      .map((b) => ({
        x: this.colX(b.s),
        w: (Math.min(b.e, k) - b.s + 1) * this.G().cw,
        y: LANE_Y[b.lane],
        k: b.endAs && b.endAt !== undefined && k >= b.endAt ? b.endAs : b.kind,
      }));
  });

  readonly arrows = computed(() => {
    const k = this.cur();
    return this.sc()
      .arrows.filter((a) => a.at <= k)
      .map((a) => {
        const laneY = LANE_Y[a.lane];
        const up = a.lane === 'A'; // A está arriba del dato
        const nearLane = laneY + (up ? 1 : -1) * (BAR_H / 2 + 3);
        const nearData = DATA_Y + (up ? -1 : 1) * (VER_H / 2 + 3);
        const toLane = a.dir === 'read';
        return {
          dir: a.dir,
          v: a.v,
          x: this.colX(a.at) + this.G().cw / 2,
          y1: toLane ? nearData : nearLane,
          y2: toLane ? nearLane : nearData,
        };
      });
  });

  readonly wastedSteps = computed(() => {
    const k = this.cur();
    return this.sc()
      .bars.filter((b) => b.endAs === 'wasted' && b.endAt !== undefined && k >= b.endAt)
      .reduce((n, b) => n + (b.e - b.s + 1), 0);
  });

  readonly blockedSteps = computed(() => {
    const k = this.cur();
    return this.sc()
      .bars.filter((b) => b.kind === 'wait' && b.s <= k)
      .reduce((n, b) => n + (Math.min(b.e, k) - b.s + 1), 0);
  });

  setPess(v: boolean): void {
    if (this.pess() === v) return;
    this.pess.set(v);
    this.reset();
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return this.pess() ? t.outroPess : t.outroOpt;
    const i = this.index();
    if (i < 0) return t.intro;
    return (this.pess() ? t.pess : t.opt)[i];
  });

  ngOnDestroy(): void {
    this.destroy();
    this.mq.removeEventListener('change', this.onMq);
  }
}
