import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Seg {
  kind: 'cpu' | 'io';
  ms: number;
}

type TaskState = 'ready' | 'running' | 'pending' | 'done';

interface Task {
  id: number;
  name: string;
  segs: Seg[];
  segIdx: number;
  segT: number;
  state: TaskState;
  waitT: number; // tiempo en la ready queue sin ser polleada
}

function mkTasks(): Task[] {
  const specs: { name: string; segs: Seg[] }[] = [
    {
      name: 'fetch_url',
      segs: [
        { kind: 'cpu', ms: 450 },
        { kind: 'io', ms: 1700 },
        { kind: 'cpu', ms: 550 },
      ],
    },
    {
      name: 'query_db',
      segs: [
        { kind: 'cpu', ms: 350 },
        { kind: 'io', ms: 1300 },
        { kind: 'cpu', ms: 450 },
      ],
    },
    {
      name: 'timer',
      segs: [
        { kind: 'cpu', ms: 300 },
        { kind: 'io', ms: 2100 },
        { kind: 'cpu', ms: 300 },
      ],
    },
  ];
  return specs.map((s, id) => ({
    id,
    name: s.name,
    segs: s.segs,
    segIdx: 0,
    segT: 0,
    state: 'ready' as TaskState,
    waitT: 0,
  }));
}

const ES = {
  ...COMMON_ES,
  title: 'El executor: 3 tareas, 1 solo hilo',
  lgCpu: 'CPU: la tarea corre',
  lgIo: 'esperando I/O: la tarea NO ocupa el hilo',
  /** nombre de cada tramo, por tarea */
  segLabels: [
    ['armar request', 'esperar la red', 'parsear respuesta'],
    ['preparar query', 'esperar la DB', 'mapear filas'],
    ['setup', 'sleep(2s).await', 'callback'],
  ],
  howSleeps: 'Cómo duerme timer',
  executor: 'EXECUTOR (1 hilo)',
  allDone: 'todas las tareas completadas',
  idleExec: 'ocioso: espera que el waker encole algo',
  notStarted: 'todavía no arrancó: las 3 tareas esperan en la ready queue',
  stuck: '<code>thread::sleep</code> NO devuelve Pending: el executor queda preso. Nadie más corre.',
  readyQueue: 'ready queue:',
  emptyQueue: 'vacía',
  done: 'completadas',
  time: 'tiempo',
  busy: 'hilo ocupado',
  exec: { dead: 'BLOQUEADO', act: 'POLLEANDO', ok: 'TERMINÓ', idle: 'OCIOSO' } as Record<string, string>,
  queued: 'EN COLA',
  blocksThread: 'BLOQUEA EL HILO',
  running: 'CORRIENDO',
  pending: 'PENDING · ESPERA I/O',
  ready: 'READY(VALOR)',
  logEmpty:
    'Tocá Reproducir. Fijate cómo el hilo salta de tarea en tarea: cada <code>.await</code> que da <code>Pending</code> le devuelve el control al executor.',
  setBlocking:
    'Ahora <code>timer</code> usa <code>std::thread::sleep</code> (bloqueante) en vez de <code>tokio::time::sleep(...).await</code>. Reset y mirá el desastre.',
  setAsync: '<code>timer</code> vuelve a usar el sleep async (devuelve Pending y libera el hilo).',
  poll: (name: string) => `executor hace <code>poll(${name})</code>: la tarea avanza hasta su próximo <code>.await</code>.`,
  pollBlocking: (name: string) =>
    `executor hace <code>poll(${name})</code>: en <code>thread::sleep</code> no hay ningún <code>.await</code>, así que no suelta el hilo hasta terminar.`,
  readyDone: (name: string) => `<code>${name}</code> devolvió <code>Ready</code>: tarea completada.`,
  pendingAt: (name: string, label: string) =>
    `<code>${name}</code> llegó a "${label}" → devuelve <code>Pending</code>, registra su <strong>waker</strong> y suelta el hilo.`,
  woken: (name: string) => `El I/O de <code>${name}</code> terminó: el <strong>waker</strong> la re-encola en la ready queue.`,
  finished: (s: string, pct: number, seq: string) =>
    `Las 3 tareas terminaron en <strong>${s}s</strong> con UN hilo (ocupado el ${pct}% del tiempo). Secuencial hubieran sido ~${seq}s.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'The executor: 3 tasks, a single thread',
  lgCpu: 'CPU: the task runs',
  lgIo: "waiting on I/O: the task DOESN'T hold the thread",
  segLabels: [
    ['build request', 'wait for the network', 'parse response'],
    ['prepare query', 'wait for the DB', 'map rows'],
    ['setup', 'sleep(2s).await', 'callback'],
  ],
  howSleeps: 'How timer sleeps',
  executor: 'EXECUTOR (1 thread)',
  allDone: 'all tasks completed',
  idleExec: 'idle: waiting for the waker to queue something',
  notStarted: 'not started yet: the 3 tasks wait in the ready queue',
  stuck: "<code>thread::sleep</code> DOESN'T return Pending: the executor is held hostage. Nothing else runs.",
  readyQueue: 'ready queue:',
  emptyQueue: 'empty',
  done: 'completed',
  time: 'time',
  busy: 'thread busy',
  exec: { dead: 'BLOCKED', act: 'POLLING', ok: 'FINISHED', idle: 'IDLE' },
  queued: 'QUEUED',
  blocksThread: 'BLOCKS THE THREAD',
  running: 'RUNNING',
  pending: 'PENDING · WAITING ON I/O',
  ready: 'READY(VALUE)',
  logEmpty:
    'Press Play. Watch how the thread jumps from task to task: every <code>.await</code> that yields <code>Pending</code> hands control back to the executor.',
  setBlocking:
    'Now <code>timer</code> uses <code>std::thread::sleep</code> (blocking) instead of <code>tokio::time::sleep(...).await</code>. Reset and watch the disaster.',
  setAsync: '<code>timer</code> goes back to the async sleep (it returns Pending and frees the thread).',
  poll: (name) => `the executor calls <code>poll(${name})</code>: the task runs until its next <code>.await</code>.`,
  pollBlocking: (name) =>
    `the executor calls <code>poll(${name})</code>: there is no <code>.await</code> at <code>thread::sleep</code>, so it doesn't let go of the thread until it finishes.`,
  readyDone: (name) => `<code>${name}</code> returned <code>Ready</code>: task completed.`,
  pendingAt: (name, label) =>
    `<code>${name}</code> reached "${label}" → returns <code>Pending</code>, registers its <strong>waker</strong> and lets go of the thread.`,
  woken: (name) => `<code>${name}</code>'s I/O finished: the <strong>waker</strong> puts it back in the ready queue.`,
  finished: (s, pct, seq) =>
    `The 3 tasks finished in <strong>${s}s</strong> with ONE thread (busy ${pct}% of the time). Sequentially it would have taken ~${seq}s.`,
};

type Text = typeof ES;

/**
 * El executor async: UN hilo polleando 3 tareas. Cada .await con Pending
 * devuelve el control; el waker re-encola cuando el I/O está listo.
 * Toggle: una tarea usa sleep BLOQUEANTE y congela a todas las demás.
 */
@Component({
  selector: 'app-async-detail',
  imports: [EventLog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">
            <span class="key cpu"></span>{{ t().lgCpu }} ·
            <span class="key io"></span>{{ t().lgIo }}
          </div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().howSleeps">
            <button type="button" [class.on]="!blocking()" [attr.aria-pressed]="!blocking()" (click)="blocking() && toggleBlocking()">sleep().await</button>
            <button type="button" [class.on]="blocking()" [class.bad]="blocking()" [attr.aria-pressed]="blocking()" (click)="!blocking() && toggleBlocking()">thread::sleep</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="board">
        <div class="left">
          <!-- executor -->
          <div class="exec" [attr.data-st]="execCls()">
            <div class="ex-head">
              <span class="ex-label">{{ t().executor }}</span>
              <span [class]="'chip ' + execCls()">{{ execLabel() }}</span>
            </div>
            <div class="ex-body">
              @if (current(); as c) {
                <span class="ex-task">poll({{ c.name }})</span>
              } @else if (allDone()) {
                <span class="ex-free">{{ t().allDone }}</span>
              } @else {
                <span class="ex-free">{{ simT() === 0 ? t().notStarted : t().idleExec }}</span>
              }
            </div>
            @if (stuck()) {
              <div class="ex-alert" [innerHTML]="t().stuck"></div>
            }
          </div>

          <!-- ready queue -->
          <div class="rq">
            <span class="rq-label">{{ t().readyQueue }}</span>
            @for (id of readyIds(); track id) {
              <span class="chip want">{{ taskName(id) }}</span>
            }
            @if (readyIds().length === 0) { <span class="rq-empty">{{ t().emptyQueue }}</span> }
          </div>

          <!-- métricas -->
          <div class="mets">
            <span class="met">{{ t().done }} <strong>{{ doneCount() }}/3</strong></span>
            <span class="met">{{ t().time }} <strong>{{ (simT() / 1000).toFixed(1) }}s</strong></span>
            <span class="met">{{ t().busy }} <strong>{{ utilization() }}%</strong></span>
          </div>
        </div>

        <!-- tareas -->
        <div class="tasks">
          @for (tk of tasks(); track tk.id) {
            <div class="task" [attr.data-st]="taskCls(tk)">
              <div class="t-head">
                <span class="t-name">{{ tk.name }}</span>
                <span [class]="'chip ' + taskCls(tk)">
                  @switch (tk.state) {
                    @case ('ready') { {{ t().queued }} }
                    @case ('running') { {{ taskCls(tk) === 'dead' ? t().blocksThread : t().running }} }
                    @case ('pending') { {{ t().pending }} }
                    @case ('done') { {{ t().ready }} }
                  }
                </span>
              </div>
              <div class="strip">
                @for (s of tk.segs; track $index; let i = $index) {
                  <div
                    [class]="'sg ' + segCls(tk, i)"
                    [style.flex]="s.ms"
                    [title]="segLabel(tk, i)"
                  >
                    <div class="seg-fill" [style.width.%]="segFill(tk, i)"></div>
                    <span class="seg-label">{{ segLabel(tk, i) }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      </div>

      <app-event-log [entries]="events()">
        <span empty [innerHTML]="t().logEmpty"></span>
      </app-event-log>
    </div>
  `,
  styles: `
    .key { display: inline-block; width: 18px; height: 9px; margin-right: 5px; border-radius: 2px; vertical-align: middle; }
    .key.cpu { background: var(--st-act); }
    .key.io { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 3px, #6b5118 3px, #6b5118 6px); }
    .seg button.on.bad { background: var(--st-dead); color: #fff; }

    .board { display: grid; grid-template-columns: 250px 1fr; gap: 12px; align-items: start; }
    .left { display: flex; flex-direction: column; gap: 8px; }
    .exec { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; transition: border-color 0.2s; }
    .exec[data-st='act'] { border-color: var(--st-act); background: var(--st-act-bg); }
    .exec[data-st='dead'] { border-color: var(--st-dead); background: var(--st-dead-bg); }
    .exec[data-st='ok'] { border-color: var(--st-ok); }
    .ex-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 6px; }
    .ex-label { font-size: 0.64rem; letter-spacing: 2px; color: var(--st-idle); font-weight: 800; }
    .ex-body { min-height: 30px; display: flex; align-items: center; }
    .ex-task { color: #fff; font-weight: 800; font-family: Consolas, monospace; font-size: 0.82rem; }
    .ex-free { color: var(--st-idle); font-style: italic; font-size: 0.78rem; }
    .ex-alert { margin-top: 8px; color: var(--st-dead-fg); font-size: 0.72rem; line-height: 1.45; }

    .rq { background: var(--w-card); border: 1px solid var(--border); border-radius: 9px; padding: 7px 10px; display: flex; gap: 5px; align-items: center; flex-wrap: wrap; min-height: 36px; }
    .rq-label { font-size: 0.68rem; color: var(--st-idle); }
    .rq-empty { font-size: 0.7rem; color: var(--st-idle); font-style: italic; }

    .mets { display: flex; flex-direction: column; gap: 5px; }
    .met { background: var(--w-card); border: 1px solid var(--border); border-radius: 8px; padding: 5px 10px; font-size: 0.74rem; color: var(--text-dim); }
    .met strong { color: var(--text); font-family: Consolas, monospace; margin-left: 6px; }

    .tasks { display: flex; flex-direction: column; gap: 10px; }
    .task { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 9px 11px; transition: border-color 0.2s; }
    .task[data-st='act'] { border-color: var(--st-act); }
    .task[data-st='want'] { border-color: var(--st-wait); border-style: dashed; }
    .task[data-st='dead'] { border-color: var(--st-dead); }
    .task[data-st='ok'] { border-color: var(--st-ok); }
    .t-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.8rem; margin-bottom: 7px; flex-wrap: wrap; }
    .t-name { font-weight: 800; font-family: Consolas, monospace; color: var(--text); }
    .t-state { color: var(--text-dim); font-size: 0.72rem; }
    .strip { display: flex; gap: 3px; height: 26px; }
    .sg { position: relative; border-radius: 5px; overflow: hidden; border: 1px solid var(--w-line); min-width: 40px; background: var(--w-stage); }
    .seg-fill { position: absolute; inset: 0 auto 0 0; }
    .sg.cpu .seg-fill { background: var(--st-act); opacity: 0.55; }
    .sg.io .seg-fill { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 4px, #6b5118 4px, #6b5118 8px); }
    /* thread::sleep: espera, pero sin soltar el hilo */
    .sg.blk .seg-fill { background: var(--st-dead); opacity: 0.45; }
    .seg-label { position: absolute; inset: 0; display: flex; align-items: center; padding-left: 6px; font-size: 0.6rem; color: var(--text); white-space: nowrap; overflow: hidden; }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
    }
  `,
})
export class AsyncDetail implements OnDestroy {

  readonly running = signal(false);
  readonly blocking = signal(false);
  readonly tasks = signal<Task[]>(mkTasks());
  readonly currentId = signal<number | null>(null);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });
  readonly simT = signal(0);
  readonly busyT = signal(0);

  readonly current = computed(() => {
    const id = this.currentId();
    return id === null ? null : this.tasks()[id];
  });
  readonly doneCount = computed(() => this.tasks().filter((t) => t.state === 'done').length);
  readonly allDone = computed(() => this.doneCount() === 3);
  readonly utilization = computed(() =>
    this.simT() === 0 ? 0 : Math.round((this.busyT() / this.simT()) * 100),
  );
  /** el executor está preso en un sleep bloqueante */
  taskCls(t: Task): string {
    if (t.state === 'done') return 'ok';
    if (t.state === 'running') return this.stuck() ? 'dead' : 'act';
    return t.state === 'ready' ? 'want' : 'idle';
  }
  readonly execCls = computed(() =>
    this.stuck() ? 'dead' : this.current() ? 'act' : this.allDone() ? 'ok' : 'idle',
  );
  readonly execLabel = computed(() => this.t().exec[this.execCls()]);

  readonly stuck = computed(() => {
    const c = this.current();
    return !!c && c.segs[c.segIdx]?.kind === 'io' && this.blocking() && c.id === 2 && c.state === 'running';
  });
  readonly readyIds = computed(() => {
    // refleja this.readyQueue (se recalcula porque tasks() cambia cada frame)
    this.tasks();
    return [...this.readyQueue];
  });

  private readyQueue: number[] = [];
  private rafId = 0;
  private lastTs = 0;

  constructor() {
    this.readyQueue = [0, 1, 2];
  }

  taskName(id: number): string {
    return this.tasks()[id].name;
  }

  /** con thread::sleep, el sleep de `timer` no es un .await: se queda con el hilo */
  private sleepsBlocking(t: Task): boolean {
    return this.blocking() && t.id === 2;
  }

  segCls(t: Task, i: number): 'cpu' | 'io' | 'blk' {
    return t.segs[i].kind === 'io' && this.sleepsBlocking(t) ? 'blk' : t.segs[i].kind;
  }

  segLabel(t: Task, i: number): string {
    const cls = this.segCls(t, i);
    if (cls === 'blk') return 'thread::sleep(2s)';
    return `${cls === 'io' ? 'I/O' : 'CPU'} · ${this.t().segLabels[t.id][i]}`;
  }

  segFill(t: Task, i: number): number {
    if (i < t.segIdx || t.state === 'done') return 100;
    if (i > t.segIdx) return 0;
    return Math.min(100, (t.segT / t.segs[i].ms) * 100);
  }

  toggleBlocking(): void {
    this.blocking.update((v) => !v);
    const b = this.blocking();
    // si `timer` estaba bloqueando el hilo en su I/O, ahora ese sleep pasa a ser async:
    // devuelve Pending y suelta el hilo (si no, nadie lo avanza y todo se congela)
    const cur = this.current();
    if (!b && cur?.id === 2 && cur.state === 'running' && cur.segs[cur.segIdx]?.kind === 'io') {
      this.tasks.update((ts) => ts.map((t) => (t.id === cur.id ? { ...t, state: 'pending' as TaskState } : t)));
      this.currentId.set(null);
    }
    this.logEv((t) => (b ? t.setBlocking : t.setAsync));
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      if (this.allDone()) this.reset();
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;

    const ts = this.tasks().map((t) => ({ ...t }));
    if (!ts.every((t) => t.state === 'done')) {
      this.simT.update((v) => v + dt);
    }

    // el executor toma trabajo si está libre
    if (this.currentId() === null && this.readyQueue.length > 0) {
      const id = this.readyQueue.shift()!;
      this.currentId.set(id);
      ts[id].state = 'running';
      const name = ts[id].name;
      const blocks = this.sleepsBlocking(ts[id]) && ts[id].segIdx === 0;
      this.logEv((x) => (blocks ? x.pollBlocking(name) : x.poll(name)));
    }

    // avanzar la tarea que tiene el hilo
    const curId = this.currentId();
    if (curId !== null) {
      this.busyT.update((v) => v + dt);
      const t = ts[curId];
      const seg = t.segs[t.segIdx];
      const isBlockingIo = seg.kind === 'io' && this.sleepsBlocking(t);
      if (seg.kind === 'cpu' || isBlockingIo) {
        t.segT += dt;
        if (t.segT >= seg.ms) {
          t.segIdx++;
          t.segT = 0;
          if (t.segIdx >= t.segs.length) {
            t.state = 'done';
            this.currentId.set(null);
            const name = t.name;
            this.logEv((x) => x.readyDone(name));
          } else if (t.segs[t.segIdx].kind === 'io' && !this.sleepsBlocking(t)) {
            t.state = 'pending';
            this.currentId.set(null);
            const { name, id, segIdx } = t;
            this.logEv((x) => x.pendingAt(name, x.segLabels[id][segIdx]));
          }
          // si el próximo seg es cpu (o io bloqueante), sigue corriendo
        }
      }
    }

    // el I/O de las tareas Pending avanza en paralelo (kernel/timer, no el executor)
    for (const t of ts) {
      if (t.state !== 'pending') continue;
      t.segT += dt;
      const seg = t.segs[t.segIdx];
      if (t.segT >= seg.ms) {
        t.segIdx++;
        t.segT = 0;
        t.state = 'ready';
        this.readyQueue.push(t.id);
        const name = t.name;
        this.logEv((x) => x.woken(name));
      }
    }

    const done = ts.every((t) => t.state === 'done');
    this.tasks.set(ts);
    if (done) {
      this.running.set(false);
      const s = (this.simT() / 1000).toFixed(1);
      const pct = this.utilization();
      const seq = this.seqTotal();
      this.logEv((x) => x.finished(s, pct, seq));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private seqTotal(): string {
    const total = mkTasks().reduce((acc, t) => acc + t.segs.reduce((a, s) => a + s.ms, 0), 0);
    return (total / 1000).toFixed(1);
  }

  private logEv(f: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), f]);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.tasks.set(mkTasks());
    this.currentId.set(null);
    this.readyQueue = [0, 1, 2];
    this.log.set([]);
    this.simT.set(0);
    this.busyT.set(0);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
