import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

/* dónde está cada hilo: afuera (casa), adentro del mutex, dormido en la cola
   de la condvar o en la puerta, notificado y esperando el lock */
type CWhere = 'room' | 'queue' | 'door';
type PWhere = 'home' | 'room' | 'done';

interface CvStep {
  c: CWhere;
  p: PWhere;
  cl: number | null; // operación del consumidor (índice en cOps)
  pl: number | null; // operación del productor (índice en pOps)
  lock: 'C' | 'P' | null;
  flag: boolean;
  look: 'C' | 'P' | null; // quién lee (C) o escribe (P) la condición en este paso
  notify: boolean;
  cpu: number; // % de CPU del consumidor
  busy: number; // % de CPU si el consumidor hiciera busy-wait
}

const STEPS: CvStep[] = [
  { c: 'room', p: 'home', cl: 0, pl: null, lock: 'C', flag: false, look: null, notify: false, cpu: 12, busy: 100 },
  { c: 'room', p: 'home', cl: 1, pl: null, lock: 'C', flag: false, look: 'C', notify: false, cpu: 12, busy: 100 },
  { c: 'queue', p: 'home', cl: 2, pl: null, lock: null, flag: false, look: null, notify: false, cpu: 0, busy: 100 },
  { c: 'queue', p: 'room', cl: 2, pl: 0, lock: 'P', flag: false, look: null, notify: false, cpu: 0, busy: 100 },
  { c: 'queue', p: 'room', cl: 2, pl: 1, lock: 'P', flag: true, look: 'P', notify: false, cpu: 0, busy: 100 },
  { c: 'door', p: 'room', cl: 2, pl: 2, lock: 'P', flag: true, look: null, notify: true, cpu: 0, busy: 100 },
  { c: 'door', p: 'done', cl: 2, pl: 3, lock: null, flag: true, look: null, notify: false, cpu: 0, busy: 100 },
  { c: 'room', p: 'done', cl: 2, pl: null, lock: 'C', flag: true, look: null, notify: false, cpu: 12, busy: 12 },
  { c: 'room', p: 'done', cl: 1, pl: null, lock: 'C', flag: true, look: 'C', notify: false, cpu: 12, busy: 12 },
  { c: 'room', p: 'done', cl: 3, pl: null, lock: 'C', flag: true, look: null, notify: false, cpu: 55, busy: 55 },
];

/* geometría: el mutex como un cuarto en el centro, la cola de la condvar
   debajo, el consumidor a la izquierda y el productor a la derecha */
interface Geo {
  W: number;
  cx: number;
  half: number; // medio ancho del cuarto y de la cola
  inX: number; // distancia al centro de cada hilo adentro del cuarto
  flagW: number;
  homeX: number; // casa del consumidor (la del productor, simétrica)
  doorX: number; // dónde espera el lock el consumidor notificado
  chipW: number;
  x0: number; // primera columna del gráfico de CPU
  r: number;
}
const WIDE: Geo = { W: 640, cx: 320, half: 90, inX: 52, flagW: 112, homeX: 100, doorX: 200, chipW: 132, x0: 96, r: 17 };
const NARROW: Geo = { W: 420, cx: 210, half: 70, inX: 44, flagW: 96, homeX: 58, doorX: 112, chipW: 112, x0: 70, r: 16 };
const NARROW_MQ = '(max-width: 720px)';
const H = 318;
const ROOM_TOP = 30;
const ROOM_BOT = 150;
const IN_Y = 76;
const FLAG_Y = 122;
const FLAG_H = 26;
const NAME_Y = 58;
const HOME_Y = 100;
const CHIP_Y = 146;
const Q_TOP = 168;
const Q_BOT = 240;
const SLEEP_Y = 214;
const CHART_BASE = 310;
const CHART_H = 34;

const ES = {
  title: 'Condvar: wait() y notify_one() paso a paso',
  caption: 'Seguí quién tiene el lock y cuándo duerme el consumidor.',
  diagram:
    'El mutex como un cuarto con la variable listo adentro; debajo, la cola de la condvar. El consumidor, a la izquierda, espera a que listo sea true; el productor, a la derecha, la pone en true y lo despierta. Abajo, la CPU que gasta el consumidor en cada paso.',
  consumer: 'consumidor',
  producer: 'productor',
  queue: 'cola de la condvar',
  flagName: 'listo',
  cpuOf: 'CPU de C',
  lgLock: 'tiene el lock',
  lgSleep: 'dormido en la condvar',
  lgWait: 'notificado, espera el lock',
  lgCpu: 'CPU real',
  lgBusy: 'si fuera busy-wait',
  cOps: ['lock()', 'while !listo', 'cvar.wait()', 'consumir()'],
  pOps: ['lock()', '*listo = true', 'notify_one()', 'drop(listo)'],
  intro: 'Tocá Reproducir. Escenario: el consumidor necesita esperar a que <code>listo == true</code> sin quemar CPU.',
  outro:
    '<strong>Resumen:</strong> <code>wait()</code> suelta el lock y duerme, atómicamente; al despertar re-adquiere el lock, y la condición se re-chequea con <code>while</code>. <code>notify_one()</code> despierta a uno; <code>notify_all()</code> a todos, que re-compiten por el lock.',
  steps: [
    'El <strong>consumidor</strong> toma el lock: la condición vive en estado compartido y hace falta el lock para leerla.',
    'Chequea la condición: <code>listo == false</code>. Si soltara el lock y volviera a preguntar en un loop, sería <strong>busy-waiting</strong>: 100% de CPU en preguntar (las barras rojas).',
    '<code>wait()</code> hace dos cosas <strong>atómicamente</strong>: <strong>suelta el lock</strong> y <strong>duerme</strong> al hilo en la cola de la condvar. Si no fuera atómico, el notify podría colarse en el medio y perderse (lost wakeup). CPU: 0%.',
    'El <strong>productor</strong> puede tomar el lock justamente porque <code>wait()</code> lo soltó. Si se durmiera con el lock, nadie podría producir: deadlock.',
    'El productor pone <code>*listo = true</code>, con el lock tomado.',
    '<code>notify_one()</code> despierta a un hilo de la cola. El consumidor sale de la cola… pero <strong>todavía no puede correr</strong>: <code>wait()</code> tiene que re-adquirir el lock, y lo tiene el productor.',
    'El productor suelta el lock. Ahora el consumidor puede terminar de despertarse.',
    'El consumidor <strong>re-adquiere el lock</strong> y <code>wait()</code> retorna: vuelve a donde estaba, con el lock en la mano.',
    'Vuelve al <code>while</code> y <strong>re-chequea la condición</strong>. ¿Por qué while y no if? Por los <strong>spurious wakeups</strong> (despertar sin notify) y porque otro hilo pudo ganarle el lock y consumir el dato antes.',
    'Condición verdadera: sale del loop y consume, con el lock. Mientras esperó gastó <strong>~0%</strong> de CPU; con busy-waiting hubiera quemado un core entero.',
  ],
};

const EN: typeof ES = {
  title: 'Condvar: wait() and notify_one() step by step',
  caption: 'Follow who holds the lock and when the consumer sleeps.',
  diagram:
    'The mutex as a room with the ready variable inside; below it, the condvar queue. The consumer, on the left, waits until ready is true; the producer, on the right, sets it to true and wakes it up. At the bottom, the CPU the consumer uses at each step.',
  consumer: 'consumer',
  producer: 'producer',
  queue: 'condvar queue',
  flagName: 'ready',
  cpuOf: "C's CPU",
  lgLock: 'holds the lock',
  lgSleep: 'asleep on the condvar',
  lgWait: 'notified, waiting for the lock',
  lgCpu: 'actual CPU',
  lgBusy: 'if it were busy-wait',
  cOps: ['lock()', 'while !ready', 'cvar.wait()', 'consume()'],
  pOps: ['lock()', '*ready = true', 'notify_one()', 'drop(ready)'],
  intro: 'Press Play. Scenario: the consumer needs to wait until <code>ready == true</code> without burning CPU.',
  outro:
    '<strong>Summary:</strong> <code>wait()</code> releases the lock and sleeps, atomically; on waking up it reacquires the lock, and the condition is rechecked with <code>while</code>. <code>notify_one()</code> wakes one; <code>notify_all()</code> wakes all of them, and they compete for the lock again.',
  steps: [
    'The <strong>consumer</strong> takes the lock: the condition lives in shared state and reading it needs the lock.',
    "It checks the condition: <code>ready == false</code>. If it released the lock and asked again in a loop, that would be <strong>busy-waiting</strong>: 100% CPU spent asking (the red bars).",
    "<code>wait()</code> does two things <strong>atomically</strong>: it <strong>releases the lock</strong> and <strong>puts the thread to sleep</strong> on the condvar's queue. If it weren't atomic, the notify could slip in between and be lost (lost wakeup). CPU: 0%.",
    'The <strong>producer</strong> can take the lock precisely because <code>wait()</code> released it. If it slept holding the lock, nobody could produce: deadlock.',
    'The producer sets <code>*ready = true</code>, with the lock held.',
    "<code>notify_one()</code> wakes one thread from the queue. The consumer leaves the queue… but <strong>it can't run yet</strong>: <code>wait()</code> has to reacquire the lock, and the producer holds it.",
    'The producer releases the lock. Now the consumer can finish waking up.',
    'The consumer <strong>reacquires the lock</strong> and <code>wait()</code> returns: it is back where it was, with the lock in hand.',
    'It goes back to the <code>while</code> and <strong>rechecks the condition</strong>. Why while and not if? Because of <strong>spurious wakeups</strong> (waking without a notify) and because another thread may have won the lock and consumed the data first.',
    'Condition true: it leaves the loop and consumes, with the lock. While it waited it used <strong>~0%</strong> CPU; busy-waiting would have burned a whole core.',
  ],
};

/**
 * Condvar wait/notify dibujado: el mutex es un cuarto con la condición
 * (listo) adentro y un candado arriba; debajo, la cola de la condvar donde
 * duerme el consumidor. Cada hilo muestra la operación que está ejecutando
 * en una etiqueta de código debajo de su casa, y abajo un gráfico compara
 * la CPU del consumidor en cada paso con la de un busy-wait.
 */
@Component({
  selector: 'app-condvar-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <app-step-controls [anim]="this" />
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram">
          <defs>
            <marker id="cv-ar-ntf" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" style="fill: var(--st-wait)" />
            </marker>
            <marker id="cv-ar-wr" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" style="fill: var(--st-ok)" />
            </marker>
            <marker id="cv-ar-rd" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" style="fill: var(--text-dim)" />
            </marker>
          </defs>

          <!-- casas, nombres y la operación de cada hilo -->
          @for (s of sides(); track s.who) {
            <text class="name" [attr.x]="s.x" [attr.y]="nameY">{{ s.who === 'C' ? t().consumer : t().producer }}</text>
            <circle class="home" [attr.cx]="s.x" [attr.cy]="homeY" [attr.r]="G().r" />
            <g class="chip" [class.on]="!!s.op" [attr.transform]="'translate(' + s.x + ',' + chipY + ')'">
              <rect [attr.x]="-G().chipW / 2" y="-11" [attr.width]="G().chipW" height="22" rx="6" />
              <!-- una por operación, para que cada una nueva aparezca con la animación -->
              @for (op of s.op ? [s.op] : []; track op) {
                <text class="pop" y="4">{{ op }}</text>
              }
            </g>
          }

          <!-- el mutex: un cuarto con la condición adentro -->
          <rect class="room" [class.held]="!!cur()?.lock" [attr.x]="G().cx - G().half" [attr.y]="roomTop"
                [attr.width]="2 * G().half" [attr.height]="roomBot - roomTop" rx="12" />
          <text class="zl" [attr.x]="G().cx - G().half + 9" [attr.y]="roomTop + 17">mutex</text>
          <g class="lock" [class.held]="!!cur()?.lock" [attr.transform]="'translate(' + G().cx + ',' + (roomTop - 8) + ')'">
            <path [attr.d]="cur()?.lock ? 'M-7 0 v-6 a7 7 0 0 1 14 0 v6' : 'M-7 -4 v-6 a7 7 0 0 1 14 0 v1'" />
            <rect x="-11" y="0" width="22" height="17" rx="3" />
          </g>

          <g class="flag" [class.on]="!!cur()?.flag" [class.seen]="!!cur()?.look">
            <rect [attr.x]="G().cx - G().flagW / 2" [attr.y]="flagY - flagH / 2" [attr.width]="G().flagW" [attr.height]="flagH" rx="6" />
            @if (cur()?.flag) {
              <text class="pop" [attr.x]="G().cx" [attr.y]="flagY + 5">{{ t().flagName }} = true</text>
            } @else {
              <text [attr.x]="G().cx" [attr.y]="flagY + 5">{{ t().flagName }} = false</text>
            }
          </g>

          <!-- la cola de la condvar -->
          <rect class="queue" [class.ring]="!!cur()?.notify" [attr.x]="G().cx - G().half" [attr.y]="qTop"
                [attr.width]="2 * G().half" [attr.height]="qBot - qTop" rx="12" />
          <text class="zl" [attr.x]="G().cx - G().half + 9" [attr.y]="qTop + 17">{{ t().queue }}</text>

          <!-- quién lee o escribe la condición, y el notify -->
          @if (look(); as l) {
            <line class="look pop" [attr.data-k]="l.k" [attr.x1]="l.x1" [attr.y1]="l.y1" [attr.x2]="l.x2" [attr.y2]="l.y2"
                  [attr.marker-end]="l.k === 'w' ? 'url(#cv-ar-wr)' : 'url(#cv-ar-rd)'" />
          }
          @if (cur()?.notify) {
            <line class="ntf pop" [attr.x1]="G().cx + G().inX + 12" [attr.y1]="inY + G().r + 4"
                  [attr.x2]="G().cx + G().inX + 12" [attr.y2]="qTop - 4" marker-end="url(#cv-ar-ntf)" />
          }

          <!-- los dos hilos -->
          @for (a of actors(); track a.who) {
            <g class="th" [attr.data-st]="a.st" [style.transform]="tr(a.x, a.y)">
              @if (a.who === 'C') {
                <circle class="body" [attr.r]="G().r" />
              } @else {
                <rect class="body" [attr.x]="-G().r" [attr.y]="-G().r" [attr.width]="2 * G().r" [attr.height]="2 * G().r" rx="6" />
              }
              <text class="tl" y="4">{{ a.who }}</text>
              @if (a.st === 'sleep') {
                <text class="zz" [attr.x]="G().r - 1" [attr.y]="-G().r + 2">z<tspan dx="1" dy="-5">z</tspan></text>
              }
              @if (cur()?.lock === a.who) {
                <g class="badge" [attr.transform]="'translate(' + (G().r - 1) + ',' + (-G().r + 1) + ')'">
                  <circle r="8" />
                  <path d="M-3 -1 v-2 a3 3 0 0 1 6 0 v2" />
                  <rect x="-4.5" y="-1" width="9" height="6" rx="1" />
                </g>
              }
            </g>
          }

          <!-- CPU del consumidor, paso a paso, contra un busy-wait -->
          <text class="zl start" x="6" [attr.y]="chartBase - chartH + 8">{{ t().cpuOf }}</text>
          <text class="cpu-now" x="6" [attr.y]="chartBase - 2">{{ cur()?.cpu ?? 0 }}%</text>
          <line class="axis" [attr.x1]="G().x0" [attr.x2]="G().W - 6" [attr.y1]="chartBase" [attr.y2]="chartBase" />
          @for (b of cpuBars(); track b.k) {
            <g [class.now]="b.now">
              <rect class="ghost" [attr.x]="b.x + 4" [attr.y]="chartBase - b.busy" [attr.width]="b.w - 8" [attr.height]="b.busy" rx="2" />
              @if (b.cpu > 0) {
                <rect class="real" [attr.x]="b.x + 10" [attr.y]="chartBase - b.cpu" [attr.width]="b.w - 20" [attr.height]="b.cpu" rx="2" />
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw act"></i>{{ t().lgLock }}</span>
          <span><i class="sw sleep"></i>{{ t().lgSleep }}</span>
          <span><i class="sw wait"></i>{{ t().lgWait }}</span>
          <span><i class="sw bar real"></i>{{ t().lgCpu }}</span>
          <span><i class="sw bar ghost"></i>{{ t().lgBusy }}</span>
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }
    .home { fill: none; stroke: var(--w-line); stroke-dasharray: 3 3; }
    .name { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .zl { fill: var(--text-dim); font-size: 11px; font-weight: 700; }
    .zl.start { text-anchor: start; }

    .chip rect { fill: #0f141b; stroke: var(--w-line); transition: stroke 0.2s; }
    .chip.on rect { stroke: var(--st-idle); }
    .chip text { fill: #e6edf3; font: 700 11px Consolas, monospace; text-anchor: middle; }

    .room { fill: none; stroke: var(--w-line); stroke-width: 1.5; transition: stroke 0.2s; }
    .room.held { stroke: var(--st-act); }
    .lock { fill: none; stroke: var(--st-idle); stroke-width: 2; transition: stroke 0.15s; }
    .lock rect { fill: var(--w-card); }
    .lock.held { stroke: var(--st-act); }
    .lock.held rect { fill: var(--st-act-bg); }

    .flag rect { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1.5; transition: stroke 0.2s, fill 0.2s; }
    .flag text { fill: var(--text-dim); font: 700 12px Consolas, monospace; text-anchor: middle; }
    .flag.on rect { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .flag.on text { fill: var(--st-ok-fg); }
    .flag.seen rect { stroke-width: 2.5; }

    .queue { fill: none; stroke: var(--w-line); stroke-dasharray: 5 4; }
    .queue.ring { stroke: var(--st-wait); animation: cv-ring 0.9s ease-out 2; }
    @keyframes cv-ring { 50% { stroke-width: 3; } }

    .look { stroke-width: 2; }
    .look[data-k='r'] { stroke: var(--text-dim); stroke-dasharray: 3 3; }
    .look[data-k='w'] { stroke: var(--st-ok); }
    .ntf { stroke: var(--st-wait); stroke-width: 2; stroke-dasharray: 5 3; }

    .th { transition: transform 0.5s ease; }
    .body { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.2s, stroke 0.2s; }
    .th[data-st='act'] .body { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .th[data-st='sleep'] .body { stroke: var(--st-idle-line); stroke-dasharray: 3 3; }
    .th[data-st='sleep'] .tl { opacity: 0.55; }
    .th[data-st='wait'] .body { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; }
    .th[data-st='ok'] .body { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .tl { fill: #e6edf3; font-size: 12px; font-weight: 800; text-anchor: middle; }
    .zz { fill: var(--text-dim); font: 800 11px Consolas, monospace; animation: cv-zz 1.6s ease-in-out infinite; }
    @keyframes cv-zz { 50% { opacity: 0.35; } }
    .badge circle { fill: var(--st-act-bg); stroke: var(--st-act); }
    .badge path, .badge rect { fill: none; stroke: var(--st-act-fg); stroke-width: 1.3; }

    .axis { stroke: var(--w-line); }
    .cpu-now { fill: var(--text); font: 800 15px Consolas, monospace; }
    .ghost { fill: none; stroke: var(--st-dead); stroke-dasharray: 3 2; opacity: 0.55; }
    .real { fill: var(--st-act); opacity: 0.6; }
    .now .ghost { opacity: 1; }
    .now .real { opacity: 1; }

    .pop { animation: cv-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes cv-pop { from { opacity: 0; transform: scale(0.6); } }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.sleep { border-color: var(--st-idle-line); border-style: dashed; background: var(--w-card); }
    .sw.wait { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.bar { width: 8px; height: 12px; border-radius: 2px; }
    .sw.bar.real { border-color: var(--st-act); background: var(--st-act); }
    .sw.bar.ghost { border-color: var(--st-dead); border-style: dashed; background: none; }

    /* en el celular el SVG se achica bastante: textos más grandes */
    @media (max-width: 720px) {
      .name, .zl { font-size: 12px; }
      .chip text { font-size: 12px; }
      .flag text { font-size: 13px; }
      .tl { font-size: 13px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .th, .body, .room, .lock, .chip rect, .flag rect { transition: none; }
      .pop, .queue.ring, .zz { animation: none; }
    }
  `,
})
export class CondvarDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly t = injectText(ES, EN);

  readonly h = H;
  readonly roomTop = ROOM_TOP;
  readonly roomBot = ROOM_BOT;
  readonly inY = IN_Y;
  readonly flagY = FLAG_Y;
  readonly flagH = FLAG_H;
  readonly nameY = NAME_Y;
  readonly homeY = HOME_Y;
  readonly chipY = CHIP_Y;
  readonly qTop = Q_TOP;
  readonly qBot = Q_BOT;
  readonly chartBase = CHART_BASE;
  readonly chartH = CHART_H;

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));

  constructor() {
    super();
    this.mq.addEventListener('change', this.onMq);
  }

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 600;
  }
  protected override stepDwell(_i: number): number {
    return 3600;
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  /** paso que se muestra: null antes de arrancar, el último al terminar */
  readonly cur = computed<CvStep | null>(() => {
    if (this.finished()) return STEPS[STEPS.length - 1];
    const i = this.index();
    return i < 0 ? null : STEPS[i];
  });

  /** casa de cada lado y la operación que ejecuta cada hilo */
  readonly sides = computed(() => {
    const g = this.G();
    const s = this.cur();
    const t = this.t();
    return [
      { who: 'C', x: g.homeX, op: s && s.cl !== null ? t.cOps[s.cl] : '' },
      { who: 'P', x: g.W - g.homeX, op: s && s.pl !== null ? t.pOps[s.pl] : '' },
    ];
  });

  readonly actors = computed(() => {
    const g = this.G();
    const s = this.cur();
    const last = this.finished() || this.index() === STEPS.length - 1;
    let c = { x: g.homeX, y: HOME_Y, st: 'idle' };
    if (s?.c === 'room') c = { x: g.cx - g.inX, y: IN_Y, st: last ? 'ok' : 'act' };
    else if (s?.c === 'queue') c = { x: g.cx, y: SLEEP_Y, st: 'sleep' };
    else if (s?.c === 'door') c = { x: g.doorX, y: IN_Y, st: 'wait' };
    let p = { x: g.W - g.homeX, y: HOME_Y, st: 'idle' };
    if (s?.p === 'room') p = { x: g.cx + g.inX, y: IN_Y, st: 'act' };
    else if (s?.p === 'done') p = { ...p, st: 'ok' };
    return [
      { who: 'C', ...c },
      { who: 'P', ...p },
    ];
  });

  /** flecha del hilo a la condición: C la lee (punteada), P la escribe (verde) */
  readonly look = computed(() => {
    const s = this.cur();
    if (!s?.look) return null;
    const g = this.G();
    const sgn = s.look === 'C' ? -1 : 1;
    return {
      k: s.look === 'C' ? 'r' : 'w',
      x1: g.cx + sgn * (g.inX - 4),
      y1: IN_Y + g.r + 3,
      x2: g.cx + sgn * (g.flagW / 2 - 18),
      y2: FLAG_Y - FLAG_H / 2 - 3,
    };
  });

  /** una columna por paso ya mostrado: CPU real y la de un busy-wait */
  readonly cpuBars = computed(() => {
    const g = this.G();
    const done = this.finished();
    const k = done ? STEPS.length - 1 : this.index();
    const w = (g.W - 6 - g.x0) / STEPS.length;
    return STEPS.slice(0, k + 1).map((s, i) => ({
      k: i,
      x: g.x0 + i * w,
      w,
      cpu: (s.cpu / 100) * CHART_H,
      busy: (s.busy / 100) * CHART_H,
      now: !done && i === k,
    }));
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return t.outro;
    const i = this.index();
    return i < 0 ? t.intro : t.steps[i];
  });

  ngOnDestroy(): void {
    this.destroy();
    this.mq.removeEventListener('change', this.onMq);
  }
}
