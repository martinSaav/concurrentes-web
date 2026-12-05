import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

interface CvStep {
  cl: number | null; // línea resaltada en el código del consumidor
  pl: number | null; // línea resaltada en el código del productor
  lock: 'C' | 'P' | null;
  sleeping: boolean; // C está en la cola de la condvar
  ready: boolean; // C fue notificado pero aún no re-adquirió el lock
  dato: boolean;
  cpuC: number; // % de CPU del consumidor en este paso
}


const STEPS: CvStep[] = [
  {
    cl: 0, pl: null, lock: 'C', sleeping: false, ready: false, dato: false, cpuC: 12,
  },
  {
    cl: 1, pl: null, lock: 'C', sleeping: false, ready: false, dato: false, cpuC: 12,
  },
  {
    cl: 2, pl: null, lock: null, sleeping: true, ready: false, dato: false, cpuC: 0,
  },
  {
    cl: 2, pl: 0, lock: 'P', sleeping: true, ready: false, dato: false, cpuC: 0,
  },
  {
    cl: 2, pl: 1, lock: 'P', sleeping: true, ready: false, dato: true, cpuC: 0,
  },
  {
    cl: 2, pl: 2, lock: 'P', sleeping: false, ready: true, dato: true, cpuC: 0,
  },
  {
    cl: 2, pl: 3, lock: null, sleeping: false, ready: true, dato: true, cpuC: 0,
  },
  {
    cl: 2, pl: null, lock: 'C', sleeping: false, ready: false, dato: true, cpuC: 12,
  },
  {
    cl: 1, pl: null, lock: 'C', sleeping: false, ready: false, dato: true, cpuC: 12,
  },
  {
    cl: 4, pl: null, lock: 'C', sleeping: false, ready: false, dato: true, cpuC: 55,
  },
];

const ES = {
  title: 'Condvar: wait() y notify_one() paso a paso',
  caption: 'Seguí quién tiene el lock y cuándo duerme el consumidor.',
  consumer: 'Consumidor',
  producer: 'Productor',
  asleep: 'DORMIDO EN LA CONDVAR',
  notified: 'NOTIFICADO, ESPERA EL LOCK',
  hasLock: 'TIENE EL LOCK',
  free: 'LIBRE',
  cpuConsumer: 'CPU consumidor',
  cpuBusy: 'si fuera busy-wait',
  byConsumer: 'tomado por el consumidor',
  byProducer: 'tomado por el productor',
  unlocked: 'libre',
  queue: 'Cola de la condvar',
  queued: '[ consumidor ]',
  emptyQueue: '[ vacía ]',
  flag: 'listo (estado compartido)',
  cCode: [
    'let mut listo = lock.lock().unwrap();',
    'while !*listo {',
    '    listo = cvar.wait(listo).unwrap();',
    '}',
    'consumir(); // (drop suelta el lock)',
  ],
  pCode: [
    'let mut listo = lock.lock().unwrap();',
    '*listo = true;',
    'cvar.notify_one();',
    'drop(listo); // suelta el lock',
  ],
  intro: 'Tocá Reproducir. Escenario: el consumidor necesita esperar a que <code>listo == true</code> sin quemar CPU.',
  outro:
    '<strong>Resumen:</strong> wait() = soltar el lock + dormirse, atómico; al despertar re-adquiere el lock; la condición se re-chequea con <code>while</code> por los spurious wakeups y por los hilos que se cuelan. notify_one() despierta uno; notify_all() despierta a todos (y todos re-compiten por el lock).',
  steps: [
    'El <strong>consumidor</strong> toma el lock. Necesita el lock para leer la condición: la condición vive en estado compartido.',
    'Chequea la condición: <code>listo == false</code>. Todavía no hay nada para consumir. ¿Y ahora? Si suelta el lock y re-chequea en un loop, eso es <strong>busy-waiting</strong>: 100% de CPU en preguntar.',
    '<code>wait()</code> hace DOS cosas <strong>atómicamente</strong>: <strong>suelta el lock</strong> y <strong>duerme</strong> al hilo en la cola de la condvar. Si no fuera atómico, el notify podría colarse entre medio y perderse (lost wakeup). CPU del consumidor: 0%.',
    'El <strong>productor</strong> puede tomar el lock — justamente porque wait() lo soltó. Si wait() se durmiera CON el lock, el productor jamás podría producir: deadlock.',
    'El productor hace verdadera la condición: <code>*listo = true</code>. Nota: la muta con el lock tomado.',
    '<code>notify_one()</code>: despierta a UN hilo de la cola. El consumidor pasa a "listo para despertar"… pero <strong>no puede correr todavía</strong>: wait() debe re-adquirir el lock, y lo tiene el productor.',
    'El productor suelta el lock. Ahora sí el consumidor puede completar su despertar.',
    'El consumidor <strong>re-adquiere el lock</strong> y wait() retorna. Volvió exactamente a donde estaba, con el lock en la mano.',
    'Vuelve al <code>while</code> y <strong>re-chequea la condición</strong>. ¿Por qué while y no if? (1) <strong>spurious wakeups</strong>: el SO puede despertarte sin notify; (2) otro hilo pudo ganarte el lock y consumir el dato antes que vos. La condición se re-verifica SIEMPRE con el lock tomado.',
    'Condición verdadera → sale del loop y consume, con el lock. Total de CPU gastada esperando: <strong>~0%</strong>. El busy-waiting hubiera quemado un core entero todo ese tiempo.',
  ],
};

const EN: typeof ES = {
  title: 'Condvar: wait() and notify_one() step by step',
  caption: 'Follow who holds the lock and when the consumer sleeps.',
  consumer: 'Consumer',
  producer: 'Producer',
  asleep: 'ASLEEP ON THE CONDVAR',
  notified: 'NOTIFIED, WAITING FOR THE LOCK',
  hasLock: 'HOLDS THE LOCK',
  free: 'FREE',
  cpuConsumer: 'Consumer CPU',
  cpuBusy: 'if it were busy-wait',
  byConsumer: 'held by the consumer',
  byProducer: 'held by the producer',
  unlocked: 'free',
  queue: 'Condvar queue',
  queued: '[ consumer ]',
  emptyQueue: '[ empty ]',
  flag: 'ready (shared state)',
  cCode: [
    'let mut ready = lock.lock().unwrap();',
    'while !*ready {',
    '    ready = cvar.wait(ready).unwrap();',
    '}',
    'consume(); // (drop releases the lock)',
  ],
  pCode: [
    'let mut ready = lock.lock().unwrap();',
    '*ready = true;',
    'cvar.notify_one();',
    'drop(ready); // releases the lock',
  ],
  intro: 'Press Play. Scenario: the consumer needs to wait until <code>ready == true</code> without burning CPU.',
  outro:
    '<strong>Summary:</strong> wait() = release the lock + go to sleep, atomically; on waking up it reacquires the lock; the condition is rechecked with <code>while</code> because of spurious wakeups and threads that sneak in first. notify_one() wakes one; notify_all() wakes all of them (and they all compete for the lock again).',
  steps: [
    'The <strong>consumer</strong> takes the lock. It needs the lock to read the condition: the condition lives in shared state.',
    "It checks the condition: <code>ready == false</code>. There's nothing to consume yet. Now what? If it releases the lock and rechecks in a loop, that's <strong>busy-waiting</strong>: 100% CPU spent asking.",
    "<code>wait()</code> does TWO things <strong>atomically</strong>: it <strong>releases the lock</strong> and <strong>puts the thread to sleep</strong> on the condvar's queue. If it weren't atomic, the notify could slip in between and be lost (lost wakeup). Consumer CPU: 0%.",
    'The <strong>producer</strong> can take the lock — precisely because wait() released it. If wait() went to sleep WITH the lock, the producer could never produce: deadlock.',
    'The producer makes the condition true: <code>*ready = true</code>. Note: it mutates it with the lock held.',
    '<code>notify_one()</code>: wakes ONE thread from the queue. The consumer becomes "ready to wake up"… but <strong>it can\'t run yet</strong>: wait() has to reacquire the lock, and the producer holds it.',
    'The producer releases the lock. Now the consumer can finish waking up.',
    'The consumer <strong>reacquires the lock</strong> and wait() returns. It is back exactly where it was, with the lock in hand.',
    'It goes back to the <code>while</code> and <strong>rechecks the condition</strong>. Why while and not if? (1) <strong>spurious wakeups</strong>: the OS can wake you without a notify; (2) another thread may have beaten you to the lock and consumed the data first. The condition is ALWAYS rechecked with the lock held.',
    'Condition true → it leaves the loop and consumes, with the lock. Total CPU spent waiting: <strong>~0%</strong>. Busy-waiting would have burned a whole core all that time.',
  ],
};

/**
 * Condvar wait/notify paso a paso: dos paneles de código con línea resaltada,
 * el lock, la cola de la condvar y el medidor de CPU vs busy-waiting.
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

      <div class="board">
        <!-- consumidor -->
        <div class="codepanel" [class.holds]="cur()?.lock === 'C'">
          <div class="cp-head">
            <span class="cp-name">{{ t().consumer }}</span>
            @if (cur()?.sleeping) { <span class="chip want">{{ t().asleep }}</span> }
            @else if (cur()?.ready) { <span class="chip want">{{ t().notified }}</span> }
            @else if (cur()?.lock === 'C') { <span class="chip act">{{ t().hasLock }}</span> }
            @else { <span class="chip">{{ t().free }}</span> }
          </div>
          @for (line of t().cCode; track $index; let i = $index) {
            <div class="cline" [class.hl]="cur()?.cl === i">{{ line }}</div>
          }
          <div class="cpu">
            <span class="cpu-label">{{ t().cpuConsumer }}</span>
            <div class="cpu-track"><div class="cpu-bar" [style.width.%]="cur()?.cpuC ?? 0"></div></div>
            <span class="cpu-val">{{ cur()?.cpuC ?? 0 }}%</span>
          </div>
          <div class="cpu ghost">
            <span class="cpu-label">{{ t().cpuBusy }}</span>
            <div class="cpu-track"><div class="cpu-bar bad" [style.width.%]="busyCpu()"></div></div>
            <span class="cpu-val">{{ busyCpu() }}%</span>
          </div>
        </div>

        <!-- centro: lock / condvar / dato -->
        <div class="mid">
          <div class="box" [class.taken]="cur()?.lock">
            <div class="b-label">Mutex</div>
            <div class="b-val">
              @if (cur()?.lock === 'C') { {{ t().byConsumer }} }
              @else if (cur()?.lock === 'P') { {{ t().byProducer }} }
              @else { <span class="empty">{{ t().unlocked }}</span> }
            </div>
          </div>
          <div class="box" [class.waiting]="cur()?.sleeping">
            <div class="b-label">{{ t().queue }}</div>
            <div class="b-val">
              @if (cur()?.sleeping) { {{ t().queued }} }
              @else { <span class="empty">{{ t().emptyQueue }}</span> }
            </div>
          </div>
          <div class="box" [class.ok]="cur()?.dato">
            <div class="b-label">{{ t().flag }}</div>
            <div class="b-val mono">{{ cur()?.dato ? 'true' : 'false' }}</div>
          </div>
        </div>

        <!-- productor -->
        <div class="codepanel" [class.holds]="cur()?.lock === 'P'">
          <div class="cp-head">
            <span class="cp-name">{{ t().producer }}</span>
            @if (cur()?.lock === 'P') { <span class="chip act">{{ t().hasLock }}</span> }
            @else { <span class="chip">{{ t().free }}</span> }
          </div>
          @for (line of t().pCode; track $index; let i = $index) {
            <div class="cline" [class.hl]="cur()?.pl === i">{{ line }}</div>
          }
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: 1.2fr 0.8fr 1.2fr; gap: 12px; align-items: start; }
    /* sin esto las líneas de código (white-space: pre) ensanchan la columna y desbordan */
    .board > * { min-width: 0; }
    .codepanel { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px; transition: border-color 0.25s; }
    .codepanel.holds { border-color: var(--st-act); }
    .cp-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px; flex-wrap: wrap; min-height: 22px; }
    .cp-name { font-weight: 700; font-size: 0.86rem; color: var(--text); }
    .cline { font-family: Consolas, monospace; font-size: 0.72rem; padding: 3px 8px; border-radius: 5px; color: #8b95b5; white-space: pre; overflow-x: auto; border-left: 3px solid transparent; }
    .cline.hl { background: var(--st-act-bg); color: #fff; border-left-color: var(--st-act); }

    .cpu { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
    .cpu.ghost { opacity: 0.75; margin-top: 4px; }
    .cpu-label { font-size: 0.62rem; color: var(--text-dim); width: 90px; flex-shrink: 0; }
    .cpu-track { flex: 1; height: 8px; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 5px; overflow: hidden; }
    .cpu-bar { height: 100%; background: var(--st-act); transition: width 0.4s; }
    .cpu-bar.bad { background: var(--st-dead); }
    .cpu-val { font-family: Consolas, monospace; font-size: 0.66rem; color: var(--text-dim); width: 36px; text-align: right; }

    .mid { display: flex; flex-direction: column; gap: 8px; }
    .box { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 8px 12px; text-align: center; transition: border-color 0.25s; }
    .box.taken { border-color: var(--st-act); }
    .box.waiting { border-color: var(--st-wait); border-style: dashed; }
    .box.ok { border-color: var(--st-ok); }
    .box.ok .b-val { color: var(--st-ok-fg); }
    .b-label { font-size: 0.64rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--st-idle); font-weight: 700; }
    .b-val { font-size: 0.84rem; font-weight: 700; color: var(--text); margin-top: 3px; }
    .b-val.mono { font-family: Consolas, monospace; }
    .empty { color: var(--st-idle); font-style: italic; font-weight: 400; }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .mid { flex-direction: row; flex-wrap: wrap; }
      .box { flex: 1; min-width: 140px; }
    }
  `,
})
export class CondvarDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly t = injectText(ES, EN);

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 600;
  }
  protected override stepDwell(_i: number): number {
    return 3600;
  }

  readonly cur = computed(() => {
    const i = this.index();
    if (i < 0 || this.finished()) return i < 0 ? null : STEPS[STEPS.length - 1];
    return STEPS[i];
  });

  /** el "fantasma" busy-wait quema 100% mientras la condición sea falsa */
  readonly busyCpu = computed(() => {
    const c = this.cur();
    if (!c) return 0;
    return c.dato ? 55 : 100;
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return t.outro;
    const i = this.index();
    return i < 0 ? t.intro : t.steps[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
