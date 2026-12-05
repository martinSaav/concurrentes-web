import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';

interface LogEntry {
  thread: 1 | 2;
  text: string;
}

const OPS = ['LOAD r ← contador', 'ADD  r ← r + 1', 'STORE contador ← r'] as const;

/**
 * Explorador de entrelazados: dos hilos incrementan un contador compartido.
 * Cada incremento son 3 micro-ops (load/add/store). El usuario elige qué hilo
 * avanza (o usa presets/aleatorio) y ve cómo el resultado depende del orden.
 */
@Component({
  selector: 'app-race-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Interleaving explorer: <code>contador += 1</code> × 2 hilos</div>
          <div class="caption">
            Vos sos el scheduler: elegí qué hilo ejecuta la próxima micro-operación.
          </div>
        </div>
        <div class="controls">
          <span class="ctl-label">Entrelazado:</span>
          <div class="seg" role="group" aria-label="Entrelazado de ejemplo">
            <button type="button" (click)="preset('seq')">Secuencial</button>
            <button type="button" (click)="preset('lost')">Lost update</button>
            <button type="button" (click)="preset('rand')">Aleatorio</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> Reiniciar</button>
          <div class="seg" role="group" aria-label="Velocidad">
            @for (s of speedOptions; track s) {
              <button type="button" [class.on]="speed() === s" [attr.aria-pressed]="speed() === s" (click)="setSpeed(s)">{{ speedLabel(s) }}×</button>
            }
          </div>
        </div>
      </div>

      <div class="board">
        <!-- Hilo 1 -->
        <div class="thread" [class.done]="pc1() >= 3">
          <div class="th-head">
            <span class="tag t1">T1</span><span>Hilo 1</span>
            <button type="button" class="btn small" (click)="manualStep(1)" [disabled]="pc1() >= 3 || animRunning()">
              Ejecutar paso <app-icon name="next" />
            </button>
          </div>
          <div class="ops">
            @for (op of ops; track $index; let i = $index) {
              <div class="op" [class.now]="pc1() === i" [class.past]="pc1() > i">{{ op }}</div>
            }
          </div>
          <div class="reg">registro r₁ = <strong>{{ r1() === null ? '—' : r1() }}</strong></div>
        </div>

        <!-- Memoria compartida -->
        <div class="mem">
          <div class="mem-label">memoria compartida</div>
          <div class="mem-box" [class.flash]="memFlash()">
            <div class="mem-var">contador</div>
            <div class="mem-val">{{ counter() }}</div>
          </div>
          @if (doneAll()) {
            <div class="verdict" [class.ok]="counter() === 2" [class.bad]="counter() !== 2">
              @if (counter() === 2) {
                contador = 2 · este entrelazado zafó
              } @else {
                contador = {{ counter() }} · se perdió un incremento
              }
            </div>
          }
          <div class="timeline">
            @for (e of timeline(); track $index) {
              <span class="tag" [class.t1]="e === 1" [class.t2]="e === 2">T{{ e }}</span>
            }
          </div>
        </div>

        <!-- Hilo 2 -->
        <div class="thread" [class.done]="pc2() >= 3">
          <div class="th-head">
            <span class="tag t2">T2</span><span>Hilo 2</span>
            <button type="button" class="btn small" (click)="manualStep(2)" [disabled]="pc2() >= 3 || animRunning()">
              Ejecutar paso <app-icon name="next" />
            </button>
          </div>
          <div class="ops">
            @for (op of ops; track $index; let i = $index) {
              <div class="op" [class.now]="pc2() === i" [class.past]="pc2() > i">{{ op }}</div>
            }
          </div>
          <div class="reg">registro r₂ = <strong>{{ r2() === null ? '—' : r2() }}</strong></div>
        </div>
      </div>

      <div class="status" [class.idle]="log().length === 0">
        @if (log().length === 0) {
          Elegí "ejecutar paso" en algún hilo, o probá los presets. El de
          <strong>Lost update</strong> muestra el peor entrelazado.
        } @else {
          @for (e of lastLog(); track $index) {
            <div class="logline">
              <span class="tag" [class.t1]="e.thread === 1" [class.t2]="e.thread === 2">T{{ e.thread }}</span>
              <span [innerHTML]="e.text"></span>
            </div>
          }
        }
      </div>

      <!-- corrida masiva -->
      <div class="mass">
        <div class="mass-head">
          <div>
            <strong>Corrida masiva:</strong> ejecutar
            <strong>{{ massN }}</strong> entrelazados al azar y contar resultados
          </div>
          <button type="button" class="btn primary" (click)="massRun()"><app-icon name="play" /> Correr {{ massN }}</button>
        </div>
        @if (mass(); as m) {
          <div class="bars">
            <div class="barrow">
              <span class="barlabel ok-t">contador = 2 (correcto)</span>
              <div class="bartrack">
                <div class="bar okbar" [style.width.%]="(m.ok / massN) * 100"></div>
              </div>
              <span class="barval">{{ m.ok }} · {{ ((m.ok / massN) * 100).toFixed(1) }}%</span>
            </div>
            <div class="barrow">
              <span class="barlabel bad-t">contador = 1 (lost update)</span>
              <div class="bartrack">
                <div class="bar badbar" [style.width.%]="(m.bad / massN) * 100"></div>
              </div>
              <span class="barval">{{ m.bad }} · {{ ((m.bad / massN) * 100).toFixed(1) }}%</span>
            </div>
          </div>
          <div class="mass-note">
            El bug aparece en una fracción de las corridas — por eso "lo probé y anduvo" no
            demuestra nada. Correcto = correcto para <strong>todos</strong> los entrelazados.
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .ctl-label { font-size: 0.78rem; color: var(--text-dim); }

    .board { display: grid; grid-template-columns: 1fr 0.9fr 1fr; gap: 12px; align-items: stretch; }
    .thread { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 12px; transition: opacity 0.3s; }
    .thread.done { opacity: 0.65; }
    .th-head { display: flex; align-items: center; gap: 8px; font-weight: 700; margin-bottom: 10px; font-size: 0.92rem; }
    .th-head .btn { margin-left: auto; }
    /* T1 y T2 se distinguen por relleno y rótulo, no por color: el color queda para el estado */
    .tag { flex-shrink: 0; font-family: Consolas, monospace; font-size: 0.68rem; font-weight: 800; border-radius: 5px; padding: 1px 7px; border: 1px solid #e6edf3; }
    .tag.t1 { background: #e6edf3; color: #0f1419; }
    .tag.t2 { background: transparent; color: #e6edf3; }
    .ops { display: flex; flex-direction: column; gap: 5px; }
    .op { font-family: Consolas, monospace; font-size: 0.78rem; padding: 6px 10px; border-radius: 6px; background: var(--w-stage); border: 1px solid var(--w-line); color: var(--text-dim); transition: all 0.2s; }
    .op.now { border-color: var(--st-act); color: #fff; background: var(--st-act-bg); }
    .op.past { color: #4a5570; text-decoration: line-through; }
    .reg { margin-top: 10px; font-family: Consolas, monospace; font-size: 0.82rem; color: var(--text-dim); }
    .reg strong { color: var(--text); font-size: 1.05rem; }

    .mem { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 10px; padding: 12px; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; }
    .mem-label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--st-idle); font-weight: 700; }
    .mem-box { background: var(--w-card); border: 2px solid var(--st-idle-line); border-radius: 10px; padding: 10px 22px; text-align: center; transition: border-color 0.2s; }
    .mem-box.flash { border-color: var(--st-act); }
    .mem-var { font-family: Consolas, monospace; font-size: 0.75rem; color: var(--text-dim); }
    .mem-val { font-family: Consolas, monospace; font-size: 2rem; font-weight: 800; color: var(--text); line-height: 1.2; }
    .verdict { font-size: 0.82rem; font-weight: 700; padding: 6px 12px; border-radius: 8px; text-align: center; }
    .verdict.ok { background: var(--st-ok-bg); color: var(--st-ok-fg); border: 1px solid var(--st-ok); }
    .verdict.bad { background: var(--st-dead-bg); color: var(--st-dead-fg); border: 1px solid var(--st-dead); }
    .timeline { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; min-height: 22px; }

    .logline { display: flex; gap: 8px; align-items: baseline; }

    .mass { margin-top: 12px; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 12px 14px; }
    .mass-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 0.9rem; }
    .bars { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
    .barrow { display: grid; grid-template-columns: 210px 1fr 110px; gap: 10px; align-items: center; font-size: 0.8rem; }
    .barlabel { text-align: right; font-family: Consolas, monospace; font-size: 0.74rem; }
    .ok-t { color: var(--st-ok-fg); }
    .bad-t { color: var(--st-dead-fg); }
    .bartrack { background: var(--w-stage); border: 1px solid var(--border); border-radius: 6px; height: 20px; overflow: hidden; }
    .bar { height: 100%; transition: width 0.5s ease; }
    .okbar { background: var(--st-ok); }
    .badbar { background: var(--st-dead); }
    .barval { font-family: Consolas, monospace; font-size: 0.74rem; color: var(--text-dim); }
    .mass-note { margin-top: 10px; color: var(--text-dim); font-size: 0.8rem; }
    .mass-note strong { color: var(--text); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .barrow { grid-template-columns: 1fr; gap: 2px; }
      .barlabel { text-align: left; }
    }
  `,
})
export class RaceDetail implements OnDestroy {
  readonly ops = OPS;
  readonly massN = 500;
  readonly speedOptions = [0.5, 1, 1.5, 2];

  readonly pc1 = signal(0);
  readonly pc2 = signal(0);
  readonly r1 = signal<number | null>(null);
  readonly r2 = signal<number | null>(null);
  readonly counter = signal(0);
  readonly log = signal<LogEntry[]>([]);
  readonly timeline = signal<(1 | 2)[]>([]);
  readonly memFlash = signal(false);
  readonly speed = signal(1);
  readonly animRunning = signal(false);
  readonly mass = signal<{ ok: number; bad: number } | null>(null);

  readonly doneAll = computed(() => this.pc1() >= 3 && this.pc2() >= 3);
  readonly lastLog = computed(() => this.log().slice(-2));

  private queue: (1 | 2)[] = [];
  private rafId = 0;
  private lastTs = 0;
  private acc = 0;

  speedLabel(s: number): string {
    return String(s).replace('.', ',');
  }

  setSpeed(s: number): void {
    this.speed.set(s);
  }

  /** ejecuta la próxima micro-op del hilo t */
  step(t: 1 | 2): void {
    const pc = t === 1 ? this.pc1 : this.pc2;
    const reg = t === 1 ? this.r1 : this.r2;
    const i = pc();
    if (i >= 3) return;
    let text = '';
    if (i === 0) {
      reg.set(this.counter());
      text = `<code>LOAD</code> — lee contador = <strong>${reg()}</strong> a su registro`;
    } else if (i === 1) {
      reg.update((v) => (v ?? 0) + 1);
      text = `<code>ADD</code> — su registro pasa a <strong>${reg()}</strong> (el contador sigue en ${this.counter()})`;
    } else {
      this.counter.set(reg() ?? 0);
      this.memFlash.set(true);
      setTimeout(() => this.memFlash.set(false), 300);
      text = `<code>STORE</code> — escribe <strong>${reg()}</strong> al contador`;
      const other = t === 1 ? this.r2() : this.r1();
      const otherPc = t === 1 ? this.pc2() : this.pc1();
      if (otherPc > 0 && otherPc < 3 && other !== null && other <= (reg() ?? 0)) {
        text += ` — ojo: el otro hilo leyó ANTES de esta escritura: su store va a pisar este valor`;
      }
    }
    pc.set(i + 1);
    this.log.update((l) => [...l, { thread: t, text }]);
    this.timeline.update((tl) => [...tl, t]);
    if (this.doneAll() && this.counter() !== 2) {
      this.log.update((l) => [
        ...l,
        { thread: t, text: `<strong>Resultado final: ${this.counter()}</strong> — un incremento se perdió (lost update). Dos hilos leyeron el mismo valor viejo.` },
      ]);
    }
  }

  manualStep(t: 1 | 2): void {
    this.stopAnim();
    this.step(t);
  }

  preset(kind: 'seq' | 'lost' | 'rand'): void {
    this.reset();
    if (kind === 'seq') {
      this.queue = [1, 1, 1, 2, 2, 2];
    } else if (kind === 'lost') {
      this.queue = [1, 2, 1, 2, 1, 2];
    } else {
      const remaining = { 1: 3, 2: 3 };
      const q: (1 | 2)[] = [];
      while (remaining[1] + remaining[2] > 0) {
        const pick: 1 | 2 =
          remaining[1] === 0 ? 2 : remaining[2] === 0 ? 1 : Math.random() < 0.5 ? 1 : 2;
        q.push(pick);
        remaining[pick]--;
      }
      this.queue = q;
    }
    this.animRunning.set(true);
    this.lastTs = performance.now();
    this.acc = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    const dt = Math.min(now - this.lastTs, 100) * this.speed();
    this.lastTs = now;
    this.acc += dt;
    if (this.acc >= 650) {
      this.acc = 0;
      const t = this.queue.shift();
      if (t !== undefined) this.step(t);
      if (this.queue.length === 0) {
        this.stopAnim();
        return;
      }
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private stopAnim(): void {
    this.animRunning.set(false);
    cancelAnimationFrame(this.rafId);
    this.queue = [];
  }

  reset(): void {
    this.stopAnim();
    this.pc1.set(0);
    this.pc2.set(0);
    this.r1.set(null);
    this.r2.set(null);
    this.counter.set(0);
    this.log.set([]);
    this.timeline.set([]);
  }

  /** simula massN entrelazados al azar (sin animar) y cuenta resultados */
  massRun(): void {
    let ok = 0;
    let bad = 0;
    for (let k = 0; k < this.massN; k++) {
      let c = 0;
      const regs: [number, number] = [0, 0];
      const pcs: [number, number] = [0, 0];
      while (pcs[0] < 3 || pcs[1] < 3) {
        const t = pcs[0] >= 3 ? 1 : pcs[1] >= 3 ? 0 : Math.random() < 0.5 ? 0 : 1;
        const pc = pcs[t];
        if (pc === 0) regs[t] = c;
        else if (pc === 1) regs[t]++;
        else c = regs[t];
        pcs[t]++;
      }
      if (c === 2) ok++;
      else bad++;
    }
    this.mass.set({ ok, bad });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
