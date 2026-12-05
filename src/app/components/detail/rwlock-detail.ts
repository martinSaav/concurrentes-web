import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';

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
          <div class="title">RwLock: muchos lectores O un escritor</div>
          <div class="caption">
            Subí el % de lecturas con prioridad a lectores y mirá lo que le pasa al escritor. Cada hilo hace 4 operaciones y el widget se pausa.
          </div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> Pausa } @else { <app-icon name="play" /> Reproducir }
          </button>
          <div class="seg" role="group" aria-label="Política">
            <button type="button" [class.on]="policy() === 'readers'" [attr.aria-pressed]="policy() === 'readers'" (click)="setPolicy('readers')">Prioridad lectores</button>
            <button type="button" [class.on]="policy() === 'writers'" [attr.aria-pressed]="policy() === 'writers'" (click)="setPolicy('writers')">Prioridad escritores</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> Reiniciar</button>
        </div>
      </div>

      <div class="sliders">
        <label>
          % de accesos que son lecturas: <strong>{{ pctReaders() }}%</strong>
          <input type="range" min="10" max="95" step="5" [value]="pctReaders()" (input)="setPct($event)" />
        </label>
      </div>

      <div class="board">
        <!-- hilos -->
        <div class="threads">
          @for (th of threads(); track th.id) {
            <div class="thr" [attr.data-st]="th.state">
              <span class="thr-name">H{{ th.id + 1 }}</span>
              @switch (th.state) {
                @case ('idle') { <span class="chip">PENSANDO</span> }
                @case ('waitR') { <span class="chip want">ESPERA LEER</span> }
                @case ('waitW') { <span class="chip want">ESPERA ESCRIBIR</span> }
                @case ('read') { <span class="chip act">LEYENDO</span> }
                @case ('write') { <span class="chip act">ESCRIBIENDO</span> }
                @case ('done') { <span class="chip">LISTO</span> }
              }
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
              <span class="chip act big">H{{ w + 1 }} escribe (exclusivo)</span>
            } @else if (readers().length > 0) {
              @for (r of readers(); track r) {
                <span class="chip act big">H{{ r + 1 }} lee</span>
              }
            } @else {
              <span class="free">— libre —</span>
            }
          </div>
          <div class="queues">
            <div class="q">
              <span class="q-label">esperan leer:</span>
              @for (id of waitRIds(); track id) {
                <span class="chip want">H{{ id + 1 }}</span>
              }
              @if (waitRIds().length === 0) { <span class="q-empty">—</span> }
            </div>
            <div class="q">
              <span class="q-label">esperan escribir:</span>
              @for (id of waitWIds(); track id) {
                <span class="chip want">H{{ id + 1 }}</span>
              }
              @if (waitWIds().length === 0) { <span class="q-empty">—</span> }
            </div>
          </div>
        </div>

        <!-- métricas -->
        <div class="side">
          <div class="metric"><span class="m-label">lecturas completadas</span><span class="m-val">{{ reads() }}</span></div>
          <div class="metric"><span class="m-label">escrituras completadas</span><span class="m-val">{{ writes() }}</span></div>
          <div class="metric"><span class="m-label">máx lectores a la vez</span><span class="m-val">{{ maxReaders() }}</span></div>
          <div class="metric" [class.alert]="starving()">
            <span class="m-label">peor espera de escritor</span>
            <span class="m-val">{{ (worstWait() / 1000).toFixed(1) }}s</span>
          </div>
        </div>
      </div>

      @if (starving()) {
        <div class="starve">
          <strong>Writer starvation</strong>: con prioridad a lectores y lecturas constantes, siempre
          hay ALGÚN lector adentro → el escritor nunca consigue exclusividad. El sistema progresa
          (safety y progreso globales OK) pero ese hilo espera sin cota: se viola la espera acotada.
          Probá cambiar a "prioridad escritores".
        </div>
      }

      <app-event-log [entries]="events()">
        <span empty>
          Tocá Reproducir. Regla: los lectores comparten (varios a la vez); el escritor exige el recurso vacío.
        </span>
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
  readonly events = signal<string[]>([]);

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
    this.logEv(
      p === 'readers'
        ? 'Prioridad lectores: un lector nuevo entra siempre que no haya escritor ADENTRO (aunque haya escritores esperando).'
        : 'Prioridad escritores: apenas un escritor se encola, los lectores nuevos esperan. Se drena a los lectores y el escritor pasa.',
    );
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó: otra vuelta de ROUND operaciones por hilo
      if (this.threads().every((t) => t.state === 'done')) {
        this.threads.set(this.fresh());
        this.logEv(`Otra ronda: cada hilo vuelve a hacer ${ROUND} operaciones.`);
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
              this.logEv(`H${th.id + 1} termina de <strong>escribir</strong> y libera el lock exclusivo.`);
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
        this.logEv(
          `H${id + 1} entra a <strong>escribir</strong> (esperó ${(th.wait / 1000).toFixed(1)}s): recurso exclusivo.`,
        );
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
      this.logEv(
        `<span class="evlog-end"><strong>Se pausó solo</strong>: cada hilo hizo sus ${ROUND} operaciones ` +
          `(${this.reads()} lecturas, ${this.writes()} escrituras; la peor espera de un escritor fue ` +
          `${(this.worstWait() / 1000).toFixed(1)} s). Reproducir arranca otra ronda.</span>`,
      );
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(html: string): void {
    this.events.update((e) => [...e.slice(-199), html]);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.threads.set(this.fresh());
    this.reads.set(0);
    this.writes.set(0);
    this.maxReaders.set(0);
    this.worstWait.set(0);
    this.events.set([]);
    this.waitR = [];
    this.waitW = [];
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
