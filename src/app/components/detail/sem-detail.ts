import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type Kind = 'prod' | 'cons';
// fases: 0 = trabajando/idle, 1 = adquirir sem1, 2 = adquirir sem2, 3 = op sobre el buffer
interface Agent {
  id: string;
  kind: Kind;
  phase: 0 | 1 | 2 | 3;
  t: number;
  dur: number;
  blockedOn: Sem | null;
  /** orden con el que empezó el acceso en curso: cambiar el toggle afecta recién al próximo */
  wrong: boolean;
  left: number; // productor: ítems que le quedan por producir en esta ronda
  done: boolean; // terminó su parte de la ronda
}

/** ítem del buffer; los que acaba de sacar un consumidor quedan un rato saliendo */
interface Item {
  id: number;
  label: string;
}
interface Leaving extends Item {
  to: string; // consumidor que lo sacó
  born: number;
}

const CAP = 5;
/** ítems de cada productor por ronda (2 productores): después el widget se pausa solo */
const QUOTA = 6;
const TOTAL = 2 * QUOTA;
const ITEMS = ['A', 'B', 'C', 'D', 'E', 'F'];
const LEAVE_MS = 600;

/** los nombres del seudocódigo de la página: lugares libres, ítems y acceso al buffer */
type Sem = 'notFull' | 'notEmpty' | 'mutex';

/* geometría del SVG, simétrica: productores a la izquierda del centro y
   consumidores a la derecha (d = distancia horizontal al centro) */
interface Geo {
  W: number;
  cx: number;
  pitch: number; // separación entre lugares del buffer
  sw: number; // lado de cada lugar
  bufD: number; // dónde se para quien toca el buffer
  mtxD: number; // primer lugar de espera del mutex
  gaugeD: number; // centro de cada semáforo contador
  gWaitD: number; // primer lugar de espera de notFull/notEmpty
  homeD: number;
  step: number; // separación entre los que esperan en el mismo lugar
  dot: number; // separación entre los permisos del semáforo
  r: number;
}
const WIDE: Geo = { W: 640, cx: 320, pitch: 46, sw: 40, bufD: 158, mtxD: 158, gaugeD: 92, gWaitD: 176, homeD: 272, step: 40, dot: 15, r: 17 };
const NARROW: Geo = { W: 420, cx: 210, pitch: 36, sw: 31, bufD: 120, mtxD: 120, gaugeD: 66, gWaitD: 128, homeD: 184, step: 32, dot: 11, r: 14 };
const NARROW_MQ = '(max-width: 720px)';
const H = 262;
const GAUGE_Y = 60;
const LOCK_Y = 108;
const BUF_Y = 172;
const homeY = (i: number) => (i === 0 ? 116 : 206);

const ES = {
  ...COMMON_ES,
  title: (n: number) => `Semáforos: productor-consumidor con buffer acotado (N = ${n})`,
  caption: (n: number) =>
    `<code>notFull</code> cuenta lugares libres y <code>notEmpty</code> cuenta ítems; el mutex solo protege el push/pop. Cada ronda son ${n} ítems.`,
  consOrder: 'Orden en el consumidor',
  rightOrder: 'Orden correcto',
  wrongOrder: 'Orden incorrecto',
  wrongTitle: "El consumidor toma el mutex antes de esperar 'notEmpty'",
  prodSpeed: 'Velocidad de los productores',
  consSpeed: 'Velocidad de los consumidores',
  diagram:
    'Dos productores dejan ítems en un buffer de cinco lugares y dos consumidores los sacan; los semáforos notFull y notEmpty cuentan lugares libres e ítems, y un mutex protege el buffer.',
  producers: 'productores',
  consumers: 'consumidores',
  buffer: 'buffer',
  lgWork: 'trabaja',
  lgWait: 'bloqueado',
  lgBuf: 'toca el buffer',
  lgLock: 'tiene el mutex',
  lgDone: 'terminó',
  lgPermit: 'permiso del semáforo',
  produced: 'producidos',
  consumed: 'consumidos',
  blocks: 'bloqueos',
  idle: 'Tocá Reproducir. Subí la velocidad de los productores para llenar el buffer (<code>notFull</code> → 0), o la de los consumidores para vaciarlo (<code>notEmpty</code> → 0), y mirá quién se bloquea.',
  dead:
    '<strong>Deadlock</strong>: un consumidor se durmió esperando <code>notEmpty</code> <strong>con el mutex tomado</strong>. Los productores tienen lugar, pero no pueden tocar el buffer sin el mutex: hold and wait + espera circular. Nada lo destraba: volvé al orden correcto y tocá Reproducir para arrancar otra ronda.',
  setWrong:
    '<strong>Orden incorrecto</strong>: ahora los consumidores hacen <code>mutex.acquire()</code> antes de <code>notEmpty.acquire()</code>. Cuando el buffer quede vacío…',
  setRight: '<strong>Orden correcto</strong>: semáforo primero, mutex después.',
  againDead: `Otra ronda desde cero (el deadlock no se destraba solo): ${TOTAL} ítems.`,
  again: `Otra ronda: ${TOTAL} ítems más.`,
  blocked: (id: string, s: string, holding: boolean) =>
    `<strong>${id}</strong> se bloquea en <code>${s}.acquire()</code>${holding ? ', <strong>con el mutex tomado</strong>' : ''}.`,
  pushed: (id: string, item: string) =>
    `<strong>${id}</strong> deja el ítem <strong>${item}</strong>, suelta el mutex y hace <code>notEmpty.release()</code>.`,
  popped: (id: string, item: string) =>
    `<strong>${id}</strong> saca el ítem <strong>${item}</strong>, suelta el mutex y hace <code>notFull.release()</code>.`,
  allDone: (b: number) =>
    `Se pausó solo: pasaron los ${TOTAL} ítems por el buffer, con <strong>${b}</strong> bloqueos. Reproducir arranca otra ronda.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: (n) => `Semaphores: producer-consumer with a bounded buffer (N = ${n})`,
  caption: (n) =>
    `<code>notFull</code> counts free slots and <code>notEmpty</code> counts items; the mutex only protects the push/pop. Each round is ${n} items.`,
  consOrder: 'Order in the consumer',
  rightOrder: 'Right order',
  wrongOrder: 'Wrong order',
  wrongTitle: "The consumer takes the mutex before waiting on 'notEmpty'",
  prodSpeed: 'Producer speed',
  consSpeed: 'Consumer speed',
  diagram:
    'Two producers put items into a five-slot buffer and two consumers take them out; the notFull and notEmpty semaphores count free slots and items, and a mutex guards the buffer.',
  producers: 'producers',
  consumers: 'consumers',
  buffer: 'buffer',
  lgWork: 'working',
  lgWait: 'blocked',
  lgBuf: 'touching the buffer',
  lgLock: 'holds the mutex',
  lgDone: 'done',
  lgPermit: 'semaphore permit',
  produced: 'produced',
  consumed: 'consumed',
  blocks: 'blocks',
  idle: 'Press Play. Raise the producer speed to fill the buffer (<code>notFull</code> → 0), or the consumer speed to drain it (<code>notEmpty</code> → 0), and watch who blocks.',
  dead:
    "<strong>Deadlock</strong>: a consumer went to sleep waiting on <code>notEmpty</code> <strong>while holding the mutex</strong>. The producers have room, but can't touch the buffer without the mutex: hold and wait + circular wait. Nothing undoes it: go back to the right order and press Play to start another round.",
  setWrong:
    '<strong>Wrong order</strong>: now the consumers call <code>mutex.acquire()</code> before <code>notEmpty.acquire()</code>. When the buffer ends up empty…',
  setRight: '<strong>Right order</strong>: semaphore first, mutex second.',
  againDead: `Another round from scratch (the deadlock doesn't undo itself): ${TOTAL} items.`,
  again: `Another round: ${TOTAL} more items.`,
  blocked: (id, s, holding) =>
    `<strong>${id}</strong> blocks on <code>${s}.acquire()</code>${holding ? ', <strong>while holding the mutex</strong>' : ''}.`,
  pushed: (id, item) =>
    `<strong>${id}</strong> puts item <strong>${item}</strong>, drops the mutex and calls <code>notEmpty.release()</code>.`,
  popped: (id, item) =>
    `<strong>${id}</strong> takes item <strong>${item}</strong>, drops the mutex and calls <code>notFull.release()</code>.`,
  allDone: (b) =>
    `It paused by itself: all ${TOTAL} items went through the buffer, with <strong>${b}</strong> blocks. Play starts another round.`,
};

type Text = typeof ES;

/**
 * Productor-consumidor dibujado: productores a la izquierda, consumidores a
 * la derecha y el buffer acotado en el medio (los ítems avanzan hacia los
 * consumidores, FIFO). Arriba, los semáforos notFull/notEmpty como fichas de
 * permiso; sobre el buffer, el candado del mutex. Quien se bloquea camina
 * hasta el semáforo que lo frena. Toggle "orden incorrecto": el consumidor
 * toma el mutex ANTES de esperar notEmpty → deadlock cuando el buffer se vacía.
 */
@Component({
  selector: 'app-sem-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title(cap) }}</div>
          <div class="caption" [innerHTML]="t().caption(total)"></div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().consOrder">
            <button type="button" [class.on]="!wrongOrder()" [attr.aria-pressed]="!wrongOrder()" (click)="wrongOrder() && toggleOrder()">{{ t().rightOrder }}</button>
            <button type="button" [class.on]="wrongOrder()" [attr.aria-pressed]="wrongOrder()" (click)="!wrongOrder() && toggleOrder()"
                    [title]="t().wrongTitle">{{ t().wrongOrder }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="sliders">
        <label>
          {{ t().prodSpeed }}
          <input type="range" min="1" max="10" [value]="prodSpeed()" (input)="setProdSpeed($event)" />
        </label>
        <label>
          {{ t().consSpeed }}
          <input type="range" min="1" max="10" [value]="consSpeed()" (input)="setConsSpeed($event)" />
        </label>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram" [class.dead]="deadlocked()">
          <!-- casas de productores y consumidores -->
          @for (s of sides; track s) {
            @for (i of [0, 1]; track i) {
              <circle class="home" [attr.cx]="G().cx + s * G().homeD" [attr.cy]="homeY(i)" [attr.r]="G().r" />
            }
          }
          <text class="zl start" x="6" [attr.y]="h - 8">{{ t().producers }}</text>
          <text class="zl end" [attr.x]="G().W - 6" [attr.y]="h - 8">{{ t().consumers }}</text>

          <!-- semáforos contadores: una ficha por permiso -->
          @for (g of gauges(); track g.sem) {
            <g class="gauge" [class.zero]="g.n === 0" [style.transform]="tr(G().cx + g.side * G().gaugeD, gaugeY)">
              <rect [attr.x]="-2.5 * G().dot - 8" y="-24" [attr.width]="5 * G().dot + 16" height="38" rx="8" />
              <text class="gname" y="-10">{{ g.sem }}</text>
              @for (k of slotIdx; track k) {
                <circle class="permit" [class.on]="k < g.n" [attr.cx]="(k - 2) * G().dot" cy="4" r="4.5" />
              }
            </g>
          }

          <!-- buffer -->
          <rect class="buf" [attr.x]="G().cx - 2.5 * G().pitch - 6" [attr.y]="bufY - G().sw / 2 - 6"
                [attr.width]="5 * G().pitch + 12" [attr.height]="G().sw + 12" rx="9" />
          @for (k of slotIdx; track k) {
            <rect class="slot" [attr.x]="slotX(k) - G().sw / 2" [attr.y]="bufY - G().sw / 2" [attr.width]="G().sw" [attr.height]="G().sw" rx="6" />
          }
          <text class="zl" [attr.x]="G().cx" [attr.y]="bufY + G().sw / 2 + 24">{{ t().buffer }}</text>

          <!-- ítems: avanzan hacia los consumidores; el que se saca se va con él -->
          @for (it of itemsView(); track it.id) {
            <g class="item" [class.leaving]="it.leaving" [style.transform]="tr(it.x, it.y)">
              <g class="pop">
                <rect [attr.x]="-G().sw / 2 + 3" [attr.y]="-G().sw / 2 + 3" [attr.width]="G().sw - 6" [attr.height]="G().sw - 6" rx="5" />
                <text y="5">{{ it.label }}</text>
              </g>
            </g>
          }

          <!-- mutex: candado sobre el buffer -->
          <g class="lock" [class.held]="mutexOwner() !== null" [style.transform]="tr(G().cx, lockY)">
            <path [attr.d]="mutexOwner() !== null ? 'M-7 0 v-6 a7 7 0 0 1 14 0 v6' : 'M-7 -4 v-6 a7 7 0 0 1 14 0 v1'" />
            <rect x="-11" y="0" width="22" height="17" rx="3" />
          </g>
          <text class="gname" [attr.x]="G().cx" [attr.y]="lockY + 30">mutex</text>

          <!-- agentes -->
          @for (a of agents(); track a.id; let i = $index) {
            <g class="ag" [attr.data-st]="stateOf(a)" [style.transform]="tr(pos()[i].x, pos()[i].y)">
              @if (a.kind === 'prod') {
                <rect class="body" [attr.x]="-G().r" [attr.y]="-G().r" [attr.width]="2 * G().r" [attr.height]="2 * G().r" rx="6" />
              } @else {
                <circle class="body" [attr.r]="G().r" />
              }
              @if (a.phase === 0 && !a.done && a.blockedOn === null) {
                <circle
                  class="ring"
                  [attr.r]="G().r + 5"
                  [attr.stroke-dasharray]="ringC()"
                  [attr.stroke-dashoffset]="ringC() * (1 - a.t / a.dur)"
                  transform="rotate(-90)"
                />
              }
              <text class="tl" y="4">{{ a.id }}</text>
              @if (mutexOwner() === a.id) {
                <g class="badge" [attr.transform]="'translate(' + (G().r - 1) + ',' + (-G().r + 1) + ')'">
                  <circle r="8" />
                  <path d="M-3 -1 v-2 a3 3 0 0 1 6 0 v2" />
                  <rect x="-4.5" y="-1" width="9" height="6" rx="1" />
                </g>
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw work"></i>{{ t().lgWork }}</span>
          <span><i class="sw wait"></i>{{ t().lgWait }}</span>
          <span><i class="sw act"></i>{{ t().lgBuf }}</span>
          <span><i class="sw lk"></i>{{ t().lgLock }}</span>
          <span><i class="sw ok"></i>{{ t().lgDone }}</span>
          <span><i class="sw pm"></i>{{ t().lgPermit }}</span>
        </div>
      </div>

      <div class="mets">
        <div class="stat"><div class="s-k">{{ t().produced }}</div><div class="s-v">{{ produced() }}/{{ total }}</div></div>
        <div class="stat"><div class="s-k">{{ t().consumed }}</div><div class="s-v">{{ consumed() }}/{{ total }}</div></div>
        <div class="stat"><div class="s-k">{{ t().blocks }}</div><div class="s-v">{{ blocks() }}</div></div>
      </div>

      <div class="st-line" [class.alarm]="deadlocked()" [innerHTML]="statusMsg()"></div>
    </div>
  `,
  styles: `
    .sliders { display: flex; gap: 8px 22px; flex-wrap: wrap; margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.8rem; color: var(--text-dim); }
    .sliders input { accent-color: var(--st-act); width: 140px; }

    svg { display: block; width: 100%; height: auto; }
    .home { fill: none; stroke: var(--w-line); stroke-dasharray: 3 3; }
    .zl { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .zl.start { text-anchor: start; }
    .zl.end { text-anchor: end; }

    .gauge rect { fill: #0f141b; stroke: var(--w-line); }
    .gname { fill: var(--text-dim); font: 700 11px Consolas, monospace; text-anchor: middle; }
    .gauge.zero .gname { fill: var(--st-dead-fg); }
    .gauge.zero rect { stroke: var(--st-dead); }
    .permit { fill: none; stroke: var(--st-idle-line); stroke-width: 1.2; transition: fill 0.2s, stroke 0.2s; }
    .permit.on { fill: #e6edf3; stroke: #e6edf3; }

    .buf { fill: #0f141b; stroke: var(--w-line); transition: stroke 0.2s; }
    .slot { fill: none; stroke: var(--st-idle-line); stroke-dasharray: 4 3; }
    .item { transition: transform 0.4s ease, opacity 0.5s ease; }
    .item rect { fill: var(--w-card); stroke: #e6edf3; stroke-width: 1.5; }
    .item text { fill: #e6edf3; font: 800 14px Consolas, monospace; text-anchor: middle; }
    .item.leaving { opacity: 0; }
    .pop { animation: sem-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes sem-pop { from { opacity: 0; transform: scale(0.4); } }

    .lock { fill: none; stroke: var(--st-idle); stroke-width: 2; transition: stroke 0.15s; }
    .lock rect { fill: var(--w-card); }
    .lock.held { stroke: var(--st-act); }
    .lock.held rect { fill: var(--st-act-bg); }
    .dead .lock, .dead .buf { stroke: var(--st-dead); }
    .dead .lock rect { fill: var(--st-dead-bg); }

    .ag { transition: transform 0.45s ease; }
    .body { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.2s, stroke 0.2s; }
    .ag[data-st='wait'] .body { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }
    .ag[data-st='act'] .body { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .ag[data-st='done'] .body { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .dead .ag[data-st='wait'] .body { stroke: var(--st-dead); fill: var(--st-dead-bg); }
    .ring { fill: none; stroke: var(--st-idle); stroke-width: 2.5; stroke-linecap: round; opacity: 0.8; }
    .tl { fill: #e6edf3; font-size: 11px; font-weight: 800; text-anchor: middle; }
    .badge circle { fill: var(--st-act-bg); stroke: var(--st-act); }
    .badge path, .badge rect { fill: none; stroke: var(--st-act-fg); stroke-width: 1.3; }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.work { border-color: var(--st-idle); background: var(--w-card); }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.lk { border-color: var(--st-act); background: var(--st-act); width: 9px; height: 9px; border-radius: 2px; }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .sw.pm { width: 9px; height: 9px; border-color: #e6edf3; background: #e6edf3; }

    .mets { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .mets .stat { flex: 1; min-width: 90px; }
    .s-v { font: 800 1.05rem Consolas, monospace; color: var(--text); }
    .st-line { margin-top: 10px; min-height: 2.8em; font-size: 0.86rem; line-height: 1.5; color: var(--text-dim); }
    .st-line strong { color: var(--text); }
    .st-line.alarm { background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 8px; padding: 8px 12px; color: var(--st-dead-fg); }

    @media (max-width: 720px) {
      .zl, .gname { font-size: 12px; }
      .item text { font-size: 13px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ag, .item, .body, .permit, .lock { transition: none; }
      .pop { animation: none; }
    }
  `,
})
export class SemDetail implements OnDestroy {
  readonly cap = CAP;
  readonly total = TOTAL;
  readonly h = H;
  readonly gaugeY = GAUGE_Y;
  readonly lockY = LOCK_Y;
  readonly bufY = BUF_Y;
  readonly sides = [-1, 1];
  readonly slotIdx = Array.from({ length: CAP }, (_, k) => k);
  readonly homeY = homeY;

  readonly running = signal(false);
  readonly wrongOrder = signal(false);
  readonly prodSpeed = signal(4);
  readonly consSpeed = signal(4);
  readonly notFull = signal(CAP);
  readonly notEmpty = signal(0);
  readonly buffer = signal<Item[]>([]);
  readonly leaving = signal<Leaving[]>([]);
  readonly agents = signal<Agent[]>(this.freshAgents());
  readonly produced = signal(0);
  readonly consumed = signal(0);
  readonly blocks = signal(0);
  readonly deadlocked = signal(false);
  readonly mutexOwner = signal<string | null>(null);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly ringC = computed(() => 2 * Math.PI * (this.G().r + 5));

  readonly gauges = computed(() => [
    { sem: 'notFull' as Sem, side: -1, n: this.notFull() },
    { sem: 'notEmpty' as Sem, side: 1, n: this.notEmpty() },
  ]);

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.deadlocked()) return t.dead;
    const m = this.msg();
    return m ? m(t) : t.idle;
  });

  /** x del lugar k del buffer: el 0 (la cabeza, el próximo en salir) queda del lado de los consumidores */
  slotX(k: number): number {
    const g = this.G();
    return g.cx + (2 - k) * g.pitch;
  }

  readonly itemsView = computed(() => {
    const ags = this.agents();
    const g = this.G();
    const inBuf = this.buffer().map((it, k) => ({ ...it, x: this.slotX(k), y: BUF_Y, leaving: false }));
    const out = this.leaving().map((it) => {
      const i = ags.findIndex((a) => a.id === it.to);
      const p = i >= 0 ? this.pos()[i] : { x: g.cx + g.bufD, y: BUF_Y };
      return { ...it, x: p.x, y: p.y, leaving: true };
    });
    return [...inBuf, ...out];
  });

  /** dónde se dibuja cada agente según lo que está haciendo */
  readonly pos = computed(() => {
    const g = this.G();
    const ags = this.agents();
    let prodIdx = 0;
    let consIdx = 0;
    return ags.map((a) => {
      const s = a.kind === 'prod' ? -1 : 1;
      const i = a.kind === 'prod' ? prodIdx++ : consIdx++;
      if (a.blockedOn === 'mutex') {
        const k = Math.max(this.waiting.mutex.filter((id) => id[0] === a.id[0]).indexOf(a.id), 0);
        return { x: g.cx + s * (g.mtxD + k * g.step), y: LOCK_Y };
      }
      if (a.blockedOn) {
        const k = Math.max(this.waiting[a.blockedOn].indexOf(a.id), 0);
        return { x: g.cx + s * (g.gWaitD + k * g.step), y: GAUGE_Y };
      }
      if (a.phase === 3) return { x: g.cx + s * g.bufD, y: BUF_Y };
      return { x: g.cx + s * g.homeD, y: homeY(i) };
    });
  });

  // colas de espera de cada semáforo (ids de agentes, FIFO)
  private waiting: Record<Sem, string[]> = { notFull: [], notEmpty: [], mutex: [] };
  private rafId = 0;
  private lastTs = 0;
  private clock = 0;
  private itemSeq = 0;
  private consumeClaims = 0; // ítems que los consumidores ya se repartieron en esta ronda

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  private freshAgents(): Agent[] {
    const mk = (id: string, kind: Kind): Agent => ({
      id,
      kind,
      phase: 0,
      t: 0,
      dur: this.workDur(kind),
      blockedOn: null,
      wrong: false,
      left: QUOTA,
      done: false,
    });
    return [mk('P1', 'prod'), mk('P2', 'prod'), mk('C1', 'cons'), mk('C2', 'cons')];
  }

  /** bloqueado (ámbar) · tocando el buffer (azul) · terminó (verde) · trabajando afuera (gris) */
  stateOf(a: Agent): string {
    if (a.done) return 'done';
    if (a.blockedOn) return 'wait';
    return a.phase === 3 ? 'act' : 'work';
  }

  setProdSpeed(ev: Event): void {
    this.prodSpeed.set(+(ev.target as HTMLInputElement).value);
  }
  setConsSpeed(ev: Event): void {
    this.consSpeed.set(+(ev.target as HTMLInputElement).value);
  }

  toggleOrder(): void {
    this.wrongOrder.update((v) => !v);
    const wrong = this.wrongOrder();
    this.msg.set((t) => (wrong ? t.setWrong : t.setRight));
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      if (this.agents().every((a) => a.done) || this.deadlocked()) this.newRound();
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  /** otra ronda: semáforos, buffer y contadores como al principio */
  private newRound(): void {
    const wasDead = this.deadlocked();
    this.notFull.set(CAP);
    this.notEmpty.set(0);
    this.buffer.set([]);
    this.leaving.set([]);
    this.agents.set(this.freshAgents());
    this.deadlocked.set(false);
    this.waiting = { notFull: [], notEmpty: [], mutex: [] };
    this.mutexOwner.set(null);
    this.consumeClaims = 0;
    this.produced.set(0);
    this.consumed.set(0);
    this.blocks.set(0);
    this.msg.set((t) => (wasDead ? t.againDead : t.again));
  }

  private workDur(kind: Kind): number {
    const s = kind === 'prod' ? this.prodSpeed() : this.consSpeed();
    // slider 1..10 → 2600..600 ms aprox, con jitter
    const base = 2800 - s * 220;
    return base + Math.random() * 500;
  }

  /** primer semáforo que espera cada tipo de agente, según el modo */
  private firstSem(a: Agent): Sem {
    if (a.kind === 'prod') return 'notFull';
    return a.wrong ? 'mutex' : 'notEmpty';
  }
  private secondSem(a: Agent): 'notEmpty' | 'mutex' {
    if (a.kind === 'prod') return 'mutex';
    return a.wrong ? 'notEmpty' : 'mutex';
  }

  private tryAcquire(sem: Sem, a: Agent): boolean {
    if (sem === 'mutex') {
      if (this.mutexOwner() === null) {
        this.mutexOwner.set(a.id);
        return true;
      }
    } else {
      const sig = sem === 'notFull' ? this.notFull : this.notEmpty;
      if (sig() > 0) {
        sig.update((v) => v - 1);
        return true;
      }
    }
    this.waiting[sem].push(a.id);
    this.blocks.update((b) => b + 1);
    return false;
  }

  /** release: si hay alguien esperando, le pasa el permiso directo */
  private release(sem: Sem, agents: Agent[]): void {
    const next = this.waiting[sem].shift();
    if (next !== undefined) {
      const ag = agents.find((x) => x.id === next)!;
      ag.blockedOn = null;
      if (sem === 'mutex') this.mutexOwner.set(ag.id);
      this.advancePhase(ag, agents);
    } else if (sem === 'mutex') {
      this.mutexOwner.set(null);
    } else {
      (sem === 'notFull' ? this.notFull : this.notEmpty).update((v) => v + 1);
    }
  }

  private block(a: Agent, sem: Sem): void {
    a.blockedOn = sem;
    const holding = sem !== 'mutex' && this.mutexOwner() === a.id;
    const id = a.id;
    this.msg.set((t) => t.blocked(id, sem, holding));
  }

  /** el agente completó la fase actual; intenta pasar a la siguiente */
  private advancePhase(a: Agent, agents: Agent[]): void {
    if (a.phase === 0) {
      if (a.kind === 'cons') {
        if (this.consumeClaims >= TOTAL) {
          a.done = true;
          return;
        }
        this.consumeClaims++;
      }
      a.phase = 1;
      a.wrong = this.wrongOrder();
      const sem = this.firstSem(a);
      if (this.tryAcquire(sem, a)) this.advancePhase(a, agents);
      else this.block(a, sem);
    } else if (a.phase === 1) {
      a.phase = 2;
      const sem = this.secondSem(a);
      if (this.tryAcquire(sem, a)) this.advancePhase(a, agents);
      else this.block(a, sem);
    } else if (a.phase === 2) {
      a.phase = 3;
      a.t = 0;
      a.dur = 450;
    } else {
      // fin del acceso al buffer
      const id = a.id;
      if (a.kind === 'prod') {
        const item = { id: this.itemSeq, label: ITEMS[this.itemSeq % ITEMS.length] };
        this.itemSeq++;
        this.buffer.update((b) => [...b, item]);
        this.produced.update((p) => p + 1);
        this.release('mutex', agents);
        this.release('notEmpty', agents);
        this.msg.set((t) => t.pushed(id, item.label));
      } else {
        const [item, ...rest] = this.buffer();
        this.buffer.set(rest);
        if (item) this.leaving.update((l) => [...l, { ...item, to: id, born: this.clock }]);
        this.consumed.update((c) => c + 1);
        this.release('mutex', agents);
        this.release('notFull', agents);
        const label = item?.label ?? '';
        this.msg.set((t) => t.popped(id, label));
      }
      a.phase = 0;
      a.t = 0;
      a.dur = this.workDur(a.kind);
      if (a.kind === 'prod' && --a.left === 0) a.done = true;
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.clock += dt;

    const agents = this.agents().map((a) => ({ ...a }));
    for (const a of agents) {
      if (a.done || a.blockedOn !== null) continue;
      if (a.phase === 0 || a.phase === 3) {
        a.t += dt;
        if (a.t >= a.dur) this.advancePhase(a, agents);
      }
    }

    const lv = this.leaving();
    if (lv.length && this.clock - lv[0].born > LEAVE_MS) this.leaving.set(lv.filter((l) => this.clock - l.born <= LEAVE_MS));

    // deadlock: todos los que siguen en juego están bloqueados
    const live = agents.filter((a) => !a.done);
    const allBlocked = live.length > 0 && live.every((a) => a.blockedOn !== null);
    this.deadlocked.set(allBlocked);

    this.agents.set(agents);
    // nada puede avanzar: terminó la ronda o quedó trabado
    if (allBlocked || live.length === 0) {
      this.running.set(false);
      this.leaving.set([]);
      if (live.length === 0) {
        const b = this.blocks();
        this.msg.set((t) => t.allDone(b));
      }
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.notFull.set(CAP);
    this.notEmpty.set(0);
    this.buffer.set([]);
    this.leaving.set([]);
    this.agents.set(this.freshAgents());
    this.produced.set(0);
    this.consumed.set(0);
    this.blocks.set(0);
    this.msg.set(null);
    this.deadlocked.set(false);
    this.waiting = { notFull: [], notEmpty: [], mutex: [] };
    this.mutexOwner.set(null);
    this.itemSeq = 0;
    this.consumeClaims = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
