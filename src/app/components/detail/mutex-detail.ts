import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type TState = 'think' | 'wait' | 'cs' | 'done';

/** accesos a la sección crítica de cada hilo por ronda: después el widget se pausa solo */
const ROUND = 2;
const NT = 4;
const POP_MS = 1100;

interface Th {
  id: number;
  state: TState;
  t: number; // ms en el estado actual
  dur: number; // duración del estado actual
  snapshot: number | null; // valor leído al entrar a la CS
  left: number; // accesos que le quedan en esta ronda
  slot: number; // lugar adentro de la sala, por si hay más de uno
}

/** "+1", "+2" o "✗" que sube desde el contador cuando alguien escribe */
interface Pop {
  id: number;
  ok: boolean;
  text: string;
  born: number;
}

/* geometría del SVG: hilos a la izquierda, cola del lock en el medio y la
   sala (sección crítica) a la derecha; en el celular, todo más angosto */
interface Geo {
  W: number;
  lobbyX: number;
  laneX0: number;
  door: number; // x de la puerta (pared izquierda de la sala)
  roomR: number; // x de la pared derecha
  qPitch: number;
  spread: number; // separación de los hilos adentro sin mutex
  r: number; // radio de cada hilo
}
const WIDE: Geo = { W: 640, lobbyX: 66, laneX0: 168, door: 410, roomR: 616, qPitch: 44, spread: 46, r: 18 };
const NARROW: Geo = { W: 420, lobbyX: 40, laneX0: 82, door: 236, roomR: 408, qPitch: 38, spread: 38, r: 16 };
const NARROW_MQ = '(max-width: 720px)';
const H = 244;
const MID = 122; // fila de la cola y de la puerta
const IN_Y = 168; // fila de los hilos adentro de la sala
const lobbyY = (i: number) => 50 + i * 48;

const ES = {
  ...COMMON_ES,
  title: 'Mutex en acción: 4 hilos, una sección crítica',
  caption:
    'Cada hilo entra 2 veces a la sala y el widget se pausa. Click en un hilo para mandarlo ya. Probá <strong>sin mutex</strong> y mirá el contador.',
  mutualExclusion: 'Exclusión mutua',
  withMutex: 'Con mutex',
  noMutex: 'Sin mutex',
  th: 'H',
  diagram: 'Cuatro hilos que entran de a uno a la sección crítica para incrementar un contador; los demás esperan en la cola del lock.',
  tokAria: (n: number, st: string, send: boolean) => `H${n}: ${st}${send ? '. Mandarlo ya a la sección crítica' : ''}`,
  threads: 'hilos',
  lane: 'cola del lock',
  cs: 'sección crítica',
  counter: 'contador',
  lgThink: 'piensa',
  lgWait: 'espera el lock',
  lgCs: 'en la sección crítica',
  lgDone: 'terminó',
  lgRead: 'valor que leyó',
  increments: 'incrementos',
  lost: 'updates perdidos',
  violations: 'violaciones',
  idle: 'Tocá Reproducir. Los hilos piensan un rato y después quieren entrar a la sección crítica a hacer <code>contador += 1</code>.',
  again: `Otra ronda: cada hilo vuelve a entrar ${ROUND} veces.`,
  setWith: '<strong>Con mutex</strong>: para entrar hay que tomar el lock; el resto espera en la cola.',
  setWithout: '<strong>Sin mutex</strong>: los hilos entran directo. Mirá qué pasa cuando se superponen.',
  enterNoLock: (n: number, v: number) => `<strong>H${n}</strong> entra sin lock y lee <strong>${v}</strong>.`,
  acquire: (n: number, v: number) => `<strong>H${n}</strong> toma el lock y entra (lee ${v}).`,
  blocked: (n: number, holder: number) => `<strong>H${n}</strong> pide el lock, pero lo tiene H${holder}: se <strong>bloquea</strong> en la cola.`,
  lostWrite: (n: number, w: number, before: number) =>
    `<strong>H${n}</strong> escribe ${w}, pero el contador ya valía ${before}: <strong>update perdido</strong>.`,
  /** alguien había bajado el contador con un valor viejo: esta escritura lo sube de golpe */
  jumpWrite: (n: number, w: number, before: number) =>
    `<strong>H${n}</strong> escribe ${w} y pisa el ${before} que había: el contador salta, y el incremento que lo había dejado en ${before} <strong>se pierde</strong>.`,
  write: (n: number, w: number) => `<strong>H${n}</strong> escribe <strong>${w}</strong> y sale.`,
  handoff: (n: number, w: number) => `H${n} sale y el lock pasa al primero de la cola: <strong>H${w}</strong> entra.`,
  allDone: (c: number, e: number) =>
    `Se pausó solo: <strong>${e}</strong> incrementos y el contador quedó en <strong>${c}</strong>. Reproducir arranca otra ronda.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Mutex in action: 4 threads, one critical section',
  caption:
    'Each thread enters the room 2 times, then the widget pauses. Click a thread to send it right away. Try <strong>no mutex</strong> and watch the counter.',
  mutualExclusion: 'Mutual exclusion',
  withMutex: 'With mutex',
  noMutex: 'No mutex',
  th: 'T',
  diagram: 'Four threads that enter the critical section one at a time to increment a counter; the rest wait in the lock queue.',
  tokAria: (n, st, send) => `T${n}: ${st}${send ? '. Send it to the critical section now' : ''}`,
  threads: 'threads',
  lane: 'lock queue',
  cs: 'critical section',
  counter: 'counter',
  lgThink: 'thinking',
  lgWait: 'waits for the lock',
  lgCs: 'in the critical section',
  lgDone: 'done',
  lgRead: 'value it read',
  increments: 'increments',
  lost: 'lost updates',
  violations: 'violations',
  idle: 'Press Play. The threads think for a while and then want to enter the critical section to run <code>counter += 1</code>.',
  again: `Another round: each thread enters ${ROUND} times again.`,
  setWith: '<strong>With mutex</strong>: entering requires the lock; the rest wait in the queue.',
  setWithout: '<strong>No mutex</strong>: threads walk straight in. Watch what happens when they overlap.',
  enterNoLock: (n, v) => `<strong>T${n}</strong> walks in without the lock and reads <strong>${v}</strong>.`,
  acquire: (n, v) => `<strong>T${n}</strong> takes the lock and enters (reads ${v}).`,
  blocked: (n, holder) => `<strong>T${n}</strong> asks for the lock, but T${holder} holds it: it <strong>blocks</strong> in the queue.`,
  lostWrite: (n, w, before) =>
    `<strong>T${n}</strong> writes ${w}, but the counter was already ${before}: <strong>lost update</strong>.`,
  jumpWrite: (n, w, before) =>
    `<strong>T${n}</strong> writes ${w} over the ${before} it finds: the counter jumps, and the increment that had left it at ${before} <strong>is lost</strong>.`,
  write: (n, w) => `<strong>T${n}</strong> writes <strong>${w}</strong> and leaves.`,
  handoff: (n, w) => `T${n} leaves and the lock goes to the first one in the queue: <strong>T${w}</strong> enters.`,
  allDone: (c, e) =>
    `It paused by itself: <strong>${e}</strong> increments and the counter ended at <strong>${c}</strong>. Play starts another round.`,
};

type Text = typeof ES;

/**
 * Exclusión mutua dibujada: cada hilo es una ficha que va del "lobby"
 * (piensa) a la cola del lock y de ahí a la sala de la sección crítica,
 * donde lee el contador y al salir escribe lectura + 1. Con mutex entra
 * uno solo (FIFO); sin mutex entran todos y los incrementos se pisan
 * (lost updates reales, se ven como ✗ que sube desde el contador).
 */
@Component({
  selector: 'app-mutex-detail',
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
          <div class="seg" role="group" [attr.aria-label]="t().mutualExclusion">
            <button type="button" [class.on]="withMutex()" [attr.aria-pressed]="withMutex()" (click)="setMutex(true)">{{ t().withMutex }}</button>
            <button type="button" [class.on]="!withMutex()" [attr.aria-pressed]="!withMutex()" (click)="setMutex(false)">{{ t().noMutex }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="group" [attr.aria-label]="t().diagram">
          <!-- lobby -->
          <rect class="zone" [attr.x]="G().lobbyX - G().r - 10" y="14" [attr.width]="2 * G().r + 20" [attr.height]="h - 42" rx="12" />
          <text class="zl" [attr.x]="G().lobbyX" y="236">{{ t().threads }}</text>
          @for (y of homes; track y) {
            <circle class="home" [attr.cx]="G().lobbyX" [attr.cy]="y" [attr.r]="G().r" />
          }

          <!-- cola del lock -->
          <g class="lane" [class.off]="!withMutex()">
            <rect [attr.x]="G().laneX0" [attr.y]="mid - G().r - 8" [attr.width]="G().door - G().laneX0 - 6" [attr.height]="2 * G().r + 16" rx="10" />
            <text class="zl" [attr.x]="(G().laneX0 + G().door) / 2" [attr.y]="mid + G().r + 24">{{ t().lane }}</text>
          </g>

          <!-- sala: la sección crítica -->
          <g class="room" [attr.data-st]="roomSt()">
            <rect class="room-bg" [attr.x]="G().door" y="14" [attr.width]="G().roomR - G().door" [attr.height]="h - 42" rx="12" />
            <text class="zl" [attr.x]="roomCx()" y="236">{{ t().cs }}</text>
            <text class="cnt-k" [attr.x]="roomCx()" y="42">{{ t().counter }}</text>
            <text class="cnt" [class.bad]="lost() > 0" [attr.x]="roomCx()" y="82">{{ counter() }}</text>
          </g>
          <!-- puerta: hueco en la pared con el candado encima -->
          <line class="doorway" [attr.x1]="G().door" [attr.y1]="mid - G().r - 6" [attr.x2]="G().door" [attr.y2]="mid + G().r + 6" />
          @if (withMutex()) {
            <g class="lock" [class.held]="holder() !== null" [style.transform]="tr(G().door, mid - G().r - 22)">
              <path [attr.d]="holder() !== null ? 'M-6 1 v-5 a6 6 0 0 1 12 0 v5' : 'M-6 -3 v-5 a6 6 0 0 1 12 0 v1'" />
              <rect x="-10" y="0" width="20" height="15" rx="3" />
            </g>
          }

          @for (p of lastPop(); track p.id) {
            <text class="pop" [class.ok]="p.ok" [attr.x]="roomCx() + 44" y="66">{{ p.text }}</text>
          }

          <!-- hilos -->
          @for (th of threads(); track th.id; let i = $index) {
            <g
              class="tok"
              [attr.data-st]="th.state"
              [style.transform]="tr(pos()[i].x, pos()[i].y)"
              role="button"
              tabindex="0"
              [attr.aria-label]="tokLabel(th)"
              (click)="poke(th.id)"
              (keydown.enter)="poke(th.id)"
              (keydown.space)="poke(th.id); $event.preventDefault()"
            >
              <circle class="body" [attr.r]="G().r" />
              @if (th.state === 'think') {
                <circle
                  class="ring"
                  [attr.r]="G().r + 4"
                  [attr.stroke-dasharray]="ringC()"
                  [attr.stroke-dashoffset]="ringC() * (1 - th.t / th.dur)"
                  transform="rotate(-90)"
                />
              }
              <text class="tl" y="4">{{ t().th }}{{ th.id + 1 }}</text>
              @if (th.snapshot !== null) {
                <g class="read" [class.clash]="clash()" [attr.transform]="'translate(' + (G().r - 2) + ',' + (-G().r - 4) + ')'">
                  <rect x="-11" y="-9" width="22" height="16" rx="5" />
                  <text y="3">{{ th.snapshot }}</text>
                </g>
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw think"></i>{{ t().lgThink }}</span>
          <span><i class="sw wait"></i>{{ t().lgWait }}</span>
          <span><i class="sw act"></i>{{ t().lgCs }}</span>
          <span><i class="sw ok"></i>{{ t().lgDone }}</span>
          <span><i class="sw rd">3</i>{{ t().lgRead }}</span>
        </div>
      </div>

      <div class="mets">
        <div class="stat"><div class="s-k">{{ t().increments }}</div><div class="s-v">{{ expected() }}</div></div>
        <div class="stat" [class.bad]="lost() > 0"><div class="s-k">{{ t().lost }}</div><div class="s-v">{{ lost() }}</div></div>
        <div class="stat" [class.bad]="violations() > 0"><div class="s-k">{{ t().violations }}</div><div class="s-v">{{ violations() }}</div></div>
      </div>

      <div class="st-line" [innerHTML]="statusMsg()"></div>
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }
    .zone { fill: none; stroke: var(--w-line); stroke-dasharray: 4 4; }
    .zl { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .home { fill: none; stroke: var(--w-line); stroke-dasharray: 3 3; }
    .lane rect { fill: #0f141b; stroke: var(--w-line); }
    .lane.off { opacity: 0.25; }

    .room-bg { fill: #0f141b; stroke: var(--st-idle-line); stroke-width: 2; stroke-dasharray: 6 4; transition: fill 0.2s, stroke 0.2s; }
    .room[data-st='busy'] .room-bg { fill: var(--st-act-bg); stroke: var(--st-act); stroke-dasharray: none; }
    .room[data-st='bad'] .room-bg { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-dasharray: none; }
    .cnt-k { fill: var(--text-dim); font-size: 10px; letter-spacing: 1px; text-anchor: middle; text-transform: uppercase; }
    .cnt { fill: var(--text); font: 800 34px Consolas, monospace; text-anchor: middle; }
    .cnt.bad { fill: var(--st-dead-fg); }
    .doorway { stroke: var(--w-stage); stroke-width: 5; }

    .lock { fill: none; stroke: var(--st-idle); stroke-width: 2; transition: stroke 0.15s; }
    .lock rect { fill: var(--w-card); }
    .lock.held { stroke: var(--st-act); }
    .lock.held rect { fill: var(--st-act-bg); }

    .pop { font: 800 15px Consolas, monospace; fill: var(--st-dead-fg); text-anchor: middle; animation: mx-rise 1.1s ease-out forwards; }
    .pop.ok { fill: var(--st-ok-fg); }
    @keyframes mx-rise { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-26px); } }

    .tok { cursor: pointer; transition: transform 0.45s ease; outline: none; }
    .tok:focus-visible .body { stroke-width: 3; }
    .body { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.2s, stroke 0.2s; }
    .tok[data-st='wait'] .body { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }
    .tok[data-st='cs'] .body { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .tok[data-st='done'] .body { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .ring { fill: none; stroke: var(--st-idle); stroke-width: 2.5; stroke-linecap: round; opacity: 0.8; }
    .tl { fill: #e6edf3; font-size: 12px; font-weight: 800; text-anchor: middle; pointer-events: none; }
    .read rect { fill: #0d1117; stroke: var(--st-act); }
    .read text { fill: var(--st-act-fg); font: 700 11px Consolas, monospace; text-anchor: middle; }
    .read.clash rect { stroke: var(--st-dead); }
    .read.clash text { fill: var(--st-dead-fg); }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.think { border-color: var(--st-idle); background: var(--w-card); }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .sw.rd { width: auto; height: auto; padding: 0 5px; border-width: 1px; border-color: var(--st-act); border-radius: 5px; background: #0d1117; color: var(--st-act-fg); font: 700 0.66rem Consolas, monospace; font-style: normal; }

    .mets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .mets .stat { flex: 1; min-width: 90px; }
    .s-v { font: 800 1.05rem Consolas, monospace; color: var(--text); }
    .stat.bad { border-color: var(--st-dead); }
    .stat.bad .s-v { color: var(--st-dead-fg); }
    .st-line { margin-top: 10px; min-height: 2.8em; font-size: 0.86rem; line-height: 1.5; color: var(--text-dim); }
    .st-line strong { color: var(--text); }

    @media (max-width: 720px) {
      .zl { font-size: 12px; }
      .tl { font-size: 13px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tok, .body, .room-bg, .lock { transition: none; }
      .pop { animation: none; opacity: 0; }
    }
  `,
})
export class MutexDetail implements OnDestroy {
  readonly running = signal(false);
  readonly withMutex = signal(true);
  readonly threads = signal<Th[]>(this.freshThreads());
  readonly queue = signal<number[]>([]);
  readonly holder = signal<number | null>(null);
  readonly counter = signal(0);
  readonly expected = signal(0);
  readonly violations = signal(0);
  readonly pops = signal<Pop[]>([]);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  readonly h = H;
  readonly mid = MID;
  readonly homes = Array.from({ length: NT }, (_, i) => lobbyY(i));
  /** solo el último "+1"/"✗": si se superponen no se leen */
  readonly lastPop = computed(() => this.pops().slice(-1));

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly roomCx = computed(() => (this.G().door + this.G().roomR) / 2);
  readonly ringC = computed(() => 2 * Math.PI * (this.G().r + 4));

  readonly lost = computed(() => this.expected() - this.counter());
  readonly inCs = computed(() => this.threads().filter((t) => t.state === 'cs').length);
  readonly roomSt = computed(() => (this.inCs() > 1 ? 'bad' : this.inCs() === 1 ? 'busy' : 'idle'));
  /** dos o más adentro con la misma lectura: alguno va a pisar al otro */
  readonly clash = computed(() => this.inCs() > 1);

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : t.idle;
  });

  /** dónde se dibuja cada hilo según su estado */
  readonly pos = computed(() => {
    const g = this.G();
    const q = this.queue();
    const cx = this.roomCx();
    // al volver a "con mutex" pueden quedar varios adentro: cada uno en su lugar hasta que salgan
    const one = this.withMutex() && this.inCs() < 2;
    return this.threads().map((th) => {
      if (th.state === 'wait') {
        const k = q.indexOf(th.id);
        return { x: g.door - g.r - 14 - Math.max(k, 0) * g.qPitch, y: MID };
      }
      if (th.state === 'cs') {
        return { x: one ? cx : cx + (th.slot - (NT - 1) / 2) * g.spread, y: IN_Y };
      }
      return { x: g.lobbyX, y: lobbyY(th.id) };
    });
  });

  private rafId = 0;
  private lastTs = 0;
  private clock = 0;
  private popId = 0;
  private violatedNow = false;

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  tokLabel(th: Th): string {
    const t = this.t();
    const st = { think: t.lgThink, wait: t.lgWait, cs: t.lgCs, done: t.lgDone }[th.state];
    return t.tokAria(th.id + 1, st, th.state === 'think' || th.state === 'done');
  }

  private freshThreads(): Th[] {
    return Array.from({ length: NT }, (_, id) => ({
      id,
      state: 'think' as TState,
      t: 0,
      dur: this.thinkDur(),
      snapshot: null,
      left: ROUND,
      slot: 0,
    }));
  }

  private thinkDur(): number {
    return 900 + Math.random() * 2200;
  }

  private csDur(): number {
    return 1200 + Math.random() * 700;
  }

  /** primer lugar libre adentro de la sala */
  private freeSlot(ths: Th[]): number {
    const used = new Set(ths.filter((t) => t.state === 'cs').map((t) => t.slot));
    let s = 0;
    while (used.has(s)) s++;
    return s;
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó: otra vuelta de ROUND accesos por hilo
      if (this.threads().every((t) => t.state === 'done')) {
        this.threads.set(this.freshThreads());
        this.msg.set((t) => t.again);
      }
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  setMutex(v: boolean): void {
    if (this.withMutex() === v) return;
    this.withMutex.set(v);
    this.msg.set((t) => (v ? t.setWith : t.setWithout));
    // los que esperaban entran directo si sacamos el mutex
    if (!v) {
      const ths = this.threads().map((t) => ({ ...t }));
      for (const th of ths) {
        if (th.state !== 'wait') continue;
        th.slot = this.freeSlot(ths);
        th.state = 'cs';
        th.t = 0;
        th.dur = this.csDur();
        th.snapshot = this.counter();
      }
      this.threads.set(ths);
      this.queue.set([]);
      this.holder.set(null);
    } else {
      // con varios adentro, el lock queda para el primero; el resto sigue hasta salir
      const first = this.threads().find((t) => t.state === 'cs');
      this.holder.set(first ? first.id : null);
    }
  }

  /** click: si está pensando (o ya terminó su ronda), quiere el lock ya */
  poke(id: number): void {
    const ths = this.threads().map((t) => ({ ...t }));
    const th = ths[id];
    if (th.state === 'done') {
      th.state = 'think';
      th.left = 1;
    }
    if (th.state !== 'think') return;
    th.t = th.dur; // fuerza fin del pensar en el próximo frame
    this.threads.set(ths);
    if (!this.running()) this.toggleRun();
  }

  private enter(th: Th, ths: Th[]): void {
    th.slot = this.freeSlot(ths);
    th.state = 'cs';
    th.t = 0;
    th.dur = this.csDur();
    th.snapshot = this.counter();
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.clock += dt;

    const ths = this.threads().map((t) => ({ ...t }));

    for (const th of ths) {
      th.t += dt;
      const n = th.id + 1;

      if (th.state === 'think' && th.t >= th.dur) {
        // quiere entrar a la CS
        if (!this.withMutex()) {
          this.enter(th, ths);
          const v = th.snapshot!;
          this.msg.set((x) => x.enterNoLock(n, v));
        } else if (this.holder() === null) {
          this.holder.set(th.id);
          this.enter(th, ths);
          const v = th.snapshot!;
          this.msg.set((x) => x.acquire(n, v));
        } else {
          th.state = 'wait';
          th.t = 0;
          this.queue.update((q) => [...q, th.id]);
          const h = this.holder()! + 1;
          this.msg.set((x) => x.blocked(n, h));
        }
      } else if (th.state === 'cs' && th.t >= th.dur) {
        // sale de la CS: escribe lectura + 1
        const write = (th.snapshot ?? 0) + 1;
        const before = this.counter();
        this.counter.set(write);
        this.expected.update((e) => e + 1);
        const up = write - before;
        const ok = up === 1;
        this.pops.update((p) => [...p, { id: this.popId++, ok, text: up > 0 ? `+${up}` : '✗', born: this.clock }]);
        th.snapshot = null;
        th.left--;
        th.state = th.left > 0 ? 'think' : 'done';
        th.t = 0;
        th.dur = this.thinkDur();
        this.msg.set((x) =>
          ok ? x.write(n, write) : up > 0 ? x.jumpWrite(n, write, before) : x.lostWrite(n, write, before),
        );
        if (this.withMutex() && this.holder() === th.id) {
          // pasa el lock al primero de la cola
          const q = [...this.queue()];
          const nextId = q.shift();
          this.queue.set(q);
          if (nextId !== undefined) {
            this.holder.set(nextId);
            const nx = ths[nextId];
            this.enter(nx, ths);
            nx.snapshot = write;
            this.msg.set((x) => x.handoff(n, nextId + 1));
          } else {
            this.holder.set(null);
          }
        }
      }
    }

    // detección de violación (borde: recién cuando pasa de ≤1 a >1)
    const inside = ths.filter((t) => t.state === 'cs').length;
    if (inside > 1 && !this.violatedNow) {
      this.violatedNow = true;
      this.violations.update((v) => v + 1);
    } else if (inside <= 1) {
      this.violatedNow = false;
    }

    const pops = this.pops();
    if (pops.length && this.clock - pops[0].born > POP_MS) this.pops.set(pops.filter((p) => this.clock - p.born <= POP_MS));

    this.threads.set(ths);
    if (ths.every((t) => t.state === 'done')) {
      this.running.set(false);
      const c = this.counter();
      const e = this.expected();
      this.msg.set((x) => x.allDone(c, e));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.threads.set(this.freshThreads());
    this.queue.set([]);
    this.holder.set(null);
    this.counter.set(0);
    this.expected.set(0);
    this.violations.set(0);
    this.pops.set([]);
    this.msg.set(null);
    this.violatedNow = false;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
