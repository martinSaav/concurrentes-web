import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type TState = 'run' | 'wait' | 'cross' | 'done';

interface Th {
  id: number;
  x: number; // 0..100 (% del tramo de la fase)
  speed: number;
  state: TState;
  phase: number;
  waited: number; // ms acumulados esperando en la barrera
}

const N = 4;
const BARRIER_X = 74;
/** fases de cada hilo por ronda: después el widget se pausa solo */
const PHASES = 3;

const ES = {
  ...COMMON_ES,
  title: 'Barrera: nadie pasa hasta que llegan todos',
  caption: 'Click en un hilo para acelerarlo. Un solo hilo es el líder: <code>std</code> no garantiza cuál, pero hoy es el <strong>último</strong> en llegar. Son 3 fases y el widget se pausa.',
  barrier: 'Barrera',
  withBarrier: 'Con barrera',
  noBarrier: 'Sin barrera',
  th: 'H',
  leader: 'LÍDER (is_leader)',
  computing: (p: number) => `COMPUTANDO FASE ${p}`,
  waiting: 'ESPERANDO EN LA BARRERA',
  crossing: 'CRUZANDO',
  finished: (n: number) => `TERMINÓ LAS ${n} FASES`,
  phase: 'fase',
  state: 'estado',
  atBarrier: 'en la barrera',
  minPhase: 'fase mínima',
  maxPhase: 'fase máxima',
  desync: 'desincronización',
  timeWaiting: 'tiempo esperando',
  price: 'El precio de la barrera: <strong>todos van a la velocidad del más lento</strong>.',
  idleWith:
    'Tocá Reproducir. Los 4 hilos computan su parte de la fase a distinto ritmo y se frenan en la barrera; cuando llega el último, se destraban <strong>todos juntos</strong>.',
  idleWithout:
    'Sin barrera cada hilo arranca la fase siguiente apenas termina la suya: mirá cómo se <strong>desincronizan</strong> (mirá "fase máxima" vs "fase mínima").',
  setWith: 'Con barrera: nadie arranca la fase siguiente hasta que TODOS terminaron la actual.',
  setWithout:
    'Sin barrera: cada hilo sigue de largo. Van a desincronizarse, y si la fase k+1 depende de resultados de la fase k, eso es un bug.',
  again: `Otra ronda: de nuevo las ${PHASES} fases.`,
  allArrived: (lead: number, nextPhase: number | null) =>
    `Llegaron los <strong>${N}</strong>: la barrera se abre y cruzan todos juntos. ` +
    `El último en llegar fue <strong>H${lead}</strong>: en la implementación actual, su <code>wait()</code> es el que devuelve ` +
    `<code>is_leader() == true</code> (los otros reciben false). ` +
    (nextPhase !== null ? `Arranca la fase ${nextPhase}.` : 'Era la última fase.'),
  allDone: (withBarrier: boolean) =>
    `<strong>Se pausó solo</strong>: los ${N} hilos terminaron las ${PHASES} fases` +
    (withBarrier
      ? ', siempre juntos: ninguno empezó una fase antes de que todos terminaran la anterior.'
      : '. Sin barrera, mirá cuánto se separaron en el camino.') +
    ' Reproducir arranca otra ronda.',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Barrier: nobody goes through until everyone arrives',
  caption: "Click a thread to speed it up. Exactly one thread is the leader: <code>std</code> doesn't promise which, but today it's the <strong>last</strong> one to arrive. There are 3 phases, then the widget pauses.",
  barrier: 'Barrier',
  withBarrier: 'With barrier',
  noBarrier: 'No barrier',
  th: 'T',
  leader: 'LEADER (is_leader)',
  computing: (p) => `COMPUTING PHASE ${p}`,
  waiting: 'WAITING AT THE BARRIER',
  crossing: 'CROSSING',
  finished: (n) => `FINISHED THE ${n} PHASES`,
  phase: 'phase',
  state: 'state',
  atBarrier: 'at the barrier',
  minPhase: 'lowest phase',
  maxPhase: 'highest phase',
  desync: 'desync',
  timeWaiting: 'time waiting',
  price: 'The price of the barrier: <strong>everyone moves at the speed of the slowest</strong>.',
  idleWith:
    'Press Play. The 4 threads compute their part of the phase at different rates and stop at the barrier; when the last one arrives, <strong>they all</strong> get released together.',
  idleWithout:
    'Without a barrier each thread starts the next phase as soon as it finishes its own: watch how they <strong>drift apart</strong> (compare "highest phase" with "lowest phase").',
  setWith: 'With a barrier: nobody starts the next phase until ALL of them have finished the current one.',
  setWithout:
    'Without a barrier: each thread just keeps going. They will drift apart, and if phase k+1 depends on results from phase k, that is a bug.',
  again: `Another round: the ${PHASES} phases again.`,
  allArrived: (lead, nextPhase) =>
    `All <strong>${N}</strong> arrived: the barrier opens and they all cross together. ` +
    `The last one to arrive was <strong>T${lead}</strong>: in the current implementation, its <code>wait()</code> is the one that returns ` +
    `<code>is_leader() == true</code> (the others get false). ` +
    (nextPhase !== null ? `Phase ${nextPhase} starts.` : 'That was the last phase.'),
  allDone: (withBarrier) =>
    `<strong>It paused by itself</strong>: the ${N} threads finished the ${PHASES} phases` +
    (withBarrier
      ? ', always together: none started a phase before all of them had finished the previous one.'
      : '. Without a barrier, look how far apart they drifted along the way.') +
    ' Play starts another round.',
};

type Text = typeof ES;

/**
 * Barrera de sincronización: N hilos avanzan a distinto ritmo y ninguno
 * pasa a la fase siguiente hasta que llegan todos. El último en llegar
 * es el líder (is_leader). Con toggle "sin barrera" para ver la diferencia.
 */
@Component({
  selector: 'app-barrier-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="t().caption"></div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().barrier">
            <button type="button" [class.on]="withBarrier()" [attr.aria-pressed]="withBarrier()" (click)="setBarrier(true)">{{ t().withBarrier }}</button>
            <button type="button" [class.on]="!withBarrier()" [attr.aria-pressed]="!withBarrier()" (click)="setBarrier(false)">{{ t().noBarrier }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="board">
        <div class="lanes">
          @for (th of threads(); track th.id) {
            <button type="button" class="lane" [attr.data-st]="th.state" (click)="poke(th.id)">
              <div class="lane-head">
                <span class="ln">{{ t().th }}{{ th.id + 1 }}</span>
                <span class="ls">
                  @if (leader() === th.id && (th.state === 'cross' || th.state === 'done')) { <span class="chip leader">{{ t().leader }}</span> }
                  @switch (th.state) {
                    @case ('run') { <span class="chip act">{{ t().computing(th.phase + 1) }}</span> }
                    @case ('wait') { <span class="chip want">{{ t().waiting }}</span> }
                    @case ('cross') { <span class="chip act">{{ t().crossing }}</span> }
                    @case ('done') { <span class="chip">{{ t().finished(phases) }}</span> }
                  }
                </span>
              </div>
              <div class="track">
                <!-- tramo de trabajo de la fase -->
                <div class="fill" [style.width.%]="Math.min(th.x, barrierX)"></div>
                <!-- la barrera -->
                @if (withBarrier()) {
                  <div class="wall" [style.left.%]="barrierX" [class.open]="th.state === 'cross'"></div>
                }
                <!-- el hilo -->
                <div class="runner" [style.left.%]="th.x"></div>
                <!-- marcas de fase -->
                <span class="phase-tag">{{ t().phase }} {{ phaseOf(th) + 1 }}</span>
              </div>
            </button>
          }
        </div>

        <div class="side">
          <div class="panel">
            <div class="p-title">{{ t().state }}</div>
            <div class="cmp"><span>{{ t().atBarrier }}</span><strong>{{ waitingCount() }}/{{ n }}</strong></div>
            <div class="cmp"><span>{{ t().minPhase }}</span><strong>{{ minPhase() + 1 }}</strong></div>
            <div class="cmp"><span>{{ t().maxPhase }}</span><strong [class.bad-t]="spread() > 0">{{ maxPhase() + 1 }}</strong></div>
            <div class="cmp"><span>{{ t().desync }}</span><strong [class.bad-t]="spread() > 0">{{ spread() }}</strong></div>
          </div>
          <div class="panel">
            <div class="p-title">{{ t().timeWaiting }}</div>
            @for (th of threads(); track th.id) {
              <div class="wrow">
                <span class="wn">{{ t().th }}{{ th.id + 1 }}</span>
                <div class="wtrack">
                  <div class="wbar" [style.width.%]="waitPct(th)"></div>
                </div>
                <span class="wv">{{ (th.waited / 1000).toFixed(1) }}s</span>
              </div>
            }
            <div class="p-note" [innerHTML]="t().price"></div>
          </div>
        </div>
      </div>

      <div class="status" [class.idle]="!msg()">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    .board { display: flex; gap: 12px; align-items: stretch; }
    .lanes { flex: 1; display: flex; flex-direction: column; gap: 10px; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 14px; }
    .lane { text-align: left; font: inherit; color: var(--text); background: transparent; border: none; padding: 0; cursor: pointer; }
    .lane-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.76rem; margin-bottom: 4px; flex-wrap: wrap; }
    .ln { font-weight: 800; }
    .ls { display: flex; gap: 5px; flex-wrap: wrap; }
    .chip.leader { border-color: #e6edf3; color: #e6edf3; }
    .track { position: relative; height: 22px; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 5px; overflow: hidden; }
    .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--st-act-bg); }
    .lane[data-st='wait'] .fill { background: var(--st-wait-bg); }
    /* el hilo: azul mientras computa, ámbar mientras espera en la barrera */
    .runner { position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%; transform: translate(-50%, -50%); background: var(--st-act); }
    .lane[data-st='wait'] .runner { background: var(--st-wait); }
    .wall { position: absolute; top: 0; bottom: 0; width: 3px; background: repeating-linear-gradient(0deg, var(--st-wait-fg), var(--st-wait-fg) 4px, #6b5a1a 4px, #6b5a1a 8px); transform: translateX(-50%); transition: opacity 0.2s; }
    .wall.open { opacity: 0.25; }
    .phase-tag { position: absolute; right: 5px; top: 50%; transform: translateY(-50%); font-size: 0.6rem; color: var(--st-idle); font-family: Consolas, monospace; }

    .side { width: 232px; flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; }
    .cmp { display: flex; justify-content: space-between; font-size: 0.76rem; color: var(--text-dim); padding: 2px 0; }
    .cmp strong { font-family: Consolas, monospace; color: var(--text); }
    .bad-t { color: var(--st-dead-fg) !important; }
    .wrow { display: grid; grid-template-columns: 26px 1fr 34px; gap: 6px; align-items: center; margin-bottom: 3px; }
    .wn { font-family: Consolas, monospace; font-weight: 800; font-size: 0.72rem; }
    .wtrack { height: 7px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
    .wbar { height: 100%; background: var(--st-wait); transition: width 0.2s; }
    .wv { font-family: Consolas, monospace; font-size: 0.66rem; color: var(--text-dim); text-align: right; }
    .p-note { margin-top: 7px; font-size: 0.68rem; color: var(--text-dim); line-height: 1.5; }
    .p-note strong { color: var(--text); }

    @media (max-width: 720px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
    }
  `,
})
export class BarrierDetail implements OnDestroy {
  readonly n = N;
  readonly barrierX = BARRIER_X;
  readonly phases = PHASES;
  readonly Math = Math;

  readonly running = signal(false);
  readonly withBarrier = signal(true);
  readonly threads = signal<Th[]>(this.fresh());
  readonly leader = signal<number | null>(null);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    if (m) return m(t);
    return this.withBarrier() ? t.idleWith : t.idleWithout;
  });

  readonly waitingCount = computed(() => this.threads().filter((t) => t.state === 'wait').length);
  readonly minPhase = computed(() => Math.min(...this.threads().map((t) => this.phaseOf(t))));
  readonly maxPhase = computed(() => Math.max(...this.threads().map((t) => this.phaseOf(t))));
  readonly spread = computed(() => this.maxPhase() - this.minPhase());

  private rafId = 0;
  private lastTs = 0;
  private crossTimer = 0;
  /** último hilo que llegó a la barrera en la fase en curso (se borra cuando se abre) */
  private lastArrived: number | null = null;

  private fresh(): Th[] {
    return Array.from({ length: N }, (_, id) => ({
      id,
      x: 0,
      speed: 6 + Math.random() * 12,
      state: 'run' as TState,
      phase: 0,
      waited: 0,
    }));
  }

  /** el que cruza la barrera ya va por la fase siguiente; el que terminó queda en la última (no en una "fase PHASES + 1") */
  phaseOf(t: Th): number {
    return Math.min(t.state === 'cross' ? t.phase + 1 : t.phase, PHASES - 1);
  }

  waitPct(t: Th): number {
    const max = Math.max(1000, ...this.threads().map((x) => x.waited));
    return (t.waited / max) * 100;
  }

  setBarrier(v: boolean): void {
    if (this.withBarrier() === v) return;
    this.withBarrier.set(v);
    this.reset();
    this.msg.set((t) => (v ? t.setWith : t.setWithout));
  }

  poke(id: number): void {
    if (this.threads()[id].state === 'done') return;
    const ts = this.threads().map((t) => ({ ...t }));
    ts[id].speed = Math.min(42, ts[id].speed * 1.8);
    this.threads.set(ts);
    if (!this.running()) this.toggleRun();
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó: otra vez desde la fase 1
      if (this.threads().every((t) => t.state === 'done')) {
        this.threads.set(this.fresh());
        this.leader.set(null);
        this.lastArrived = null;
        this.msg.set((t) => t.again);
      }
      if (!this.msg()) this.msg.set((t) => (this.withBarrier() ? t.setWith : t.setWithout));
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    const ts = this.threads().map((t) => ({ ...t }));

    for (const t of ts) {
      if (t.state === 'run') {
        t.x += (t.speed * dt) / 1000;
        if (this.withBarrier() && t.x >= BARRIER_X) {
          t.x = BARRIER_X;
          t.state = 'wait';
          this.lastArrived = t.id;
        } else if (t.x >= 100) {
          // sin barrera: pasa directo a la fase siguiente
          t.phase++;
          t.x = t.phase >= PHASES ? 100 : 0;
          if (t.phase >= PHASES) t.state = 'done';
        }
      } else if (t.state === 'cross') {
        t.x += (t.speed * 2.2 * dt) / 1000;
        if (t.x >= 100) {
          t.phase++;
          t.x = t.phase >= PHASES ? 100 : 0;
          t.state = t.phase >= PHASES ? 'done' : 'run';
        }
      } else if (t.state === 'wait') {
        t.waited += dt;
      }
    }

    // ¿llegaron todos a la barrera?
    if (this.withBarrier() && ts.every((t) => t.state === 'wait')) {
      // el líder es el último que llegó en ESTA fase (`waited` acumula todas las fases)
      const lead = ts.find((t) => t.id === this.lastArrived) ?? ts[ts.length - 1];
      this.lastArrived = null;
      this.leader.set(lead.id);
      for (const t of ts) t.state = 'cross';
      const who = lead.id + 1;
      const next = lead.phase + 1 < PHASES ? lead.phase + 2 : null;
      this.msg.set((t) => t.allArrived(who, next));
      this.crossTimer = 0;
    }

    this.threads.set(ts);
    if (ts.every((t) => t.state === 'done')) {
      this.running.set(false);
      const wb = this.withBarrier();
      this.msg.set((t) => t.allDone(wb));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.threads.set(this.fresh());
    this.leader.set(null);
    this.lastArrived = null;
    this.msg.set(null);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
