import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type RState = 'idle' | 'waitR' | 'waitW' | 'read' | 'write' | 'done';

interface Th {
  id: number;
  state: RState;
  t: number;
  dur: number;
  wait: number; // ms esperando (para detectar starvation)
  left: number; // operaciones que le quedan en esta ronda
}

const NT = 6;
/** operaciones (lecturas o escrituras) de cada hilo por ronda: después el widget se pausa solo */
const ROUND = 4;

const ES = {
  ...COMMON_ES,
  title: 'RwLock: muchos lectores O un escritor',
  caption:
    'Subí el % de lecturas con prioridad a lectores y mirá lo que le pasa al escritor. Cada hilo hace 4 operaciones y el widget se pausa.',
  policy: 'Política',
  readersFirst: 'Prioridad lectores',
  writersFirst: 'Prioridad escritores',
  pctReads: '% de accesos que son lecturas:',
  th: 'H',
  states: { idle: 'PENSANDO', waitR: 'ESPERA LEER', waitW: 'ESPERA ESCRIBIR', read: 'LEYENDO', write: 'ESCRIBIENDO', done: 'LISTO' } as Record<RState, string>,
  writes: (n: number) => `H${n} escribe (exclusivo)`,
  reads: (n: number) => `H${n} lee`,
  free: '— libre —',
  waitRead: 'esperan leer:',
  waitWrite: 'esperan escribir:',
  readsDone: 'lecturas completadas',
  writesDone: 'escrituras completadas',
  maxReaders: 'máx lectores a la vez',
  worstWait: 'peor espera de escritor',
  starve:
    '<strong>Writer starvation</strong>: con prioridad a lectores y lecturas constantes, siempre hay ALGÚN lector adentro → el escritor nunca consigue exclusividad. El sistema progresa (safety y progreso globales OK) pero ese hilo espera sin cota: se viola la espera acotada. Probá cambiar a "prioridad escritores".',
  empty: 'Tocá Reproducir. Regla: los lectores comparten (varios a la vez); el escritor exige el recurso vacío.',
  setReaders:
    'Prioridad lectores: un lector nuevo entra siempre que no haya escritor ADENTRO (aunque haya escritores esperando).',
  setWriters:
    'Prioridad escritores: apenas un escritor se encola, los lectores nuevos esperan. Se drena a los lectores y el escritor pasa.',
  again: `Otra ronda: cada hilo vuelve a hacer ${ROUND} operaciones.`,
  wroteDone: (n: number) => `H${n} termina de <strong>escribir</strong> y libera el lock exclusivo.`,
  enterWrite: (n: number, s: string) => `H${n} entra a <strong>escribir</strong> (esperó ${s}s): recurso exclusivo.`,
  allDone: (r: number, w: number, s: string) =>
    `<span class="evlog-end"><strong>Se pausó solo</strong>: cada hilo hizo sus ${ROUND} operaciones ` +
    `(${r} lecturas, ${w} escrituras; la peor espera de un escritor fue ${s} s). Reproducir arranca otra ronda.</span>`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'RwLock: many readers OR one writer',
  caption:
    'Raise the % of reads with readers-first and watch what happens to the writer. Each thread does 4 operations, then the widget pauses.',
  policy: 'Policy',
  readersFirst: 'Readers first',
  writersFirst: 'Writers first',
  pctReads: '% of accesses that are reads:',
  th: 'T',
  states: { idle: 'THINKING', waitR: 'WAITS TO READ', waitW: 'WAITS TO WRITE', read: 'READING', write: 'WRITING', done: 'DONE' },
  writes: (n) => `T${n} writes (exclusive)`,
  reads: (n) => `T${n} reads`,
  free: '— free —',
  waitRead: 'waiting to read:',
  waitWrite: 'waiting to write:',
  readsDone: 'reads completed',
  writesDone: 'writes completed',
  maxReaders: 'max readers at once',
  worstWait: 'worst writer wait',
  starve:
    '<strong>Writer starvation</strong>: with readers first and constant reads, there is always SOME reader inside → the writer never gets exclusive access. The system makes progress (global safety and progress OK) but that thread waits without bound: bounded waiting is violated. Try switching to "writers first".',
  empty: 'Press Play. Rule: readers share (several at once); the writer needs the resource empty.',
  setReaders:
    'Readers first: a new reader gets in as long as there is no writer INSIDE (even if writers are waiting).',
  setWriters:
    'Writers first: as soon as a writer queues up, new readers wait. The readers drain out and the writer goes in.',
  again: `Another round: each thread does ${ROUND} operations again.`,
  wroteDone: (n) => `T${n} finishes <strong>writing</strong> and releases the exclusive lock.`,
  enterWrite: (n, s) => `T${n} gets in to <strong>write</strong> (waited ${s}s): exclusive resource.`,
  allDone: (r, w, s) =>
    `<span class="evlog-end"><strong>It paused by itself</strong>: each thread did its ${ROUND} operations ` +
    `(${r} reads, ${w} writes; the worst writer wait was ${s} s). Play starts another round.</span>`,
};

type Text = typeof ES;

/**
 * RwLock lectores-escritores: N lectores simultáneos XOR un escritor.
 * Slider de % de lecturas y política de prioridad para provocar (o evitar)
 * el starvation del escritor.
 */
@Component({
  selector: 'app-rwlock-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EventLog, Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().policy">
            <button type="button" [class.on]="policy() === 'readers'" [attr.aria-pressed]="policy() === 'readers'" (click)="setPolicy('readers')">{{ t().readersFirst }}</button>
            <button type="button" [class.on]="policy() === 'writers'" [attr.aria-pressed]="policy() === 'writers'" (click)="setPolicy('writers')">{{ t().writersFirst }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="sliders">
        <label>
          {{ t().pctReads }} <strong>{{ pctReaders() }}%</strong>
          <input type="range" min="10" max="95" step="5" [value]="pctReaders()" (input)="setPct($event)" />
        </label>
      </div>

      <div class="board">
        <!-- hilos -->
        <div class="threads">
          @for (th of threads(); track th.id) {
            <div class="thr" [attr.data-st]="th.state">
              <span class="thr-name">{{ t().th }}{{ th.id + 1 }}</span>
              <span class="chip" [class.want]="th.state === 'waitR' || th.state === 'waitW'"
                    [class.act]="th.state === 'read' || th.state === 'write'">{{ t().states[th.state] }}</span>
              @if (th.state === 'waitR' || th.state === 'waitW') {
                <span class="wait-ms">{{ (th.wait / 1000).toFixed(1) }}s</span>
              }
            </div>
          }
        </div>

        <!-- recurso -->
        <div class="res" [class.reading]="readers().length > 0" [class.writing]="writer() !== null">
          <div class="res-label">RwLock&lt;T&gt;</div>
          <div class="res-body">
            @if (writer(); as w) {
              <span class="chip act big">{{ t().writes(w + 1) }}</span>
            } @else if (readers().length > 0) {
              @for (r of readers(); track r) {
                <span class="chip act big">{{ t().reads(r + 1) }}</span>
              }
            } @else {
              <span class="free">{{ t().free }}</span>
            }
          </div>
          <div class="queues">
            <div class="q">
              <span class="q-label">{{ t().waitRead }}</span>
              @for (id of waitRIds(); track id) {
                <span class="chip want">{{ t().th }}{{ id + 1 }}</span>
              }
              @if (waitRIds().length === 0) { <span class="q-empty">—</span> }
            </div>
            <div class="q">
              <span class="q-label">{{ t().waitWrite }}</span>
              @for (id of waitWIds(); track id) {
                <span class="chip want">{{ t().th }}{{ id + 1 }}</span>
              }
              @if (waitWIds().length === 0) { <span class="q-empty">—</span> }
            </div>
          </div>
        </div>

        <!-- métricas -->
        <div class="side">
          <div class="metric"><span class="m-label">{{ t().readsDone }}</span><span class="m-val">{{ reads() }}</span></div>
          <div class="metric"><span class="m-label">{{ t().writesDone }}</span><span class="m-val">{{ writes() }}</span></div>
          <div class="metric"><span class="m-label">{{ t().maxReaders }}</span><span class="m-val">{{ maxReaders() }}</span></div>
          <div class="metric" [class.alert]="starving()">
            <span class="m-label">{{ t().worstWait }}</span>
            <span class="m-val">{{ (worstWait() / 1000).toFixed(1) }}s</span>
          </div>
        </div>
      </div>

      @if (starving()) {
        <div class="starve" [innerHTML]="t().starve"></div>
      }

      <app-event-log [entries]="events()">
        <span empty>{{ t().empty }}</span>
      </app-event-log>
    </div>
  `,
  styles: `
    .sliders { margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.82rem; color: var(--text-dim); flex-wrap: wrap; }
    .sliders strong { color: var(--text); font-family: Consolas, monospace; }
    .sliders input { accent-color: var(--st-act); width: 200px; }

    .board { display: grid; grid-template-columns: 200px 1fr 210px; gap: 12px; align-items: stretch; }
    .threads { display: flex; flex-direction: column; gap: 6px; }
    .thr { display: flex; align-items: center; gap: 6px; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 8px; padding: 6px 9px; font-size: 0.76rem; }
    .thr[data-st='waitR'], .thr[data-st='waitW'] { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .thr[data-st='read'], .thr[data-st='write'] { border-color: var(--st-act); background: var(--st-act-bg); }
    .thr-name { font-weight: 800; color: var(--text); }
    .wait-ms { margin-left: auto; font-family: Consolas, monospace; font-size: 0.68rem; color: var(--st-wait-fg); }

    .res { display: flex; flex-direction: column; gap: 10px; background: var(--w-stage); border: 2px dashed var(--st-idle-line); border-radius: 10px; padding: 14px; transition: border-color 0.25s; }
    .res.reading, .res.writing { border-style: solid; border-color: var(--st-act); background: var(--st-act-bg); }
    .res-label { font-family: Consolas, monospace; font-size: 0.72rem; color: var(--st-idle); font-weight: 700; text-align: center; }
    .res-body { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; min-height: 34px; align-items: center; }
    .free { color: var(--st-idle); font-style: italic; font-size: 0.85rem; }
    .chip.big { font-size: 0.74rem; padding: 3px 10px; }
    .queues { display: flex; flex-direction: column; gap: 5px; margin-top: auto; }
    .q { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; background: var(--w-card); border: 1px solid var(--border); border-radius: 8px; padding: 5px 9px; min-height: 30px; }
    .q-label { font-size: 0.68rem; color: var(--st-idle); }
    .q-empty { color: var(--st-idle); font-size: 0.7rem; font-style: italic; }

    .side { display: flex; flex-direction: column; gap: 8px; }
    .metric { background: var(--w-card); border: 1px solid var(--border); border-radius: 9px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .metric.alert { border-color: var(--st-dead); }
    .metric.alert .m-val { color: var(--st-dead-fg); }
    .m-label { font-size: 0.7rem; color: var(--text-dim); }
    .m-val { font-family: Consolas, monospace; font-weight: 800; font-size: 1rem; color: var(--text); }

    .starve { margin-top: 12px; background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 10px; padding: 12px 14px; font-size: 0.88rem; line-height: 1.55; }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .threads { flex-direction: row; flex-wrap: wrap; }
      .side { flex-direction: row; flex-wrap: wrap; }
      .metric { flex: 1; min-width: 140px; }
    }
  `,
})
export class RwlockDetail implements OnDestroy {

  readonly running = signal(false);
  readonly policy = signal<'readers' | 'writers'>('readers');
  readonly pctReaders = signal(80);
  readonly threads = signal<Th[]>(this.fresh());
  readonly reads = signal(0);
  readonly writes = signal(0);
  readonly maxReaders = signal(0);
  readonly worstWait = signal(0);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });

  readonly readers = computed(() =>
    this.threads().filter((t) => t.state === 'read').map((t) => t.id),
  );
  readonly writer = computed(() => this.threads().find((t) => t.state === 'write')?.id ?? null);
  readonly starving = computed(
    () => this.threads().some((t) => t.state === 'waitW' && t.wait > 8000),
  );
  readonly waitRIds = computed(() => {
    const set = new Set(this.threads().filter((t) => t.state === 'waitR').map((t) => t.id));
    return this.waitR.filter((id) => set.has(id));
  });
  readonly waitWIds = computed(() => {
    const set = new Set(this.threads().filter((t) => t.state === 'waitW').map((t) => t.id));
    return this.waitW.filter((id) => set.has(id));
  });

  // colas FIFO (orden de llegada)
  private waitR: number[] = [];
  private waitW: number[] = [];
  private rafId = 0;
  private lastTs = 0;

  private fresh(): Th[] {
    return Array.from({ length: NT }, (_, id) => ({
      id,
      state: 'idle' as RState,
      t: 0,
      dur: 300 + Math.random() * 1400,
      wait: 0,
      left: ROUND,
    }));
  }

  setPct(ev: Event): void {
    this.pctReaders.set(+(ev.target as HTMLInputElement).value);
  }

  setPolicy(p: 'readers' | 'writers'): void {
    if (this.policy() === p) return;
    this.policy.set(p);
    this.logEv((t) => (p === 'readers' ? t.setReaders : t.setWriters));
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó: otra vuelta de ROUND operaciones por hilo
      if (this.threads().every((t) => t.state === 'done')) {
        this.threads.set(this.fresh());
        this.logEv((t) => t.again);
      }
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;

    const ths = this.threads().map((t) => ({ ...t }));

    for (const th of ths) {
      switch (th.state) {
        case 'idle':
          th.t += dt;
          if (th.t >= th.dur) {
            const wantsRead = Math.random() * 100 < this.pctReaders();
            th.state = wantsRead ? 'waitR' : 'waitW';
            th.wait = 0;
            (wantsRead ? this.waitR : this.waitW).push(th.id);
          }
          break;
        case 'waitR':
        case 'waitW':
          th.wait += dt;
          if (th.state === 'waitW') this.worstWait.update((w) => Math.max(w, th.wait));
          break;
        case 'read':
        case 'write':
          th.t += dt;
          if (th.t >= th.dur) {
            if (th.state === 'read') this.reads.update((r) => r + 1);
            else {
              this.writes.update((w) => w + 1);
              const n = th.id + 1;
              this.logEv((t) => t.wroteDone(n));
            }
            th.left--;
            th.state = th.left > 0 ? 'idle' : 'done';
            th.t = 0;
            th.dur = 300 + Math.random() * 1400;
          }
          break;
      }
    }

    // admisión
    const writerActive = ths.some((t) => t.state === 'write');
    const readersActive = ths.filter((t) => t.state === 'read').length;
    if (!writerActive) {
      const writerWaiting = this.waitW.length > 0;
      // escritor: solo con el recurso totalmente vacío
      if (writerWaiting && readersActive === 0) {
        const id = this.waitW.shift()!;
        const th = ths.find((t) => t.id === id)!;
        th.state = 'write';
        th.t = 0;
        th.dur = 1000 + Math.random() * 900;
        const s = (th.wait / 1000).toFixed(1);
        this.logEv((t) => t.enterWrite(id + 1, s));
      } else if (!writerWaiting || this.policy() === 'readers') {
        // lectores: entran todos los que esperan (si la política lo permite)
        while (this.waitR.length > 0) {
          const id = this.waitR.shift()!;
          const th = ths.find((t) => t.id === id)!;
          th.state = 'read';
          th.t = 0;
          th.dur = 700 + Math.random() * 900;
        }
      }
    }
    const nowReaders = ths.filter((t) => t.state === 'read').length;
    this.maxReaders.update((m) => Math.max(m, nowReaders));

    this.threads.set(ths);
    if (ths.every((t) => t.state === 'done')) {
      this.running.set(false);
      const r = this.reads();
      const w = this.writes();
      const s = (this.worstWait() / 1000).toFixed(1);
      this.logEv((t) => t.allDone(r, w, s));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(f: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), f]);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.threads.set(this.fresh());
    this.reads.set(0);
    this.writes.set(0);
    this.maxReaders.set(0);
    this.worstWait.set(0);
    this.log.set([]);
    this.waitR = [];
    this.waitW = [];
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
