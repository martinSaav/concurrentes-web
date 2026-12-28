import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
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
  slot: number; // lugar adentro del recurso mientras lee
}

const NT = 6;
/** operaciones (lecturas o escrituras) de cada hilo por ronda: después el widget se pausa solo */
const ROUND = 4;
/** a partir de cuánto esperar un escritor lo contamos como starvation */
const STARVE_MS = 8000;

/* geometría del SVG: hilos a la izquierda, dos colas (leer / escribir) y el
   recurso a la derecha; en el celular, todo más angosto */
interface Geo {
  W: number;
  lobbyX: number;
  laneX0: number;
  door: number;
  roomR: number;
  qPitch: number;
  gap: number; // separación entre lectores adentro
  r: number;
}
const WIDE: Geo = { W: 640, lobbyX: 60, laneX0: 120, door: 400, roomR: 616, qPitch: 38, gap: 50, r: 15 };
const NARROW: Geo = { W: 420, lobbyX: 34, laneX0: 62, door: 236, roomR: 408, qPitch: 30, gap: 42, r: 13 };
const NARROW_MQ = '(max-width: 720px)';
const H = 276;
const LANE_R = 98; // fila de los que quieren leer
const LANE_W = 176; // fila de los que quieren escribir
const lobbyY = (i: number) => 36 + i * 38;

const ES = {
  ...COMMON_ES,
  title: 'RwLock: muchos lectores O un escritor',
  caption:
    'Subí el % de lecturas con <strong>prioridad a lectores</strong> y mirá cuánto espera el escritor. Cada hilo hace 4 operaciones y el widget se pausa.',
  policy: 'Política',
  readersFirst: 'Prioridad lectores',
  writersFirst: 'Prioridad escritores',
  pctReads: '% de accesos que son lecturas:',
  th: 'H',
  diagram: 'Seis hilos que quieren leer o escribir un recurso protegido por un RwLock: entran varios lectores juntos o un solo escritor.',
  threads: 'hilos',
  wantRead: 'quieren leer',
  wantWrite: 'quieren escribir',
  modeRead: (n: number) => `${n} ${n === 1 ? 'lector' : 'lectores'}`,
  modeWrite: '1 escritor',
  modeFree: 'libre',
  lgThink: 'piensa',
  lgReader: 'lector',
  lgWriter: 'escritor',
  lgWait: 'espera',
  lgInside: 'adentro',
  lgDone: 'terminó',
  lgWaitS: 'segundos esperando',
  readsDone: 'lecturas',
  writesDone: 'escrituras',
  maxReaders: 'máx. lectores juntos',
  worstWait: 'peor espera de escritor',
  idle: 'Tocá Reproducir. Los lectores comparten el recurso; el escritor lo necesita <strong>vacío</strong>.',
  starve:
    '<strong>Writer starvation</strong>: siempre hay algún lector adentro y el escritor no entra nunca. El sistema avanza, pero ese hilo espera sin cota. Probá <strong>prioridad escritores</strong>.',
  setReaders: '<strong>Prioridad lectores</strong>: un lector nuevo entra mientras no haya un escritor <strong>adentro</strong>, aunque haya escritores esperando.',
  setWriters: '<strong>Prioridad escritores</strong>: apenas un escritor hace cola, los lectores nuevos esperan. Los de adentro salen y el escritor pasa.',
  again: `Otra ronda: cada hilo vuelve a hacer ${ROUND} operaciones.`,
  wroteDone: (n: number) => `<strong>H${n}</strong> termina de escribir y libera el lock.`,
  readPast: (n: number, w: number) =>
    `<strong>H${n}</strong> entra a leer aunque <strong>H${w}</strong> espera para escribir: con prioridad a lectores, se le adelanta.`,
  enterWrite: (n: number, s: string) => `<strong>H${n}</strong> entra a escribir solo, después de esperar <strong>${s}s</strong>.`,
  allDone: (r: number, w: number, s: string) =>
    `Se pausó solo: ${r} lecturas y ${w} escrituras; la peor espera de un escritor fue <strong>${s}s</strong>. Reproducir arranca otra ronda.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'RwLock: many readers OR one writer',
  caption:
    'Raise the % of reads with <strong>readers first</strong> and watch how long the writer waits. Each thread does 4 operations, then the widget pauses.',
  policy: 'Policy',
  readersFirst: 'Readers first',
  writersFirst: 'Writers first',
  pctReads: '% of accesses that are reads:',
  th: 'T',
  diagram: 'Six threads that want to read or write a resource guarded by an RwLock: several readers get in together, or a single writer.',
  threads: 'threads',
  wantRead: 'want to read',
  wantWrite: 'want to write',
  modeRead: (n) => `${n} ${n === 1 ? 'reader' : 'readers'}`,
  modeWrite: '1 writer',
  modeFree: 'free',
  lgThink: 'thinking',
  lgReader: 'reader',
  lgWriter: 'writer',
  lgWait: 'waiting',
  lgInside: 'inside',
  lgDone: 'done',
  lgWaitS: 'seconds waiting',
  readsDone: 'reads',
  writesDone: 'writes',
  maxReaders: 'max readers together',
  worstWait: 'worst writer wait',
  idle: 'Press Play. Readers share the resource; the writer needs it <strong>empty</strong>.',
  starve:
    '<strong>Writer starvation</strong>: there is always some reader inside and the writer never gets in. The system moves on, but that thread waits without bound. Try <strong>writers first</strong>.',
  setReaders: '<strong>Readers first</strong>: a new reader gets in as long as no writer is <strong>inside</strong>, even if writers are waiting.',
  setWriters: '<strong>Writers first</strong>: as soon as a writer queues up, new readers wait. The ones inside leave and the writer goes in.',
  again: `Another round: each thread does ${ROUND} operations again.`,
  wroteDone: (n) => `<strong>T${n}</strong> finishes writing and releases the lock.`,
  readPast: (n, w) =>
    `<strong>T${n}</strong> gets in to read even though <strong>T${w}</strong> is waiting to write: with readers first, it cuts in line.`,
  enterWrite: (n, s) => `<strong>T${n}</strong> gets in to write alone, after waiting <strong>${s}s</strong>.`,
  allDone: (r, w, s) =>
    `It paused by itself: ${r} reads and ${w} writes; the worst writer wait was <strong>${s}s</strong>. Play starts another round.`,
};

type Text = typeof ES;

/**
 * RwLock dibujado: seis hilos (círculo = lector, cuadrado = escritor) que
 * hacen cola para leer o escribir. Adentro del recurso entran varios
 * lectores juntos o un único escritor. El slider de % de lecturas y la
 * política de prioridad provocan (o evitan) el starvation del escritor,
 * que se ve en el contador de segundos sobre su ficha.
 */
@Component({
  selector: 'app-rwlock-detail',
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

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram">
          <!-- lobby -->
          <rect class="zone" [attr.x]="G().lobbyX - G().r - 9" y="14" [attr.width]="2 * G().r + 18" [attr.height]="h - 44" rx="12" />
          <text class="zl" [attr.x]="G().lobbyX" [attr.y]="h - 10">{{ t().threads }}</text>
          @for (y of homes; track y) {
            <circle class="home" [attr.cx]="G().lobbyX" [attr.cy]="y" [attr.r]="G().r" />
          }

          <!-- colas -->
          @for (ln of lanes(); track ln.y) {
            <rect class="lane" [attr.x]="G().laneX0" [attr.y]="ln.y - G().r - 7" [attr.width]="G().door - G().laneX0 - 4" [attr.height]="2 * G().r + 14" rx="9" />
            <text class="zl ll" [attr.x]="G().laneX0 + 4" [attr.y]="ln.y - G().r - 12">{{ ln.label }}</text>
          }

          <!-- el recurso -->
          <g class="room" [attr.data-st]="writer() !== null ? 'write' : readers() > 0 ? 'read' : 'idle'">
            <rect class="room-bg" [attr.x]="G().door" y="14" [attr.width]="G().roomR - G().door" [attr.height]="h - 44" rx="12" />
            <text class="zl code" [attr.x]="roomCx()" [attr.y]="h - 10">RwLock&lt;T&gt;</text>
            <text class="mode" [attr.x]="roomCx()" y="48">{{ modeText() }}</text>
          </g>
          <line class="doorway" [attr.x1]="G().door" [attr.y1]="LR - G().r - 4" [attr.x2]="G().door" [attr.y2]="LW + G().r + 4" />

          <!-- hilos -->
          @for (th of threads(); track th.id; let i = $index) {
            <g class="tok" [attr.data-st]="th.state" [style.transform]="tr(pos()[i].x, pos()[i].y)">
              @if (th.state === 'waitW' || th.state === 'write') {
                <rect class="body" [attr.x]="-G().r" [attr.y]="-G().r" [attr.width]="2 * G().r" [attr.height]="2 * G().r" rx="4" />
              } @else {
                <circle class="body" [attr.r]="G().r" />
              }
              @if (th.state === 'idle') {
                <circle
                  class="ring"
                  [attr.r]="G().r + 4"
                  [attr.stroke-dasharray]="ringC()"
                  [attr.stroke-dashoffset]="ringC() * (1 - th.t / th.dur)"
                  transform="rotate(-90)"
                />
              }
              <text class="tl" y="4">{{ t().th }}{{ th.id + 1 }}</text>
              @if (th.state === 'waitW') {
                <g class="ws" [class.bad]="th.wait > starveMs" [attr.transform]="'translate(0,' + (-G().r - 12) + ')'">
                  <rect x="-17" y="-8" width="34" height="15" rx="5" />
                  <text y="3">{{ (th.wait / 1000).toFixed(1) }}s</text>
                </g>
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw think"></i>{{ t().lgThink }}</span>
          <span><i class="sw rd"></i>{{ t().lgReader }}</span>
          <span><i class="sw wr"></i>{{ t().lgWriter }}</span>
          <span><i class="sw wait"></i>{{ t().lgWait }}</span>
          <span><i class="sw act"></i>{{ t().lgInside }}</span>
          <span><i class="sw ok"></i>{{ t().lgDone }}</span>
          <span><i class="sw secs">2.4s</i>{{ t().lgWaitS }}</span>
        </div>
      </div>

      <div class="mets">
        <div class="stat"><div class="s-k">{{ t().readsDone }}</div><div class="s-v">{{ reads() }}</div></div>
        <div class="stat"><div class="s-k">{{ t().writesDone }}</div><div class="s-v">{{ writes() }}</div></div>
        <div class="stat"><div class="s-k">{{ t().maxReaders }}</div><div class="s-v">{{ maxReaders() }}</div></div>
        <div class="stat" [class.bad]="worstWait() > starveMs">
          <div class="s-k">{{ t().worstWait }}</div>
          <div class="s-v">{{ (worstWait() / 1000).toFixed(1) }}s</div>
        </div>
      </div>

      <div class="st-line" [class.alarm]="starving()" [innerHTML]="statusMsg()"></div>
    </div>
  `,
  styles: `
    .sliders { margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.82rem; color: var(--text-dim); flex-wrap: wrap; }
    .sliders strong { color: var(--text); font-family: Consolas, monospace; }
    .sliders input { accent-color: var(--st-act); width: 200px; }

    svg { display: block; width: 100%; height: auto; }
    .zone { fill: none; stroke: var(--w-line); stroke-dasharray: 4 4; }
    .home { fill: none; stroke: var(--w-line); stroke-dasharray: 3 3; }
    .zl { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .zl.ll { text-anchor: start; }
    .zl.code { font-family: Consolas, monospace; }
    .lane { fill: #0f141b; stroke: var(--w-line); }

    .room-bg { fill: #0f141b; stroke: var(--st-idle-line); stroke-width: 2; stroke-dasharray: 6 4; transition: fill 0.2s, stroke 0.2s; }
    .room[data-st='read'] .room-bg, .room[data-st='write'] .room-bg { fill: var(--st-act-bg); stroke: var(--st-act); stroke-dasharray: none; }
    .room[data-st='write'] .room-bg { stroke-width: 3; }
    .mode { fill: var(--text-dim); font: 800 15px Consolas, monospace; text-anchor: middle; }
    .room[data-st='read'] .mode, .room[data-st='write'] .mode { fill: var(--st-act-fg); }
    .doorway { stroke: var(--w-stage); stroke-width: 5; }

    .tok { transition: transform 0.45s ease; }
    .body { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.2s, stroke 0.2s; }
    .tok[data-st='waitR'] .body, .tok[data-st='waitW'] .body { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }
    .tok[data-st='read'] .body, .tok[data-st='write'] .body { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .tok[data-st='done'] .body { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .ring { fill: none; stroke: var(--st-idle); stroke-width: 2.5; stroke-linecap: round; opacity: 0.8; }
    .tl { fill: #e6edf3; font-size: 11px; font-weight: 800; text-anchor: middle; }
    .ws rect { fill: #0d1117; stroke: var(--st-wait); }
    .ws text { fill: var(--st-wait-fg); font: 700 10px Consolas, monospace; text-anchor: middle; }
    .ws.bad rect { stroke: var(--st-dead); }
    .ws.bad text { fill: var(--st-dead-fg); }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.think { border-color: var(--st-idle); background: var(--w-card); }
    .sw.rd { border-color: var(--text-dim); }
    .sw.wr { border-color: var(--text-dim); border-radius: 2px; }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .sw.secs { width: auto; height: auto; padding: 0 5px; border-width: 1px; border-color: var(--st-wait); border-radius: 5px; background: #0d1117; color: var(--st-wait-fg); font: 700 0.66rem Consolas, monospace; font-style: normal; }

    .mets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .mets .stat { flex: 1; min-width: 110px; }
    .s-v { font: 800 1.05rem Consolas, monospace; color: var(--text); }
    .stat.bad { border-color: var(--st-dead); }
    .stat.bad .s-v { color: var(--st-dead-fg); }
    .st-line { margin-top: 10px; min-height: 2.8em; font-size: 0.86rem; line-height: 1.5; color: var(--text-dim); }
    .st-line strong { color: var(--text); }
    .st-line.alarm { background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 8px; padding: 8px 12px; color: var(--st-dead-fg); }

    @media (max-width: 720px) {
      .zl { font-size: 12px; }
      .mode { font-size: 16px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tok, .body, .room-bg { transition: none; }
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
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);
  // colas FIFO (orden de llegada)
  readonly waitR = signal<number[]>([]);
  readonly waitW = signal<number[]>([]);

  readonly h = H;
  readonly LR = LANE_R;
  readonly LW = LANE_W;
  readonly starveMs = STARVE_MS;
  readonly homes = Array.from({ length: NT }, (_, i) => lobbyY(i));

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly roomCx = computed(() => (this.G().door + this.G().roomR) / 2);
  readonly ringC = computed(() => 2 * Math.PI * (this.G().r + 4));
  readonly lanes = computed(() => {
    const t = this.t();
    return [
      { y: LANE_R, label: t.wantRead },
      { y: LANE_W, label: t.wantWrite },
    ];
  });

  readonly readers = computed(() => this.threads().filter((t) => t.state === 'read').length);
  readonly writer = computed(() => this.threads().find((t) => t.state === 'write')?.id ?? null);
  /** solo si lo demoran los lectores: un escritor también puede esperar mucho atrás de otros escritores */
  readonly starving = computed(
    () =>
      this.policy() === 'readers' &&
      this.readers() > 0 &&
      this.threads().some((t) => t.state === 'waitW' && t.wait > STARVE_MS),
  );
  readonly modeText = computed(() => {
    const t = this.t();
    if (this.writer() !== null) return t.modeWrite;
    const n = this.readers();
    return n > 0 ? t.modeRead(n) : t.modeFree;
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.starving()) return t.starve;
    const m = this.msg();
    return m ? m(t) : t.idle;
  });

  /** dónde se dibuja cada hilo según su estado */
  readonly pos = computed(() => {
    const g = this.G();
    const cx = this.roomCx();
    const qr = this.waitR();
    const qw = this.waitW();
    const laneX = (k: number) => g.door - g.r - 12 - Math.max(k, 0) * g.qPitch;
    return this.threads().map((th) => {
      switch (th.state) {
        case 'waitR':
          return { x: laneX(qr.indexOf(th.id)), y: LANE_R };
        case 'waitW':
          return { x: laneX(qw.indexOf(th.id)), y: LANE_W };
        case 'write':
          return { x: cx, y: (LANE_R + LANE_W) / 2 + 8 };
        case 'read':
          // dos filas de tres lugares
          return { x: cx + ((th.slot % 3) - 1) * g.gap, y: (th.slot < 3 ? LANE_R : LANE_W) + 4 };
        default:
          return { x: g.lobbyX, y: lobbyY(th.id) };
      }
    });
  });

  private rafId = 0;
  private lastTs = 0;

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  private fresh(): Th[] {
    return Array.from({ length: NT }, (_, id) => ({
      id,
      state: 'idle' as RState,
      t: 0,
      dur: 300 + Math.random() * 1400,
      wait: 0,
      left: ROUND,
      slot: 0,
    }));
  }

  setPct(ev: Event): void {
    this.pctReaders.set(+(ev.target as HTMLInputElement).value);
  }

  setPolicy(p: 'readers' | 'writers'): void {
    if (this.policy() === p) return;
    this.policy.set(p);
    this.msg.set((t) => (p === 'readers' ? t.setReaders : t.setWriters));
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó: otra vuelta de ROUND operaciones por hilo
      if (this.threads().every((t) => t.state === 'done')) {
        this.threads.set(this.fresh());
        this.msg.set((t) => t.again);
      }
      if (!this.msg()) this.msg.set((t) => (this.policy() === 'readers' ? t.setReaders : t.setWriters));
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
    const waitR = [...this.waitR()];
    const waitW = [...this.waitW()];

    for (const th of ths) {
      switch (th.state) {
        case 'idle':
          th.t += dt;
          if (th.t >= th.dur) {
            const wantsRead = Math.random() * 100 < this.pctReaders();
            th.state = wantsRead ? 'waitR' : 'waitW';
            th.wait = 0;
            (wantsRead ? waitR : waitW).push(th.id);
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
              this.msg.set((t) => t.wroteDone(n));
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
      const writerWaiting = waitW.length > 0;
      // escritor: solo con el recurso totalmente vacío y, con prioridad a lectores, sin lectores en la cola
      if (writerWaiting && readersActive === 0 && (this.policy() === 'writers' || waitR.length === 0)) {
        const id = waitW.shift()!;
        const th = ths[id];
        th.state = 'write';
        th.t = 0;
        th.dur = 1000 + Math.random() * 900;
        const s = (th.wait / 1000).toFixed(1);
        this.msg.set((t) => t.enterWrite(id + 1, s));
      } else if (!writerWaiting || this.policy() === 'readers') {
        // lectores: entran todos los que esperan (si la política lo permite)
        while (waitR.length > 0) {
          const id = waitR.shift()!;
          const th = ths[id];
          const used = new Set(ths.filter((x) => x.state === 'read').map((x) => x.slot));
          let s = 0;
          while (used.has(s)) s++;
          th.slot = s;
          th.state = 'read';
          th.t = 0;
          th.dur = 700 + Math.random() * 900;
          if (writerWaiting) {
            const w = waitW[0] + 1;
            this.msg.set((t) => t.readPast(id + 1, w));
          }
        }
      }
    }
    const nowReaders = ths.filter((t) => t.state === 'read').length;
    this.maxReaders.update((m) => Math.max(m, nowReaders));

    this.threads.set(ths);
    this.waitR.set(waitR);
    this.waitW.set(waitW);
    if (ths.every((t) => t.state === 'done')) {
      this.running.set(false);
      const r = this.reads();
      const w = this.writes();
      const s = (this.worstWait() / 1000).toFixed(1);
      this.msg.set((t) => t.allDone(r, w, s));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.threads.set(this.fresh());
    this.reads.set(0);
    this.writes.set(0);
    this.maxReaders.set(0);
    this.worstWait.set(0);
    this.msg.set(null);
    this.waitR.set([]);
    this.waitW.set([]);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
