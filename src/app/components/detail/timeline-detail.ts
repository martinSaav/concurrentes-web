import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Seg {
  kind: 'cpu' | 'io';
  start: number;
  dur: number;
  /** paso de la receta (el nombre sale de t().labels) */
  step: number;
}

/** una request HTTP como la cheapo_request de la teórica */
const RECIPE: { kind: 'cpu' | 'io'; dur: number }[] = [
  { kind: 'cpu', dur: 0.3 },
  { kind: 'io', dur: 1.6 },
  { kind: 'cpu', dur: 0.2 },
  { kind: 'io', dur: 1.2 },
  { kind: 'cpu', dur: 0.2 },
  { kind: 'io', dur: 1.4 },
  { kind: 'cpu', dur: 0.4 },
];

const ES = {
  ...COMMON_ES,
  title: 'Sincrónico vs asincrónico: el mismo trabajo, un solo hilo',
  lgCpu: 'el hilo <strong>ejecuta</strong>',
  lgIo: 'el hilo <strong>espera</strong> una syscall',
  labels: ['armar', 'connect', 'write', 'esperar write', 'read', 'esperar read', 'parsear'],
  requests: 'requests',
  syncTitle: 'SINCRÓNICO · 1 hilo por vez',
  asyncTitle: 'ASINCRÓNICO · 1 hilo, tareas intercaladas',
  endsIn: 'termina en',
  req: 'req',
  task: 'tarea',
  syncFoot: (pct: number) =>
    `El hilo está <strong>bloqueado en syscalls</strong> el <strong class="bad-t">${pct}%</strong> del tiempo. Cada request espera a que termine la anterior.`,
  asyncFoot:
    'El hilo salta de tarea en tarea: mientras una espera la red, otra usa la CPU. El <strong>tiempo de espera es el mismo</strong>; lo que cambia es que ya no se desperdicia.',
  speedup: 'speedup',
  cpuUsed: 'CPU realmente usada',
  saved: 'tiempo ahorrado',
  note:
    'Async <strong>no acelera</strong> ninguna request: cada una tarda lo mismo. Lo que hace es no desperdiciar el hilo mientras espera. Por eso el speedup crece con la cantidad de requests concurrentes, y desaparece si el trabajo es CPU-bound.',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Synchronous vs asynchronous: the same work, a single thread',
  lgCpu: 'the thread <strong>runs</strong>',
  lgIo: 'the thread <strong>waits</strong> on a syscall',
  labels: ['build', 'connect', 'write', 'wait for write', 'read', 'wait for read', 'parse'],
  requests: 'requests',
  syncTitle: 'SYNCHRONOUS · 1 thread, one at a time',
  asyncTitle: 'ASYNCHRONOUS · 1 thread, interleaved tasks',
  endsIn: 'ends at',
  req: 'req',
  task: 'task',
  syncFoot: (pct) =>
    `The thread is <strong>blocked in syscalls</strong> <strong class="bad-t">${pct}%</strong> of the time. Each request waits for the previous one to finish.`,
  asyncFoot:
    'The thread jumps from task to task: while one waits on the network, another uses the CPU. The <strong>waiting time is the same</strong>; what changes is that it is no longer wasted.',
  speedup: 'speedup',
  cpuUsed: 'CPU actually used',
  saved: 'time saved',
  note:
    "Async <strong>doesn't speed up</strong> any request: each one takes just as long. What it does is not waste the thread while it waits. That's why the speedup grows with the number of concurrent requests, and disappears if the work is CPU-bound.",
};

const CPU_TOTAL = RECIPE.filter((s) => s.kind === 'cpu').reduce((a, s) => a + s.dur, 0);
const REQ_TOTAL = RECIPE.reduce((a, s) => a + s.dur, 0);

/**
 * El timeline de la teórica: el hilo sincrónico pasa la mayor parte del
 * tiempo BLOQUEADO en system calls; el asincrónico usa esos huecos para
 * avanzar otras tareas. Misma carga de trabajo, un solo hilo en ambos.
 */
@Component({
  selector: 'app-timeline-detail',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">
            <span class="key cpu"></span><span [innerHTML]="t().lgCpu"></span> ·
            <span class="key io"></span><span [innerHTML]="t().lgIo"></span>
          </div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} }
            @else if (cursor() >= total()) { <app-icon name="reset" /> {{ t().replay }} }
            @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <label class="slider">
            {{ t().requests }}: <strong>{{ n() }}</strong>
            <input type="range" min="1" max="4" [value]="n()" (input)="setN($event)" />
          </label>
        </div>
      </div>

      <!-- SINCRÓNICO -->
      <div class="panel">
        <div class="p-head">
          <span class="p-title">{{ t().syncTitle }}</span>
          <span class="p-time">{{ t().endsIn }} <strong>{{ syncTotal().toFixed(1) }}s</strong></span>
        </div>
        @for (row of syncRows(); track $index; let i = $index) {
          <div class="row">
            <span class="rl">{{ t().req }} {{ i + 1 }}</span>
            <div class="track">
              @for (s of row; track $index) {
                <div
                  class="sg"
                  [class.cpu]="s.kind === 'cpu'"
                  [class.io]="s.kind === 'io'"
                  [style.left.%]="pct(s.start)"
                  [style.width.%]="pct(visibleDur(s))"
                  [title]="t().labels[s.step]"
                ></div>
              }
            </div>
          </div>
        }
        <div class="row cpurow">
          <span class="rl">CPU</span>
          <div class="track">
            @for (s of syncCpu(); track $index) {
              <div class="sg cpu busy" [style.left.%]="pct(s.start)" [style.width.%]="pct(visibleDur(s))"
                   [title]="t().req + ' ' + (s.owner + 1) + ': ' + t().labels[s.step]"></div>
            }
          </div>
        </div>
        <div class="p-foot" [innerHTML]="t().syncFoot(syncIdlePct())"></div>
      </div>

      <!-- ASINCRÓNICO -->
      <div class="panel async">
        <div class="p-head">
          <span class="p-title">{{ t().asyncTitle }}</span>
          <span class="p-time">{{ t().endsIn }} <strong class="ok-t">{{ asyncTotal().toFixed(1) }}s</strong></span>
        </div>
        @for (row of asyncRows(); track $index; let i = $index) {
          <div class="row">
            <span class="rl">{{ t().task }} {{ i + 1 }}</span>
            <div class="track">
              @for (s of row; track $index) {
                <div
                  class="sg"
                  [class.cpu]="s.kind === 'cpu'"
                  [class.io]="s.kind === 'io'"
                  [style.left.%]="pct(s.start)"
                  [style.width.%]="pct(visibleDur(s))"
                  [title]="t().labels[s.step]"
                ></div>
              }
            </div>
          </div>
        }
        <div class="row cpurow">
          <span class="rl">CPU</span>
          <div class="track">
            @for (s of asyncCpu(); track $index) {
              <div class="sg cpu busy" [style.left.%]="pct(s.start)" [style.width.%]="pct(visibleDur(s))"
                   [title]="t().req + ' ' + (s.owner + 1) + ': ' + t().labels[s.step]"></div>
            }
          </div>
        </div>
        <div class="p-foot" [innerHTML]="t().asyncFoot"></div>
      </div>

      <!-- eje + cursor -->
      <div class="axis">
        <div class="axis-track">
          @for (tk of ticks(); track tk) {
            <span class="tick" [style.left.%]="pct(tk)">{{ tk }}s</span>
          }
          @if (cursor() > 0) {
            <div class="cursor" [style.left.%]="pct(cursor())"></div>
          }
        </div>
      </div>

      <div class="mets">
        <div class="met">
          <span class="m-label">{{ t().speedup }}</span>
          <span class="m-val ok-t">{{ speedup() }}×</span>
        </div>
        <div class="met">
          <span class="m-label">{{ t().cpuUsed }}</span>
          <span class="m-val">{{ cpuBusy().toFixed(1) }}s</span>
        </div>
        <div class="met">
          <span class="m-label">{{ t().saved }}</span>
          <span class="m-val ok-t">{{ (syncTotal() - asyncTotal()).toFixed(1) }}s</span>
        </div>
        <div class="met-note" [innerHTML]="t().note"></div>
      </div>
    </div>
  `,
  styles: `
    .slider { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--text-dim); }
    .slider strong { color: var(--text); font-family: Consolas, monospace; }
    .slider input { accent-color: var(--st-act); width: 90px; }
    .key { display: inline-block; width: 18px; height: 9px; margin-right: 5px; border-radius: 2px; vertical-align: middle; }
    .key.cpu { background: var(--st-act); }
    .key.io { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 3px, #6b5118 3px, #6b5118 6px); }

    .panel { background: var(--w-card); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
    .p-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
    .p-title { font-size: 0.82rem; font-weight: 800; color: #fff; }
    .p-time { font-size: 0.76rem; color: var(--text-dim); }
    .p-time strong { font-family: Consolas, monospace; color: var(--st-dead-fg); }
    .p-time strong.ok-t { color: var(--st-ok-fg); }

    .row { display: grid; grid-template-columns: 52px 1fr; gap: 8px; align-items: center; margin-bottom: 4px; }
    .rl { font-size: 0.68rem; font-family: Consolas, monospace; text-align: right; color: var(--text-dim); }
    .track { position: relative; height: 16px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
    .sg { position: absolute; top: 0; bottom: 0; border-radius: 2px; }
    .sg.cpu { background: var(--st-act); box-shadow: inset -1px 0 0 var(--w-stage); }
    .sg.io { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 4px, #5a4416 4px, #5a4416 8px); }
    .cpurow { margin-top: 6px; padding-top: 6px; border-top: 1px dashed var(--border); }
    .cpurow .rl { color: var(--text); font-weight: 700; }
    .cpurow .track { height: 12px; }

    .p-foot { margin-top: 8px; font-size: 0.75rem; color: var(--text-dim); line-height: 1.5; }
    .p-foot strong { color: var(--text); }
    .bad-t { color: var(--st-dead-fg); }
    .ok-t { color: var(--st-ok-fg); }

    .axis { display: grid; grid-template-columns: 52px 1fr; gap: 8px; margin-bottom: 12px; }
    .axis-track { position: relative; height: 18px; grid-column: 2; }
    .tick { position: absolute; top: 0; transform: translateX(-50%); font-size: 0.6rem; color: var(--st-idle); font-family: Consolas, monospace; }
    .cursor { position: absolute; top: -160px; bottom: 0; width: 2px; background: #e6edf3; pointer-events: none; }

    .mets { display: flex; gap: 10px; flex-wrap: wrap; align-items: stretch; }
    .met { background: var(--w-card); border: 1px solid var(--border); border-radius: 9px; padding: 8px 14px; display: flex; flex-direction: column; }
    .m-label { font-size: 0.66rem; color: var(--text-dim); }
    .m-val { font-family: Consolas, monospace; font-weight: 800; font-size: 1.1rem; color: var(--text); }
    .met-note { flex: 1; min-width: 220px; font-size: 0.76rem; color: var(--text-dim); line-height: 1.5; align-self: center; }
    .met-note strong { color: var(--text); }

    .rl { white-space: nowrap; }
    @media (max-width: 720px) {
      .row, .axis { grid-template-columns: 46px 1fr; }
      .rl { font-size: 0.62rem; }
    }
  `,
})
export class TimelineDetail implements OnDestroy {
  readonly t = injectText(ES, EN);
  readonly n = signal(3);
  readonly running = signal(false);
  readonly cursor = signal(0); // segundos revelados

  /** timeline sincrónico: una request tras otra en el mismo hilo */
  readonly syncRows = computed<Seg[][]>(() => {
    const rows: Seg[][] = [];
    let t = 0;
    for (let i = 0; i < this.n(); i++) {
      const segs: Seg[] = [];
      for (const [step, r] of RECIPE.entries()) {
        segs.push({ kind: r.kind, start: t, dur: r.dur, step });
        t += r.dur;
      }
      rows.push(segs);
    }
    return rows;
  });

  /**
   * timeline asincrónico: un solo hilo ejecuta los tramos de CPU de la tarea
   * que esté lista; los tramos de I/O avanzan en paralelo (los hace el SO).
   */
  readonly asyncRows = computed<Seg[][]>(() => {
    const count = this.n();
    const rows: Seg[][] = Array.from({ length: count }, () => []);
    const idx = new Array(count).fill(0); // en qué paso de la receta va cada tarea
    const ready = new Array(count).fill(0); // desde cuándo puede correr su próximo tramo
    let cpuFree = 0; // cuándo se libera el hilo
    let pending = count;

    while (pending > 0) {
      // elegimos la tarea lista más temprano (desempate: la de menor índice)
      let best = -1;
      let bestTime = Infinity;
      for (let i = 0; i < count; i++) {
        if (idx[i] >= RECIPE.length) continue;
        const t = Math.max(ready[i], cpuFree);
        if (t < bestTime) {
          bestTime = t;
          best = i;
        }
      }
      if (best < 0) break;

      const s = idx[best];
      const step = RECIPE[s];
      if (step.kind === 'cpu') {
        const start = Math.max(ready[best], cpuFree);
        rows[best].push({ kind: 'cpu', start, dur: step.dur, step: s });
        cpuFree = start + step.dur;
        ready[best] = cpuFree;
      } else {
        // el I/O no ocupa el hilo: corre en paralelo desde que la tarea quedó lista
        const start = ready[best];
        rows[best].push({ kind: 'io', start, dur: step.dur, step: s });
        ready[best] = start + step.dur;
      }
      idx[best]++;
      if (idx[best] >= RECIPE.length) pending--;
    }
    return rows;
  });

  private lastEnd(rows: Seg[][]): number {
    let max = 0;
    for (const r of rows) for (const s of r) max = Math.max(max, s.start + s.dur);
    return max;
  }

  readonly syncTotal = computed(() => this.lastEnd(this.syncRows()));
  readonly asyncTotal = computed(() => this.lastEnd(this.asyncRows()));
  readonly total = computed(() => Math.max(this.syncTotal(), this.asyncTotal()));

  readonly syncCpu = computed(() =>
    this.syncRows().flatMap((r, i) => r.filter((s) => s.kind === 'cpu').map((s) => ({ ...s, owner: i }))),
  );
  readonly asyncCpu = computed(() =>
    this.asyncRows().flatMap((r, i) => r.filter((s) => s.kind === 'cpu').map((s) => ({ ...s, owner: i }))),
  );

  readonly cpuBusy = computed(() => CPU_TOTAL * this.n());
  readonly syncIdlePct = computed(() =>
    Math.round(((this.syncTotal() - this.cpuBusy()) / this.syncTotal()) * 100),
  );
  readonly speedup = computed(() => (this.syncTotal() / this.asyncTotal()).toFixed(2));

  readonly ticks = computed(() => {
    const out: number[] = [];
    for (let t = 0; t <= Math.floor(this.total()); t += 2) out.push(t);
    return out;
  });

  private rafId = 0;
  private lastTs = 0;

  pct(v: number): number {
    return (v / this.total()) * 100;
  }

  /** ancho visible del segmento según el cursor (para el efecto de "dibujado") */
  visibleDur(s: Seg): number {
    if (this.cursor() <= 0) return s.dur; // sin animar: todo visible
    const end = Math.min(s.start + s.dur, this.cursor());
    return Math.max(0, end - s.start);
  }

  setN(ev: Event): void {
    this.n.set(+(ev.target as HTMLInputElement).value);
    this.reset();
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
      return;
    }
    if (this.cursor() >= this.total()) this.cursor.set(0);
    this.running.set(true);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100) / 1000; // segundos reales
    this.lastTs = now;
    const next = this.cursor() + dt * 2.5; // 2.5× para no aburrir
    if (next >= this.total()) {
      this.cursor.set(this.total());
      this.running.set(false);
      return;
    }
    this.cursor.set(next);
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.cursor.set(0);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
