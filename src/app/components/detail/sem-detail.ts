import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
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
  left: number; // productor: ítems que le quedan por producir en esta ronda
  done: boolean; // terminó su parte de la ronda
}

const CAP = 5;
/** ítems de cada productor por ronda (2 productores): después el widget se pausa solo */
const QUOTA = 6;
const TOTAL = 2 * QUOTA;
const ITEMS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Sem = 'vacios' | 'llenos' | 'mutex';

const ES = {
  ...COMMON_ES,
  title: (n: number) => `Semáforos: productor-consumidor con buffer acotado (N = ${n})`,
  caption: (n: number) =>
    `vacios cuenta lugares libres, llenos cuenta ítems. El mutex solo protege el push/pop. Cada ronda son ${n} ítems.`,
  /** nombre de cada semáforo tal como aparece en el código */
  sem: { vacios: 'vacios', llenos: 'llenos', mutex: 'mutex' } as Record<Sem, string>,
  consOrder: 'Orden en el consumidor',
  rightOrder: 'Orden correcto',
  wrongOrder: 'Orden incorrecto',
  wrongTitle: "El consumidor toma el mutex antes de esperar 'llenos'",
  prodSpeed: 'Velocidad de los productores',
  consSpeed: 'Velocidad de los consumidores',
  freeSlots: (n: number) => `${n} lugares libres`,
  items: (n: number) => `${n} ítems`,
  waiting: 'esperan',
  heldBy: (h: string) => `lo tiene ${h}`,
  free: 'libre',
  dead:
    '<strong>DEADLOCK</strong>: un consumidor se durmió esperando <code>llenos</code> <strong>con el mutex tomado</strong>. Los productores tienen lugares (<code>vacios</code> &gt; 0) pero no pueden tocar el buffer sin el mutex. Nadie puede avanzar jamás. Fijate que hay hold&nbsp;and&nbsp;wait + espera circular. Tocá Reiniciar o volvé al orden correcto.',
  produced: 'producidos',
  consumed: 'consumidos',
  blocks: 'bloqueos',
  logEmpty:
    'Tocá Reproducir. Subí la velocidad de los productores para llenar el buffer (vacios → 0), o la de los consumidores para vaciarlo (llenos → 0), y mirá quién se bloquea.',
  done: 'LISTO',
  waitsOn: (s: string) => `ESPERA ${s}`,
  producing: 'PRODUCIENDO',
  consuming: 'CONSUMIENDO',
  push: 'PUSH AL BUFFER',
  pop: 'POP DEL BUFFER',
  acquiring: 'ADQUIRIENDO',
  setWrong:
    'Orden incorrecto activado: ahora los consumidores hacen <code>mutex.acquire()</code> ANTES de <code>llenos.acquire()</code>. Cuando el buffer quede vacío…',
  setRight: 'Orden correcto restaurado: semáforo primero, mutex después.',
  againDead: `Otra ronda desde cero (el deadlock no se destraba solo): ${TOTAL} ítems.`,
  again: `Otra ronda: ${TOTAL} ítems más.`,
  blockedFirst: (id: string, s: string, mutex: boolean) =>
    `${id} se bloquea en <code>${s}.acquire()</code>${mutex ? ' (lo tiene otro)' : ' (contador en 0)'}.`,
  blockedSecond: (id: string, s: string, holding: boolean) =>
    `${id} se bloquea en <code>${s}.acquire()</code>${holding ? ' — ¡CON el mutex tomado!' : ''}`,
  pushed: (id: string, item: string) => `${id} pushea el ítem ${item} → <code>mutex.release(); llenos.release()</code>.`,
  popped: (id: string, item: string) => `${id} saca el ítem ${item} → <code>mutex.release(); vacios.release()</code>.`,
  detected:
    '<strong>Deadlock detectado</strong>: todos los agentes que quedan están bloqueados y nadie puede liberar a nadie. Reproducir arranca otra ronda desde cero.',
  allDone: (b: number) =>
    `<span class="evlog-end"><strong>Se pausó solo</strong>: pasaron los ${TOTAL} ítems por el buffer (${b} bloqueos en total). Reproducir arranca otra ronda.</span>`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: (n) => `Semaphores: producer-consumer with a bounded buffer (N = ${n})`,
  caption: (n) =>
    `empty counts free slots, full counts items. The mutex only protects the push/pop. Each round is ${n} items.`,
  sem: { vacios: 'empty', llenos: 'full', mutex: 'mutex' },
  consOrder: 'Order in the consumer',
  rightOrder: 'Right order',
  wrongOrder: 'Wrong order',
  wrongTitle: "The consumer takes the mutex before waiting on 'full'",
  prodSpeed: 'Producer speed',
  consSpeed: 'Consumer speed',
  freeSlots: (n) => `${n} free slots`,
  items: (n) => `${n} items`,
  waiting: 'waiting',
  heldBy: (h) => `held by ${h}`,
  free: 'free',
  dead:
    "<strong>DEADLOCK</strong>: a consumer went to sleep waiting on <code>full</code> <strong>while holding the mutex</strong>. The producers have room (<code>empty</code> &gt; 0) but can't touch the buffer without the mutex. Nobody can ever make progress. Notice there is hold&nbsp;and&nbsp;wait + circular wait. Press Reset or go back to the right order.",
  produced: 'produced',
  consumed: 'consumed',
  blocks: 'blocks',
  logEmpty:
    'Press Play. Raise the producer speed to fill the buffer (empty → 0), or the consumer speed to drain it (full → 0), and watch who blocks.',
  done: 'DONE',
  waitsOn: (s) => `WAITS ON ${s}`,
  producing: 'PRODUCING',
  consuming: 'CONSUMING',
  push: 'PUSH TO BUFFER',
  pop: 'POP FROM BUFFER',
  acquiring: 'ACQUIRING',
  setWrong:
    'Wrong order on: now the consumers call <code>mutex.acquire()</code> BEFORE <code>full.acquire()</code>. When the buffer ends up empty…',
  setRight: 'Right order restored: semaphore first, mutex second.',
  againDead: `Another round from scratch (the deadlock doesn't undo itself): ${TOTAL} items.`,
  again: `Another round: ${TOTAL} more items.`,
  blockedFirst: (id, s, mutex) =>
    `${id} blocks on <code>${s}.acquire()</code>${mutex ? ' (someone else holds it)' : ' (counter at 0)'}.`,
  blockedSecond: (id, s, holding) =>
    `${id} blocks on <code>${s}.acquire()</code>${holding ? ' — WHILE holding the mutex!' : ''}`,
  pushed: (id, item) => `${id} pushes item ${item} → <code>mutex.release(); full.release()</code>.`,
  popped: (id, item) => `${id} takes item ${item} → <code>mutex.release(); empty.release()</code>.`,
  detected:
    '<strong>Deadlock detected</strong>: every agent still in play is blocked and nobody can release anybody. Play starts another round from scratch.',
  allDone: (b) =>
    `<span class="evlog-end"><strong>It paused by itself</strong>: all ${TOTAL} items went through the buffer (${b} blocks in total). Play starts another round.</span>`,
};

type Text = typeof ES;

/**
 * Productor-consumidor con buffer acotado: dos semáforos (vacios/llenos) + mutex.
 * Toggle "orden incorrecto": el consumidor toma el mutex ANTES de esperar
 * el semáforo → deadlock reproducible cuando el buffer queda vacío.
 */
@Component({
  selector: 'app-sem-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EventLog, Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title(cap) }}</div>
          <div class="caption">{{ t().caption(total) }}</div>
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

      <div class="board">
        <!-- productores -->
        <div class="col">
          @for (a of producers(); track a.id) {
            <div class="agent" [attr.data-st]="stateCls(a)">
              <div class="a-head">
                <span class="a-name">{{ a.id }}</span>
                <span [class]="'chip ' + stateCls(a)">{{ stateLabel(a) }}</span>
              </div>
              <div class="bar-track">
                <div class="bar" [class.blockbar]="a.blockedOn !== null"
                     [style.width.%]="a.blockedOn !== null ? 100 : (a.t / a.dur) * 100"></div>
              </div>
            </div>
          }
        </div>

        <!-- buffer + semáforos -->
        <div class="center">
          <div class="buffer">
            @for (s of slots(); track $index) {
              <div class="slot" [class.full]="s !== null">{{ s ?? '' }}</div>
            }
          </div>
          <div class="sems">
            <div class="sem">
              <span class="sem-name">{{ t().sem.vacios }}</span>
              <span class="toks" [attr.aria-label]="t().freeSlots(vacios())">
                @for (d of dots(vacios()); track $index) {
                  <span class="tok empty"></span>
                }
                @if (vacios() === 0) { <span class="zero">0</span> }
              </span>
              @if (semWaiters('vacios'); as w) {
                @if (w.length > 0) { <span class="waiters">{{ t().waiting }}: {{ w.join(', ') }}</span> }
              }
            </div>
            <div class="sem">
              <span class="sem-name">{{ t().sem.llenos }}</span>
              <span class="toks" [attr.aria-label]="t().items(llenos())">
                @for (d of dots(llenos()); track $index) {
                  <span class="tok full"></span>
                }
                @if (llenos() === 0) { <span class="zero">0</span> }
              </span>
              @if (semWaiters('llenos'); as w) {
                @if (w.length > 0) { <span class="waiters">{{ t().waiting }}: {{ w.join(', ') }}</span> }
              }
            </div>
            <div class="sem">
              <span class="sem-name">mutex</span>
              <span class="mutex-holder">
                @if (mutexHolder(); as h) { <span class="chip act">{{ t().heldBy(h) }}</span> } @else { <span class="chip">{{ t().free }}</span> }
              </span>
              @if (semWaiters('mutex'); as w) {
                @if (w.length > 0) { <span class="waiters">{{ t().waiting }}: {{ w.join(', ') }}</span> }
              }
            </div>
          </div>
        </div>

        <!-- consumidores -->
        <div class="col">
          @for (a of consumers(); track a.id) {
            <div class="agent" [attr.data-st]="stateCls(a)">
              <div class="a-head">
                <span class="a-name">{{ a.id }}</span>
                <span [class]="'chip ' + stateCls(a)">{{ stateLabel(a) }}</span>
              </div>
              <div class="bar-track">
                <div class="bar" [class.blockbar]="a.blockedOn !== null"
                     [style.width.%]="a.blockedOn !== null ? 100 : (a.t / a.dur) * 100"></div>
              </div>
            </div>
          }
        </div>
      </div>

      @if (deadlocked()) {
        <div class="dead" [innerHTML]="t().dead"></div>
      }

      <div class="foot">
        <div class="metrics">
          <span class="metric">{{ t().produced }} <strong>{{ produced() }}</strong></span>
          <span class="metric">{{ t().consumed }} <strong>{{ consumed() }}</strong></span>
          <span class="metric">{{ t().blocks }} <strong>{{ blocks() }}</strong></span>
        </div>
        <app-event-log [entries]="events()">
          <span empty>{{ t().logEmpty }}</span>
        </app-event-log>
      </div>
    </div>
  `,
  styles: `
    .sliders { display: flex; gap: 22px; flex-wrap: wrap; margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.8rem; color: var(--text-dim); }
    .sliders input { accent-color: var(--st-act); width: 140px; }

    .board { display: grid; grid-template-columns: 1fr 1.3fr 1fr; gap: 12px; align-items: start; }
    .col { display: flex; flex-direction: column; gap: 8px; }
    .agent { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 9px; padding: 8px 10px; }
    .agent[data-st='want'] { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .agent[data-st='act'] { border-color: var(--st-act); background: var(--st-act-bg); }
    .a-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.78rem; margin-bottom: 6px; }
    .a-name { font-weight: 800; }
    .a-state { color: var(--text-dim); font-size: 0.7rem; text-align: right; }
    .bar-track { height: 6px; background: var(--w-stage); border-radius: 4px; overflow: hidden; }
    .bar { height: 100%; background: var(--st-idle); }
    .agent[data-st='act'] .bar { background: var(--st-act); }
    .bar.blockbar { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 6px, #5a4416 6px, #5a4416 12px) !important; }

    .center { display: flex; flex-direction: column; gap: 10px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 10px; padding: 14px; }
    .buffer { display: flex; gap: 6px; justify-content: center; }
    .slot { width: 44px; height: 44px; border: 2px dashed var(--st-idle-line); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-family: Consolas, monospace; font-size: 1rem; font-weight: 800; background: var(--w-stage); transition: border-color 0.2s; }
    .slot.full { border-style: solid; border-color: #e6edf3; background: var(--w-card); color: #e6edf3; }
    .sems { display: flex; flex-direction: column; gap: 6px; }
    .sem { display: flex; align-items: center; gap: 8px; background: var(--w-card); border: 1px solid var(--border); border-radius: 8px; padding: 6px 10px; font-size: 0.78rem; min-height: 34px; flex-wrap: wrap; }
    .sem-name { font-family: Consolas, monospace; font-weight: 700; width: 52px; }
    /* fichas del contador: vacios = lugares libres (huecas), llenos = ítems (llenas) */
    .toks { display: flex; gap: 3px; align-items: center; }
    .tok { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid #e6edf3; }
    .tok.full { background: #e6edf3; }
    .zero { color: var(--st-dead-fg); font-weight: 800; font-family: Consolas, monospace; }
    .mutex-holder { font-family: Consolas, monospace; font-size: 0.76rem; color: var(--text); }
    .waiters { margin-left: auto; color: var(--st-wait-fg); font-size: 0.7rem; font-family: Consolas, monospace; }

    .dead { margin-top: 12px; background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 10px; padding: 12px 14px; font-size: 0.9rem; line-height: 1.55; }

    .foot { margin-top: 12px; display: flex; gap: 12px; align-items: stretch; }
    .foot .status { flex: 1; margin-top: 0; }
    .metrics { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
    .metric { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 8px; padding: 5px 12px; font-size: 0.76rem; color: var(--text-dim); }
    .metric strong { color: var(--text); font-family: Consolas, monospace; margin-left: 6px; }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .foot { flex-direction: column; }
      .metrics { flex-direction: row; flex-wrap: wrap; }
    }
  `,
})
export class SemDetail implements OnDestroy {
  readonly cap = CAP;
  readonly total = TOTAL;

  readonly running = signal(false);
  readonly wrongOrder = signal(false);
  readonly prodSpeed = signal(4);
  readonly consSpeed = signal(4);
  readonly vacios = signal(CAP);
  readonly llenos = signal(0);
  readonly buffer = signal<string[]>([]);
  readonly agents = signal<Agent[]>(this.freshAgents());
  readonly produced = signal(0);
  readonly consumed = signal(0);
  readonly blocks = signal(0);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });
  readonly deadlocked = signal(false);

  readonly producers = computed(() => this.agents().filter((a) => a.kind === 'prod'));
  readonly consumers = computed(() => this.agents().filter((a) => a.kind === 'cons'));
  readonly slots = computed<(string | null)[]>(() => {
    const b = this.buffer();
    return Array.from({ length: CAP }, (_, i) => b[i] ?? null);
  });

  // colas de espera de cada semáforo (ids de agentes, FIFO)
  private waiting: Record<Sem, string[]> = { vacios: [], llenos: [], mutex: [] };
  private mutexFree = true;
  private mutexOwner: string | null = null;
  private rafId = 0;
  private lastTs = 0;
  private itemSeq = 0;
  private consumeClaims = 0; // ítems que los consumidores ya se repartieron en esta ronda

  private freshAgents(): Agent[] {
    const mk = (id: string, kind: Kind): Agent => ({
      id,
      kind,
      phase: 0,
      t: 0,
      dur: this.workDur(kind),
      blockedOn: null,
      left: QUOTA,
      done: false,
    });
    return [mk('P1', 'prod'), mk('P2', 'prod'), mk('C1', 'cons'), mk('C2', 'cons')];
  }

  mutexHolder(): string | null {
    return this.mutexOwner;
  }

  semWaiters(sem: Sem): string[] {
    // se lee desde el template; agents() lo re-evalúa en cada frame
    this.agents();
    return this.waiting[sem];
  }

  dots(n: number): unknown[] {
    return Array.from({ length: n });
  }

  stateLabel(a: Agent): string {
    const t = this.t();
    if (a.done) return t.done;
    if (a.blockedOn) return t.waitsOn(t.sem[a.blockedOn].toUpperCase());
    if (a.phase === 0) return a.kind === 'prod' ? t.producing : t.consuming;
    if (a.phase === 3) return a.kind === 'prod' ? t.push : t.pop;
    return t.acquiring;
  }

  /** bloqueado (ámbar) · tocando el buffer con el mutex (azul) · trabajando afuera (gris) */
  stateCls(a: Agent): string {
    if (a.done) return '';
    if (a.blockedOn) return 'want';
    return a.phase === 3 ? 'act' : '';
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
    this.logEv((t) => (wrong ? t.setWrong : t.setRight));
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

  /** otra ronda: semáforos y buffer como al principio; los totales y el registro siguen */
  private newRound(): void {
    const wasDead = this.deadlocked();
    this.vacios.set(CAP);
    this.llenos.set(0);
    this.buffer.set([]);
    this.agents.set(this.freshAgents());
    this.deadlocked.set(false);
    this.waiting = { vacios: [], llenos: [], mutex: [] };
    this.mutexFree = true;
    this.mutexOwner = null;
    this.consumeClaims = 0;
    this.logEv((t) => (wasDead ? t.againDead : t.again));
  }

  private workDur(kind: Kind): number {
    const s = kind === 'prod' ? this.prodSpeed() : this.consSpeed();
    // slider 1..10 → 2600..600 ms aprox, con jitter
    const base = 2800 - s * 220;
    return base + Math.random() * 500;
  }

  /** primer semáforo que espera cada tipo de agente, según el modo */
  private firstSem(a: Agent): Sem {
    if (a.kind === 'prod') return 'vacios';
    return this.wrongOrder() ? 'mutex' : 'llenos';
  }
  private secondSem(a: Agent): 'llenos' | 'mutex' {
    if (a.kind === 'prod') return 'mutex';
    return this.wrongOrder() ? 'llenos' : 'mutex';
  }

  private tryAcquire(sem: Sem, a: Agent): boolean {
    if (sem === 'mutex') {
      if (this.mutexFree) {
        this.mutexFree = false;
        this.mutexOwner = a.id;
        return true;
      }
    } else {
      const sig = sem === 'vacios' ? this.vacios : this.llenos;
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
      if (sem === 'mutex') this.mutexOwner = ag.id;
      this.advancePhase(ag, agents);
    } else if (sem === 'mutex') {
      this.mutexFree = true;
      this.mutexOwner = null;
    } else {
      (sem === 'vacios' ? this.vacios : this.llenos).update((v) => v + 1);
    }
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
      const sem = this.firstSem(a);
      if (this.tryAcquire(sem, a)) {
        this.advancePhase(a, agents);
      } else {
        a.blockedOn = sem;
        const id = a.id;
        this.logEv((t) => t.blockedFirst(id, t.sem[sem], sem === 'mutex'));
      }
    } else if (a.phase === 1) {
      a.phase = 2;
      const sem = this.secondSem(a);
      if (this.tryAcquire(sem, a)) {
        this.advancePhase(a, agents);
      } else {
        a.blockedOn = sem;
        const holding = a.kind === 'cons' && this.wrongOrder();
        const id = a.id;
        this.logEv((t) => t.blockedSecond(id, t.sem[sem], holding));
      }
    } else if (a.phase === 2) {
      a.phase = 3;
      a.t = 0;
      a.dur = 380;
    } else {
      // fin del acceso al buffer
      if (a.kind === 'prod') {
        const item = ITEMS[this.itemSeq++ % ITEMS.length];
        this.buffer.update((b) => [...b, item]);
        this.produced.update((p) => p + 1);
        this.release('mutex', agents);
        this.release('llenos', agents);
        const id = a.id;
        this.logEv((t) => t.pushed(id, item));
      } else {
        let item = '';
        this.buffer.update((b) => {
          item = b[0];
          return b.slice(1);
        });
        this.consumed.update((c) => c + 1);
        this.release('mutex', agents);
        this.release('vacios', agents);
        const id = a.id;
        this.logEv((t) => t.popped(id, item));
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

    const agents = this.agents().map((a) => ({ ...a }));
    for (const a of agents) {
      if (a.done || a.blockedOn !== null) continue;
      if (a.phase === 0 || a.phase === 3) {
        a.t += dt;
        if (a.t >= a.dur) this.advancePhase(a, agents);
      }
    }

    // deadlock: todos los que siguen en juego están bloqueados
    const live = agents.filter((a) => !a.done);
    const allBlocked = live.length > 0 && live.every((a) => a.blockedOn !== null);
    if (allBlocked && !this.deadlocked()) {
      this.deadlocked.set(true);
      this.logEv((t) => t.detected);
    } else if (!allBlocked && this.deadlocked()) {
      this.deadlocked.set(false);
    }

    this.agents.set(agents);
    // nada puede avanzar: terminó la ronda o quedó trabado
    if (this.deadlocked() || live.length === 0) {
      this.running.set(false);
      if (live.length === 0) {
        const b = this.blocks();
        this.logEv((t) => t.allDone(b));
      }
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
    this.vacios.set(CAP);
    this.llenos.set(0);
    this.buffer.set([]);
    this.agents.set(this.freshAgents());
    this.produced.set(0);
    this.consumed.set(0);
    this.blocks.set(0);
    this.log.set([]);
    this.deadlocked.set(false);
    this.waiting = { vacios: [], llenos: [], mutex: [] };
    this.mutexFree = true;
    this.mutexOwner = null;
    this.itemSeq = 0;
    this.consumeClaims = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
