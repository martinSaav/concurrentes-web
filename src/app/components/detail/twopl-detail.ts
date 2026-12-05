import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

interface Op {
  label: string;
  locks: number; // locks retenidos DESPUÉS de esta operación
  phase: 'grow' | 'peak' | 'shrink' | 'commit';
}

const PLAIN: Op[] = [
  { label: 'begin', locks: 0, phase: 'grow' },
  { label: 'lock(A)', locks: 1, phase: 'grow' },
  { label: 'read A', locks: 1, phase: 'grow' },
  { label: 'lock(B)', locks: 2, phase: 'grow' },
  { label: 'write B', locks: 2, phase: 'grow' },
  { label: 'lock(C)', locks: 3, phase: 'peak' },
  { label: 'write C', locks: 3, phase: 'peak' },
  { label: 'unlock(C)', locks: 2, phase: 'shrink' },
  { label: 'unlock(B)', locks: 1, phase: 'shrink' },
  { label: 'commit', locks: 1, phase: 'commit' },
  { label: 'unlock(A)', locks: 0, phase: 'shrink' },
];

const STRICT: Op[] = [
  { label: 'begin', locks: 0, phase: 'grow' },
  { label: 'lock(A)', locks: 1, phase: 'grow' },
  { label: 'read A', locks: 1, phase: 'grow' },
  { label: 'lock(B)', locks: 2, phase: 'grow' },
  { label: 'write B', locks: 2, phase: 'grow' },
  { label: 'lock(C)', locks: 3, phase: 'peak' },
  { label: 'write C', locks: 3, phase: 'peak' },
  { label: 'commit', locks: 3, phase: 'commit' },
  { label: 'unlock ×3', locks: 0, phase: 'shrink' },
];

const ES = {
  title: 'Two-Phase Locking: expansión y contracción',
  caption: 'Primero se toman TODOS los locks; después se liberan. Nunca al revés.',
  variant: 'Variante',
  grow: '1 · EXPANSIÓN: SOLO ADQUIRIR',
  shrink: '2 · CONTRACCIÓN: SOLO LIBERAR',
  intro: 'Tocá Reproducir. Mirá la curva: sube mientras adquiere locks, y una vez que empieza a bajar <strong>ya no puede volver a subir</strong>.',
  outroStrict:
    '<strong>Strict 2PL</strong>: la contracción ocurre <strong>después del commit</strong>. Evita dirty reads y abortos en cascada, pero retiene los locks más tiempo → menos concurrencia. Es lo que usan la mayoría de las bases de datos reales.',
  outroPlain:
    '<strong>2PL clásico</strong>: garantiza <em>serializabilidad</em> — el resultado equivale a alguna ejecución secuencial. Pero puede haber <strong>deadlocks</strong> (dos transacciones pidiendo locks cruzados) y dirty reads si alguien lee lo liberado antes del commit.',
  /** un texto por operación de PLAIN */
  plain: [
    'Arranca la transacción, sin locks tomados.',
    '<strong>Fase de expansión</strong>: se toma el lock de A. En esta fase <strong>solo se pueden adquirir</strong> locks.',
    'Lee A. Sigue en expansión: podría tomar más locks.',
    'Toma también el lock de B. Ya retiene 2.',
    'Escribe B. Nadie más puede tocar A ni B.',
    '<strong>LOCKED POINT</strong>: el momento de máximo bloqueo. Es el pico de la curva y el punto donde la transacción queda "serializada" respecto de las demás.',
    'Escribe C con los 3 locks en la mano.',
    '<strong>Fase de contracción</strong>: empieza a liberar. A partir de acá <strong>NO puede tomar ningún lock nuevo</strong> — si lo hiciera, se rompería la serializabilidad.',
    'Libera B. Otra transacción ya puede tomarlo… <strong>aunque esta todavía no commiteó</strong>.',
    'Commit con locks ya liberados: si ahora la transacción abortara, otra pudo haber leído datos que se van a deshacer (<strong>dirty read</strong> → aborto en cascada).',
    'Libera el último lock. Transacción terminada.',
  ],
  /** un texto por operación de STRICT */
  strict: [
    'Arranca la transacción, sin locks tomados.',
    '<strong>Fase de expansión</strong>: se toma el lock de A.',
    'Lee A.',
    'Toma el lock de B.',
    'Escribe B.',
    '<strong>LOCKED POINT</strong>: máximo bloqueo.',
    'Escribe C. Retiene los 3 locks.',
    '<strong>Strict 2PL</strong>: commitea <strong>todavía con todos los locks tomados</strong>. Nadie pudo leer datos intermedios.',
    'Recién <strong>después del commit</strong> libera todo, de golpe. Por eso no hay dirty reads ni abortos en cascada — a costa de retener los locks más tiempo (menos concurrencia).',
  ],
};

const EN: typeof ES = {
  title: 'Two-Phase Locking: growing and shrinking',
  caption: 'First ALL the locks are taken; then they are released. Never the other way around.',
  variant: 'Variant',
  grow: '1 · GROWING: ACQUIRE ONLY',
  shrink: '2 · SHRINKING: RELEASE ONLY',
  intro: "Press Play. Watch the curve: it rises while locks are acquired, and once it starts going down <strong>it can't go back up</strong>.",
  outroStrict:
    '<strong>Strict 2PL</strong>: shrinking happens <strong>after the commit</strong>. It avoids dirty reads and cascading aborts, but holds the locks longer → less concurrency. It is what most real databases use.',
  outroPlain:
    '<strong>Classic 2PL</strong>: it guarantees <em>serializability</em> — the result is equivalent to some sequential execution. But there can be <strong>deadlocks</strong> (two transactions requesting crossed locks) and dirty reads if someone reads what was released before the commit.',
  plain: [
    'The transaction starts, with no locks held.',
    '<strong>Growing phase</strong>: the lock on A is taken. In this phase locks can <strong>only be acquired</strong>.',
    'Reads A. Still growing: it could take more locks.',
    'Also takes the lock on B. It now holds 2.',
    'Writes B. Nobody else can touch A or B.',
    '<strong>LOCKED POINT</strong>: the moment of maximum locking. It is the peak of the curve and the point where the transaction is "serialized" with respect to the others.',
    'Writes C with all 3 locks in hand.',
    "<strong>Shrinking phase</strong>: it starts releasing. From here on it <strong>CAN'T take any new lock</strong> — if it did, serializability would break.",
    "Releases B. Another transaction can take it now… <strong>even though this one hasn't committed yet</strong>.",
    'Commit with locks already released: if the transaction aborted now, another one may have read data that is going to be undone (<strong>dirty read</strong> → cascading abort).',
    'Releases the last lock. Transaction done.',
  ],
  strict: [
    'The transaction starts, with no locks held.',
    '<strong>Growing phase</strong>: the lock on A is taken.',
    'Reads A.',
    'Takes the lock on B.',
    'Writes B.',
    '<strong>LOCKED POINT</strong>: maximum locking.',
    'Writes C. It holds all 3 locks.',
    '<strong>Strict 2PL</strong>: it commits <strong>still holding every lock</strong>. Nobody could read intermediate data.',
    'Only <strong>after the commit</strong> does it release everything, all at once. That is why there are no dirty reads or cascading aborts — at the cost of holding the locks longer (less concurrency).',
  ],
};

/**
 * Two-phase locking: la curva de locks retenidos a lo largo de la
 * transacción, con el locked point y la comparación 2PL vs strict 2PL.
 */
@Component({
  selector: 'app-twopl-detail',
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
          <div class="seg" role="group" [attr.aria-label]="t().variant">
            <button type="button" [class.on]="!strict()" [attr.aria-pressed]="!strict()" (click)="setStrict(false)">2PL</button>
            <button type="button" [class.on]="strict()" [attr.aria-pressed]="strict()" (click)="setStrict(true)">strict 2PL</button>
          </div>
        </div>
      </div>

      <div class="chart">
        <!-- el SVG se estira (preserveAspectRatio none) así que solo lleva trazos;
             textos y el punto van en HTML posicionado en %, para no deformarse -->
        <div class="plot">
          <svg viewBox="0 0 100 46" preserveAspectRatio="none">
            @for (l of [0, 1, 2, 3]; track l) {
              <line x1="7" [attr.y1]="yFor(l)" x2="99" [attr.y2]="yFor(l)" class="grid" />
            }
            <path [attr.d]="areaPath()" class="area" />
            <path [attr.d]="linePath()" class="line" />
            @if (cur() >= 0) {
              <line [attr.x1]="xFor(cur())" y1="2" [attr.x2]="xFor(cur())" y2="38" class="cursor" />
            }
          </svg>
          @if (cur() >= 0) {
            <span class="pt" [style.left.%]="xFor(cur())" [style.top.%]="pctY(yFor(ops()[cur()].locks))"></span>
          }
          @if (peakIdx() >= 0) {
            <span class="peak-t" [style.left.%]="xFor(peakIdx())" [style.top.%]="pctY(yFor(3)) - 8">locked point</span>
          }
          @for (l of [0, 1, 2, 3]; track l) {
            <span class="ax" [style.top.%]="pctY(yFor(l))">{{ l }}</span>
          }
          <span class="ax-title">locks</span>
        </div>

        <!-- etiquetas de operaciones -->
        <div class="oplabels">
          @for (o of ops(); track $index; let i = $index) {
            <button type="button" class="op" [class.now]="cur() === i" [class.past]="cur() > i"
                    [class.commit]="o.phase === 'commit'" (click)="jump(i)">{{ o.label }}</button>
          }
        </div>
      </div>

      <div class="phases legend">
        <span class="chip" [class.act]="phase() === 'grow'">{{ t().grow }}</span>
        <span class="chip" [class.act]="phase() === 'peak'">LOCKED POINT</span>
        <span class="chip" [class.act]="phase() === 'shrink'">{{ t().shrink }}</span>
      </div>

      <app-step-footer [anim]="this" [total]="ops().length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .chart { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px; }
    .plot { position: relative; height: 190px; }
    svg { width: 100%; height: 100%; display: block; }
    .pt { position: absolute; width: 11px; height: 11px; border-radius: 50%; background: var(--st-act); border: 2px solid var(--w-stage); transform: translate(-50%, -50%); }
    .peak-t { position: absolute; transform: translate(-50%, -100%); color: #e6edf3; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
    .ax { position: absolute; left: 2%; transform: translateY(-50%); color: var(--st-idle); font-size: 0.66rem; font-family: Consolas, monospace; }
    .ax-title { position: absolute; left: 0; top: 0; color: var(--st-idle); font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; }
    .grid { stroke: #232b3e; stroke-width: 0.3; vector-effect: non-scaling-stroke; }
    .area { fill: rgba(195, 204, 214, 0.08); }
    .line { fill: none; stroke: #c3ccd6; stroke-width: 2; vector-effect: non-scaling-stroke; }
    .cursor { stroke: var(--st-act); stroke-width: 1.4; stroke-dasharray: 2 2; vector-effect: non-scaling-stroke; }

    .oplabels { display: flex; gap: 3px; margin-top: 8px; flex-wrap: wrap; }
    .op { flex: 1; min-width: 52px; background: var(--w-card); border: 1px solid var(--w-line); color: var(--text-dim); border-radius: 5px; padding: 4px 3px; font-size: 0.62rem; font-family: Consolas, monospace; cursor: pointer; }
    .op.past { color: var(--text); }
    .op.commit { color: var(--st-ok-fg); }
    .op.now { background: var(--st-act-bg); border-color: var(--st-act); color: #fff; font-weight: 700; }

    .phases { gap: 8px; margin-top: 10px; }

  `,
})
export class TwoplDetail extends SteppedAnim implements OnDestroy {
  readonly strict = signal(false);
  readonly t = injectText(ES, EN);

  readonly ops = computed<Op[]>(() => (this.strict() ? STRICT : PLAIN));

  protected stepCount(): number {
    return this.ops().length;
  }
  protected override stepTravel(_i: number): number {
    return 400;
  }
  protected override stepDwell(_i: number): number {
    return 2600;
  }

  /** índice de paso mostrado (con finished apuntando al último) */
  readonly cur = computed(() => {
    if (this.finished()) return this.ops().length - 1;
    return this.index();
  });

  readonly peakIdx = computed(() => this.ops().findIndex((o) => o.phase === 'peak'));
  readonly phase = computed(() => {
    const i = this.cur();
    return i < 0 ? null : this.ops()[i].phase;
  });

  setStrict(v: boolean): void {
    if (this.strict() === v) return;
    this.strict.set(v);
    this.reset();
  }

  xFor(i: number): number {
    const n = this.ops().length - 1;
    return 7 + (i / n) * 92;
  }
  yFor(locks: number): number {
    return 38 - (locks / 3) * 32;
  }
  /** y del viewBox (0..46) a % del alto del gráfico, para los overlays HTML */
  pctY(y: number): number {
    return (y / 46) * 100;
  }

  readonly linePath = computed(() => {
    const ops = this.ops();
    let d = `M ${this.xFor(0)} ${this.yFor(ops[0].locks)}`;
    for (let i = 1; i < ops.length; i++) {
      // escalón: primero horizontal, después vertical
      d += ` L ${this.xFor(i)} ${this.yFor(ops[i - 1].locks)}`;
      d += ` L ${this.xFor(i)} ${this.yFor(ops[i].locks)}`;
    }
    return d;
  });

  readonly areaPath = computed(() => {
    const ops = this.ops();
    const base = this.yFor(0);
    return `${this.linePath()} L ${this.xFor(ops.length - 1)} ${base} L ${this.xFor(0)} ${base} Z`;
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return this.strict() ? t.outroStrict : t.outroPlain;
    const i = this.index();
    if (i < 0) return t.intro;
    return (this.strict() ? t.strict : t.plain)[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
