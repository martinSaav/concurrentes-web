import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';

type Mode = 'naive' | 'orden' | 'mozo';
type PState = 'think' | 'seat' | 'f1' | 'f2' | 'eat' | 'done';

interface Phil {
  id: number;
  state: PState;
  t: number;
  dur: number;
  meals: number;
  left: number; // comidas que le quedan en esta ronda
}

const N = 5;
/** comidas de cada filósofo por ronda: después el widget se pausa solo */
const ROUND = 2;

/**
 * Filósofos comensales: simulación con 3 estrategias (naïve → deadlock,
 * orden global de recursos, mozo con N-1 asientos) + panel de Coffman.
 * Fork i está entre el filósofo i y el i+1.
 */
@Component({
  selector: 'app-deadlock-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EventLog, Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Filósofos comensales: deadlock en vivo y cómo romperlo</div>
          <div class="caption">Cada filósofo come 2 veces y el widget se pausa. Click en un filósofo que está pensando para darle hambre ya.</div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> Pausa } @else { <app-icon name="play" /> Reproducir }
          </button>
          <button type="button" class="btn" (click)="allHungry()">Todos con hambre</button>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> Reiniciar</button>
        </div>
      </div>

      <div class="seg strat" role="group" aria-label="Estrategia">
        <button type="button" [class.on]="mode() === 'naive'" [attr.aria-pressed]="mode() === 'naive'" (click)="setMode('naive')">Naïve: todos agarran el mismo lado</button>
        <button type="button" [class.on]="mode() === 'orden'" [attr.aria-pressed]="mode() === 'orden'" (click)="setMode('orden')">Orden global de recursos</button>
        <button type="button" [class.on]="mode() === 'mozo'" [attr.aria-pressed]="mode() === 'mozo'" (click)="setMode('mozo')">Mozo: máx {{ n - 1 }} sentados</button>
      </div>

      <div class="board">
        <div class="table-wrap" [class.dead]="deadlocked()">
          <svg viewBox="0 0 100 100">
            <!-- mesa -->
            <circle cx="50" cy="50" r="20" fill="#161c24" stroke="#2f3a48" stroke-width="0.8" />
            <text x="50" y="49" text-anchor="middle" font-size="3.2" fill="#8b97a6">mesa</text>
            @if (mode() === 'mozo') {
              <text x="50" y="56" text-anchor="middle" font-size="3.2" fill="#9aa4bf">
                asientos {{ seats() }}/{{ n - 1 }}
              </text>
            }

            <!-- flechas de espera (deadlock) -->
            @if (deadlocked()) {
              @for (p of phils(); track p.id) {
                <line
                  [attr.x1]="px(p.id)" [attr.y1]="py(p.id)"
                  [attr.x2]="fx(second(p.id))" [attr.y2]="fy(second(p.id))"
                  stroke="#ef5350" stroke-width="0.9" stroke-dasharray="2 1.4"
                  marker-end="url(#arrow)"
                />
              }
              <defs>
                <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill="#ef5350" />
                </marker>
              </defs>
            }

            <!-- tenedores -->
            @for (f of forkArr(); track $index; let i = $index) {
              <g>
                <!-- tenedor libre: hueco · tomado: lleno -->
                <circle
                  class="fork"
                  [attr.cx]="fcx(i)" [attr.cy]="fcy(i)" r="2.6"
                  [attr.fill]="f === null ? '#121820' : '#e6edf3'"
                  stroke="#e6edf3"
                  stroke-width="0.5"
                />
              </g>
            }

            <!-- filósofos -->
            @for (p of phils(); track p.id) {
              <g class="phil" (click)="poke(p.id)">
                <circle
                  [attr.cx]="px(p.id)" [attr.cy]="py(p.id)" r="8"
                  [attr.fill]="philFill(p)"
                  [attr.stroke]="philStroke(p)"
                  [attr.stroke-dasharray]="philDash(p)"
                  stroke-width="0.9"
                />
                <text [attr.x]="px(p.id)" [attr.y]="py(p.id) - 0.6" text-anchor="middle" font-size="3.6" font-weight="800" fill="#e6edf3">F{{ p.id }}</text>
                <text [attr.x]="px(p.id)" [attr.y]="py(p.id) + 3.6" text-anchor="middle" font-size="2.3" font-weight="700" [attr.fill]="philStroke(p)">{{ philLabel(p) }}</text>
              </g>
            }
          </svg>
          @if (deadlocked()) {
            <div class="dead-banner">
              DEADLOCK: los 5 tienen un tenedor y esperan el otro, un ciclo de espera perfecto
            </div>
          }
        </div>

        <div class="side">
          <!-- Coffman -->
          <div class="coffman">
            <div class="p-title">Condiciones de Coffman</div>
            @for (c of coffman(); track $index) {
              <div class="cf-row" [class.broken]="c.broken" [class.hot]="deadlocked() && !c.broken">
                <span class="cf-name">{{ c.name }}</span>
                @if (c.broken) { <span class="chip ok">ROTA</span> }
                @else { <span class="chip" [class.dead]="deadlocked()">SE CUMPLE</span> }
              </div>
            }
            <div class="cf-note" [innerHTML]="modeNote()"></div>
          </div>

          <!-- métricas -->
          <div class="meals">
            <div class="p-title">Comidas</div>
            @for (p of phils(); track p.id) {
              <div class="meal-row">
                <span class="meal-name">F{{ p.id }}</span>
                <div class="meal-track">
                  <div class="meal-bar" [style.width.%]="mealPct(p)"></div>
                </div>
                <span class="meal-n">{{ p.meals }}</span>
              </div>
            }
            <div class="meal-total">deadlocks: <strong>{{ deadlocks() }}</strong></div>
          </div>
        </div>
      </div>

      <app-event-log [entries]="events()">
        <span empty>
          Tocá Reproducir y después <strong>Todos con hambre</strong> en modo naïve para ver el deadlock:
          los 5 agarran su primer tenedor a la vez.
        </span>
      </app-event-log>
    </div>
  `,
  styles: `
    .strat { flex-wrap: wrap; margin-bottom: 12px; }
    .board { display: flex; gap: 12px; align-items: stretch; }
    .table-wrap { position: relative; flex: 1; min-height: 340px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 10px; transition: border-color 0.3s; }
    .table-wrap.dead { border-color: var(--st-dead); }
    .table-wrap svg { width: 100%; height: 100%; position: absolute; inset: 0; }
    .phil { cursor: pointer; }
    .fork { transition: cx 0.35s, cy 0.35s, x 0.35s, y 0.35s, fill 0.25s; }
    .dead-banner { position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); background: var(--st-dead-bg); border: 1.5px solid var(--st-dead); color: var(--st-dead-fg); border-radius: 9px; padding: 6px 14px; font-size: 0.78rem; font-weight: 700; white-space: nowrap; }

    .side { width: 250px; flex-shrink: 0; display: flex; flex-direction: column; gap: 10px; }
    .coffman, .meals { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; }
    .cf-row { display: flex; justify-content: space-between; gap: 8px; align-items: center; font-size: 0.78rem; padding: 4px 6px; border-radius: 6px; color: var(--text); }
    .cf-row.broken .cf-name { text-decoration: line-through; color: var(--text-dim); }
    .cf-row.hot { background: var(--st-dead-bg); }
    .cf-note { margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); line-height: 1.5; }
    .cf-note strong { color: var(--text); }

    .meal-row { display: grid; grid-template-columns: 26px 1fr 26px; gap: 8px; align-items: center; margin-bottom: 4px; }
    .meal-name { font-family: Consolas, monospace; font-weight: 800; font-size: 0.76rem; }
    .meal-track { height: 8px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 5px; overflow: hidden; }
    .meal-bar { height: 100%; background: #9aa7b5; transition: width 0.3s; }
    .meal-n { font-family: Consolas, monospace; font-size: 0.74rem; color: var(--text-dim); text-align: right; }
    .meal-total { margin-top: 6px; font-size: 0.76rem; color: var(--text-dim); }
    .meal-total strong { color: var(--st-dead-fg); font-family: Consolas, monospace; }

    @media (max-width: 720px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
    }
  `,
})
export class DeadlockDetail implements OnDestroy {
  readonly n = N;

  readonly running = signal(false);
  readonly mode = signal<Mode>('naive');
  readonly phils = signal<Phil[]>(this.freshPhils());
  readonly forks = signal<(number | null)[]>(Array(N).fill(null)); // dueño de cada tenedor
  readonly seats = signal(0); // asientos ocupados (modo mozo)
  readonly deadlocked = signal(false);
  readonly deadlocks = signal(0);
  readonly events = signal<string[]>([]);

  readonly forkArr = computed(() => this.forks());

  readonly coffman = computed(() => {
    const m = this.mode();
    return [
      { name: 'Exclusión mutua', broken: false },
      { name: 'Hold and wait', broken: false },
      { name: 'Sin desalojo', broken: false },
      { name: 'Espera circular', broken: m !== 'naive' },
    ];
  });

  private rafId = 0;
  private lastTs = 0;

  private freshPhils(): Phil[] {
    return Array.from({ length: N }, (_, id) => ({
      id,
      state: 'think' as PState,
      t: 0,
      dur: 1000 + Math.random() * 2500,
      meals: 0,
      left: ROUND,
    }));
  }

  /* --- geometría (viewBox 100×100) --- */
  private angleP(i: number): number {
    return (i * 2 * Math.PI) / N - Math.PI / 2;
  }
  px(i: number): number {
    return 50 + 36 * Math.cos(this.angleP(i));
  }
  py(i: number): number {
    return 50 + 36 * Math.sin(this.angleP(i));
  }
  /** posición base del tenedor i (entre filósofo i e i+1) */
  private angleF(i: number): number {
    return ((i + 0.5) * 2 * Math.PI) / N - Math.PI / 2;
  }
  fx(i: number): number {
    return 50 + 26 * Math.cos(this.angleF(i));
  }
  fy(i: number): number {
    return 50 + 26 * Math.sin(this.angleF(i));
  }
  /** posición actual: si tiene dueño, se corre hacia él */
  fcx(i: number): number {
    const owner = this.forks()[i];
    if (owner === null) return this.fx(i);
    return this.fx(i) + (this.px(owner) - this.fx(i)) * 0.42;
  }
  fcy(i: number): number {
    const owner = this.forks()[i];
    if (owner === null) return this.fy(i);
    return this.fy(i) + (this.py(owner) - this.fy(i)) * 0.42;
  }

  /* --- tenedores de cada filósofo: fork i (derecha) y fork i-1 (izquierda) --- */
  private forkA(id: number): number {
    return id; // el que agarra primero en modo naïve
  }
  private forkB(id: number): number {
    return (id + N - 1) % N;
  }
  /** primer y segundo tenedor según la estrategia */
  first(id: number): number {
    if (this.mode() === 'orden') return Math.min(this.forkA(id), this.forkB(id));
    return this.forkA(id);
  }
  second(id: number): number {
    if (this.mode() === 'orden') return Math.max(this.forkA(id), this.forkB(id));
    return this.forkB(id);
  }

  /* estado: pensando (gris) · esperando tenedores (ámbar) · comiendo (azul) · en deadlock (rojo) */
  private st(p: Phil): 'idle' | 'want' | 'act' | 'dead' {
    if (this.deadlocked()) return 'dead';
    if (p.state === 'eat') return 'act';
    if (p.state === 'think') return 'idle';
    return 'want';
  }

  philLabel(p: Phil): string {
    if (p.state === 'done') return 'LISTO';
    return { idle: 'PIENSA', want: 'ESPERA', act: 'COME', dead: 'BLOQUEADO' }[this.st(p)];
  }

  philFill(p: Phil): string {
    return { idle: '#161c24', want: '#241c0c', act: '#13254a', dead: '#2a1518' }[this.st(p)];
  }

  philStroke(p: Phil): string {
    return { idle: '#8b97a6', want: '#e0a43a', act: '#4c8dff', dead: '#ef5350' }[this.st(p)];
  }

  philDash(p: Phil): string | null {
    return this.st(p) === 'want' ? '2 1.4' : null;
  }

  mealPct(p: Phil): number {
    const max = Math.max(1, ...this.phils().map((x) => x.meals));
    return (p.meals / max) * 100;
  }

  modeNote(): string {
    switch (this.mode()) {
      case 'naive':
        return 'Las 4 condiciones se cumplen → el deadlock es <strong>posible</strong> (no seguro: hace falta el timing exacto).';
      case 'orden':
        return 'Todos toman los tenedores en <strong>orden global creciente</strong> (F4 invierte su orden natural) → no puede cerrarse el ciclo: se rompe la espera circular.';
      case 'mozo':
        return 'Un semáforo con <strong>' + (N - 1) + ' permisos</strong>: nunca están los 5 sentados a la vez → siempre alguno consigue ambos tenedores: se rompe la espera circular.';
    }
  }

  setMode(m: Mode): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    this.softReset();
    this.logEv(
      m === 'naive'
        ? 'Modo naïve: cada filósofo agarra primero SU tenedor derecho. Con el timing justo… deadlock.'
        : m === 'orden'
          ? 'Orden global: los recursos se piden siempre en el mismo orden (jerarquía). Adiós ciclo.'
          : 'Mozo: a lo sumo ' + (N - 1) + ' filósofos con hambre a la mesa (semáforo con N−1 permisos).',
    );
  }

  poke(id: number): void {
    const ps = this.phils().map((p) => ({ ...p }));
    const p = ps[id];
    if (p.state === 'done') {
      p.state = 'think';
      p.left = 1;
    }
    if (p.state !== 'think') return;
    p.t = p.dur;
    this.phils.set(ps);
    if (!this.running()) this.toggleRun();
  }

  allHungry(): void {
    const ps = this.phils().map((p) =>
      p.state === 'done' ? { ...p, state: 'think' as PState, left: 1, t: p.dur } : p.state === 'think' ? { ...p, t: p.dur } : { ...p },
    );
    this.phils.set(ps);
    this.logEv('Todos con hambre a la vez: el escenario perfecto para el ciclo.');
    if (!this.running()) this.toggleRun();
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // terminó la ronda (o quedó trabada en deadlock): otra desde cero, con la misma estrategia
      if (this.deadlocked() || this.phils().every((p) => p.state === 'done')) {
        this.logEv(this.deadlocked() ? 'Otra ronda desde cero: el deadlock no se destraba solo.' : `Otra ronda: cada filósofo vuelve a comer ${ROUND} veces.`);
        this.softReset();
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

    const ps = this.phils().map((p) => ({ ...p }));
    const fk = [...this.forks()];

    for (const p of ps) {
      switch (p.state) {
        case 'think':
          p.t += dt;
          if (p.t >= p.dur) {
            if (this.mode() === 'mozo') {
              p.state = 'seat';
            } else {
              p.state = 'f1';
            }
            p.t = 0;
          }
          break;
        case 'seat':
          if (this.seats() < N - 1) {
            this.seats.update((s) => s + 1);
            p.state = 'f1';
          }
          break;
        case 'f1': {
          const f = this.first(p.id);
          if (fk[f] === null) {
            fk[f] = p.id;
            p.state = 'f2';
            this.logEv(`F${p.id} agarra el tenedor ${f} y va por el ${this.second(p.id)}.`);
          }
          break;
        }
        case 'f2': {
          const f = this.second(p.id);
          if (fk[f] === null) {
            fk[f] = p.id;
            p.state = 'eat';
            p.t = 0;
            p.dur = 1300 + Math.random() * 900;
          }
          break;
        }
        case 'eat':
          p.t += dt;
          if (p.t >= p.dur) {
            fk[this.first(p.id)] = null;
            fk[this.second(p.id)] = null;
            if (this.mode() === 'mozo') this.seats.update((s) => Math.max(0, s - 1));
            p.meals++;
            p.left--;
            p.state = p.left > 0 ? 'think' : 'done';
            p.t = 0;
            p.dur = 1000 + Math.random() * 2500;
            this.logEv(`F${p.id} termina de comer (${p.meals}) y suelta los dos tenedores.`);
          }
          break;
      }
    }

    // deadlock: los 5 en f2 (cada uno con un tenedor, esperando el del vecino)
    const dead = ps.every((p) => p.state === 'f2') && fk.every((o) => o !== null);
    if (dead && !this.deadlocked()) {
      this.deadlocked.set(true);
      this.deadlocks.update((d) => d + 1);
      this.logEv(
        '<strong>DEADLOCK</strong>: F0→espera el tenedor de F1→espera el de F2→…→espera el de F0. ' +
          'Ciclo cerrado, nadie suelta nada (hold and wait + sin desalojo). Cambiá de estrategia o tocá Reproducir para otra ronda.',
      );
    } else if (!dead && this.deadlocked()) {
      this.deadlocked.set(false);
    }

    this.phils.set(ps);
    this.forks.set(fk);
    // nada puede avanzar: comieron todos o quedaron trabados
    const allDone = ps.every((p) => p.state === 'done');
    if (allDone || this.deadlocked()) {
      this.running.set(false);
      if (allDone) {
        this.logEv(
          `<span class="evlog-end"><strong>Se pausó solo</strong>: los ${N} comieron ${ROUND} veces sin deadlock. ` +
            'Reproducir arranca otra ronda; en modo naïve probá <strong>Todos con hambre</strong>.</span>',
        );
      }
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(html: string): void {
    this.events.update((e) => [...e.slice(-199), html]);
  }

  private softReset(): void {
    this.phils.set(this.freshPhils());
    this.forks.set(Array(N).fill(null));
    this.seats.set(0);
    this.deadlocked.set(false);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.softReset();
    this.deadlocks.set(0);
    this.events.set([]);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
