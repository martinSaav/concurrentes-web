import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type Kind = 'rc' | 'arc';

interface Ref {
  id: number;
  owner: 0 | 1; // 0 = hilo principal, 1 = hilo secundario
}

const ES = {
  ...COMMON_ES,
  title: 'Arc vs Rc: el contador de referencias',
  caption: 'Clonar sube el contador; dropear lo baja. En 0, el dato se libera.',
  pointer: 'Tipo de puntero',
  mainThread: 'Hilo principal',
  thread2: 'Hilo 2',
  notSpawned: '(no lanzado)',
  noRefs: '— sin referencias —',
  counter: 'contador',
  atomic: 'atómico',
  notAtomic: 'NO atómico',
  data: 'dato',
  freed: 'liberado',
  moveToThread: 'Mover a otro hilo',
  errBody: '<strong>No compila.</strong> El compilador lo frena <em>antes</em> de que exista el bug. La razón está abajo.',
  whyDangerous: 'Ver por qué es peligroso',
  raceHead: 'Qué pasaría si Rc cruzara hilos: <code>contador += 1</code> desde dos hilos',
  raceSteps: [
    '<code>LOAD</code> — lee el contador: <strong>1</strong>',
    '<code>LOAD</code> — lee el contador: <strong>1</strong> (¡el mismo valor!)',
    '<code>ADD</code> — calcula 1 + 1 = <strong>2</strong>',
    '<code>ADD</code> — calcula 1 + 1 = <strong>2</strong>',
    '<code>STORE</code> — escribe <strong>2</strong>',
    '<code>STORE</code> — escribe <strong>2</strong> y pisa al otro: se perdió un incremento',
  ],
  raceOut: (n: number) =>
    `Contador real: <strong class="bad-t">${n}</strong> · debería ser <strong class="ok-t">3</strong> → cuando cada hilo dropee su referencia, el contador llega a 0 <strong>antes de tiempo</strong> y el dato se libera mientras alguien lo sigue usando: <strong class="bad-t">use after free</strong>.`,
  idle: '<strong>Rc</strong> y <strong>Arc</strong> hacen lo mismo — compartir ownership contando referencias — pero <strong>Arc usa un contador atómico</strong>. Probá mover cada uno a otro hilo.',
  pickArc:
    '<strong>Arc</strong>: el contador se actualiza con <strong>operaciones atómicas</strong>. Por eso implementa <code>Send</code> y <code>Sync</code>, y sí se puede compartir entre hilos (a costa de ser un poco más lento).',
  pickRc: '<strong>Rc</strong>: contador NO atómico — más rápido, pero solo sirve <strong>dentro de un mismo hilo</strong>. Probá moverlo a otro hilo.',
  cloned: (kind: string, n: number) =>
    `<code>${kind}::clone(&amp;dato)</code> → el contador sube a <strong>${n}</strong>. Ojo: <strong>no se copia el dato</strong>, solo se crea otro puntero al mismo lugar del heap.`,
  freedMsg:
    'El contador llegó a <strong>0</strong> → se ejecuta el <code>Drop</code> y <strong>se libera la memoria</strong>. Ese es todo el mecanismo: el último en irse apaga la luz.',
  dropped: (n: number) => `<code>drop()</code> → el contador baja a <strong>${n}</strong>. El dato sigue vivo.`,
  noCompile:
    '<strong>No compila.</strong> <code>Rc&lt;T&gt;</code> no implementa <code>Send</code>, así que el borrow checker <strong>impide</strong> moverlo a otro hilo.',
  moved: (n: number) =>
    `<code>Arc::clone(&amp;dato)</code> movido al hilo 2 con una closure <code>move</code>. Contador: <strong>${n}</strong>. Ahora <strong>dos hilos</strong> son dueños del mismo dato, y el contador atómico banca los clones/drops concurrentes.`,
  raceMsg:
    'Este es el motivo de fondo: el <code>+= 1</code> del contador de <strong>Rc</strong> son tres instrucciones (load/add/store). Con dos hilos se entrelazan y el conteo queda mal. <strong>Arc</strong> usa <code>fetch_add</code> atómico y por eso es seguro.',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Arc vs Rc: the reference count',
  caption: 'Cloning raises the count; dropping lowers it. At 0, the data is freed.',
  pointer: 'Pointer type',
  mainThread: 'Main thread',
  thread2: 'Thread 2',
  notSpawned: '(not spawned)',
  noRefs: '— no references —',
  counter: 'count',
  atomic: 'atomic',
  notAtomic: 'NOT atomic',
  data: 'data',
  freed: 'freed',
  moveToThread: 'Move to another thread',
  errBody: "<strong>It doesn't compile.</strong> The compiler stops it <em>before</em> the bug can exist. The reason is below.",
  whyDangerous: "See why it's dangerous",
  raceHead: 'What would happen if Rc crossed threads: <code>count += 1</code> from two threads',
  raceSteps: [
    '<code>LOAD</code> — reads the count: <strong>1</strong>',
    '<code>LOAD</code> — reads the count: <strong>1</strong> (the same value!)',
    '<code>ADD</code> — computes 1 + 1 = <strong>2</strong>',
    '<code>ADD</code> — computes 1 + 1 = <strong>2</strong>',
    '<code>STORE</code> — writes <strong>2</strong>',
    '<code>STORE</code> — writes <strong>2</strong> and overwrites the other: an increment was lost',
  ],
  raceOut: (n) =>
    `Actual count: <strong class="bad-t">${n}</strong> · it should be <strong class="ok-t">3</strong> → when each thread drops its reference, the count reaches 0 <strong>too early</strong> and the data is freed while someone is still using it: <strong class="bad-t">use after free</strong>.`,
  idle: '<strong>Rc</strong> and <strong>Arc</strong> do the same thing — share ownership by counting references — but <strong>Arc uses an atomic counter</strong>. Try moving each one to another thread.',
  pickArc:
    "<strong>Arc</strong>: the count is updated with <strong>atomic operations</strong>. That's why it implements <code>Send</code> and <code>Sync</code>, and can be shared between threads (at the cost of being a bit slower).",
  pickRc: '<strong>Rc</strong>: NON-atomic count — faster, but only usable <strong>within a single thread</strong>. Try moving it to another thread.',
  cloned: (kind, n) =>
    `<code>${kind}::clone(&amp;data)</code> → the count goes up to <strong>${n}</strong>. Careful: <strong>the data isn't copied</strong>, only another pointer to the same place on the heap is created.`,
  freedMsg:
    'The count reached <strong>0</strong> → <code>Drop</code> runs and <strong>the memory is freed</strong>. That is the whole mechanism: the last one out turns off the lights.',
  dropped: (n) => `<code>drop()</code> → the count goes down to <strong>${n}</strong>. The data is still alive.`,
  noCompile:
    "<strong>It doesn't compile.</strong> <code>Rc&lt;T&gt;</code> doesn't implement <code>Send</code>, so the borrow checker <strong>prevents</strong> moving it to another thread.",
  moved: (n) =>
    `<code>Arc::clone(&amp;data)</code> moved to thread 2 with a <code>move</code> closure. Count: <strong>${n}</strong>. Now <strong>two threads</strong> own the same data, and the atomic counter handles the concurrent clones/drops.`,
  raceMsg:
    "This is the underlying reason: <strong>Rc</strong>'s count <code>+= 1</code> is three instructions (load/add/store). With two threads they interleave and the count ends up wrong. <strong>Arc</strong> uses an atomic <code>fetch_add</code>, and that's why it's safe.",
};

type Text = typeof ES;

/**
 * Arc vs Rc: el contador de referencias y por qué Rc no es Send.
 * Incluye la simulación del incremento NO atómico del contador de Rc,
 * que es exactamente la razón por la que el compilador lo prohíbe.
 */
@Component({
  selector: 'app-arc-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <div class="seg" role="group" [attr.aria-label]="t().pointer">
            <button type="button" [class.on]="kind() === 'rc'" [attr.aria-pressed]="kind() === 'rc'" (click)="setKind('rc')">Rc&lt;T&gt;</button>
            <button type="button" [class.on]="kind() === 'arc'" [attr.aria-pressed]="kind() === 'arc'" (click)="setKind('arc')">Arc&lt;T&gt;</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="board">
        <!-- hilo principal -->
        <div class="thread">
          <div class="th-head">{{ t().mainThread }}</div>
          <div class="refs">
            @for (r of refsOf(0); track r.id) {
              <span class="ref">{{ kind() === 'rc' ? 'Rc' : 'Arc' }} #{{ r.id }}</span>
            }
            @if (refsOf(0).length === 0) { <span class="none">{{ t().noRefs }}</span> }
          </div>
          <div class="acts">
            <button class="act" (click)="clone(0)" [disabled]="freed() || refsOf(0).length === 0">
              + clone()
            </button>
            <button class="act" (click)="drop(0)" [disabled]="refsOf(0).length === 0">
              − drop()
            </button>
          </div>
        </div>

        <!-- heap -->
        <div class="heap" [class.freed]="freed()">
          <div class="heap-label">HEAP</div>
          <div class="cell">
            <div class="c-label">{{ t().counter }}</div>
            <div class="c-val" [class.zero]="count() === 0">{{ displayCount() }}</div>
            <div class="c-kind" [class.at]="kind() === 'arc'">
              {{ kind() === 'arc' ? t().atomic : t().notAtomic }}
            </div>
          </div>
          <div class="cell data" [class.gone]="freed()">
            <div class="c-label">{{ t().data }}</div>
            <div class="d-val">{{ freed() ? t().freed : 'vec![1, 2, 3]' }}</div>
          </div>
        </div>

        <!-- hilo secundario -->
        <div class="thread" [class.off]="!spawned()">
          <div class="th-head">{{ t().thread2 }} {{ spawned() ? '' : t().notSpawned }}</div>
          <div class="refs">
            @for (r of refsOf(1); track r.id) {
              <span class="ref">{{ kind() === 'rc' ? 'Rc' : 'Arc' }} #{{ r.id }}</span>
            }
            @if (refsOf(1).length === 0) { <span class="none">{{ t().noRefs }}</span> }
          </div>
          <div class="acts">
            <button class="act send" (click)="sendToThread()" [disabled]="freed() || refsOf(0).length === 0">
              {{ t().moveToThread }}
            </button>
            <button class="act" (click)="drop(1)" [disabled]="refsOf(1).length === 0">− drop()</button>
          </div>
        </div>
      </div>

      @if (compileError()) {
        <div class="cerror">
          <div class="ce-head">error[E0277]: <code>Rc&lt;Vec&lt;i32&gt;&gt;</code> cannot be sent between threads safely</div>
          <div class="ce-body">
            <code>the trait \`Send\` is not implemented for \`Rc&lt;Vec&lt;i32&gt;&gt;\`</code><br />
            <span [innerHTML]="t().errBody"></span>
          </div>
          <button type="button" class="btn danger demo" (click)="raceDemo()">{{ t().whyDangerous }}</button>
        </div>
      }

      @if (race(); as r) {
        <div class="race">
          <div class="r-head" [innerHTML]="t().raceHead"></div>
          <div class="r-steps">
            @for (s of r.steps; track $index) {
              <div class="r-step" [class.bad]="s.bad">
                <span class="tag" [class.t1]="s.th === 1" [class.t2]="s.th === 2">T{{ s.th }}</span>
                <span [innerHTML]="t().raceSteps[$index]"></span>
              </div>
            }
          </div>
          <div class="r-out" [innerHTML]="t().raceOut(r.final)"></div>
        </div>
      }

      <div class="status" [class.idle]="!msg()">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: 1fr 0.9fr 1fr; gap: 12px; align-items: stretch; }
    .thread { background: var(--w-card); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px; transition: opacity 0.2s; }
    .thread.off { opacity: 0.55; }
    .th-head { font-weight: 800; font-size: 0.82rem; color: #fff; }
    .refs { display: flex; flex-wrap: wrap; gap: 4px; min-height: 30px; align-content: flex-start; }
    .ref { background: var(--st-act-bg); border: 1px solid var(--st-act); color: var(--st-act-fg); border-radius: 5px; padding: 2px 8px; font-size: 0.68rem; font-family: Consolas, monospace; }
    .none { font-size: 0.7rem; color: var(--st-idle); font-style: italic; }
    .acts { display: flex; gap: 5px; flex-wrap: wrap; margin-top: auto; }
    .act { flex: 1; min-width: 84px; background: var(--panel-2); color: var(--text); border: 1px solid var(--border); border-radius: 7px; padding: 6px 8px; cursor: pointer; font-size: 0.72rem; font-weight: 600; }
    .act:hover:not(:disabled) { background: #2d3750; }
    .act:disabled { opacity: 0.35; cursor: default; }


    .heap { background: var(--w-stage); border: 2px solid var(--st-idle-line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center; transition: border-color 0.3s; }
    .heap.freed { border-color: var(--st-dead); }
    .heap-label { font-size: 0.62rem; letter-spacing: 2px; color: var(--st-idle); font-weight: 800; }
    .cell { background: var(--w-stage); border: 1px solid var(--border); border-radius: 8px; padding: 6px 16px; text-align: center; width: 100%; }
    .c-label { font-size: 0.6rem; color: var(--st-idle); text-transform: uppercase; letter-spacing: 1px; }
    .c-val { font-family: Consolas, monospace; font-size: 1.8rem; font-weight: 800; color: var(--text); line-height: 1.15; }
    .c-val.zero { color: var(--st-dead-fg); }
    .c-kind { font-size: 0.6rem; color: var(--st-dead-fg); font-weight: 700; }
    .c-kind.at { color: var(--st-ok-fg); }
    .d-val { font-family: Consolas, monospace; font-size: 0.78rem; color: var(--text); }
    .cell.data.gone .d-val { color: var(--st-dead-fg); }

    .cerror { margin-top: 12px; background: var(--st-dead-bg); border: 1px solid var(--st-dead); border-radius: 10px; padding: 11px 14px; }
    .ce-head { font-family: Consolas, monospace; font-size: 0.8rem; color: var(--st-dead-fg); font-weight: 700; margin-bottom: 6px; }
    .ce-body { font-size: 0.82rem; color: var(--text); line-height: 1.6; }
    .ce-body code { font-size: 0.76rem; }
    .demo { margin-top: 9px; }

    .race { margin-top: 12px; background: var(--w-card); border: 1px solid var(--st-dead); border-radius: 10px; padding: 11px 14px; }
    .r-head { font-size: 0.82rem; font-weight: 700; color: var(--text); margin-bottom: 8px; }
    .r-steps { display: flex; flex-direction: column; gap: 3px; }
    .r-step { display: flex; gap: 8px; align-items: baseline; font-size: 0.78rem; color: var(--text); }
    .r-step.bad { color: var(--st-dead-fg); }
    /* T1 y T2 se distinguen por relleno, no por color */
    .tag { flex-shrink: 0; font-family: Consolas, monospace; font-size: 0.64rem; font-weight: 800; border-radius: 4px; padding: 0 6px; border: 1px solid #e6edf3; }
    .tag.t1 { background: #e6edf3; color: #0f1419; }
    .tag.t2 { background: transparent; color: #e6edf3; }
    .r-out { margin-top: 9px; padding-top: 8px; border-top: 1px dashed var(--border); font-size: 0.82rem; line-height: 1.6; }
    .bad-t { color: var(--st-dead-fg); }
    .ok-t { color: var(--st-ok-fg); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
    }
  `,
})
export class ArcDetail {
  readonly kind = signal<Kind>('rc');
  readonly refs = signal<Ref[]>([{ id: 1, owner: 0 }]);
  readonly freed = signal(false);
  readonly compileError = signal(false);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);
  /** la carrera sobre el contador; el texto de cada paso sale de t().raceSteps */
  readonly race = signal<{ steps: { th: number; bad?: boolean }[]; final: number } | null>(null);

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : t.idle;
  });

  private seq = 1;

  readonly count = computed(() => this.refs().length);
  readonly spawned = computed(() => this.refs().some((r) => r.owner === 1));
  displayCount(): number {
    return this.freed() ? 0 : this.count();
  }

  refsOf(owner: 0 | 1): Ref[] {
    return this.refs().filter((r) => r.owner === owner);
  }

  setKind(k: Kind): void {
    if (this.kind() === k) return;
    this.kind.set(k);
    this.reset();
    this.msg.set((t) => (k === 'arc' ? t.pickArc : t.pickRc));
  }

  clone(owner: 0 | 1): void {
    if (this.freed()) return;
    this.seq++;
    this.refs.update((rs) => [...rs, { id: this.seq, owner }]);
    const kind = this.kind() === 'rc' ? 'Rc' : 'Arc';
    const n = this.count();
    this.msg.set((t) => t.cloned(kind, n));
  }

  drop(owner: 0 | 1): void {
    const mine = this.refsOf(owner);
    if (mine.length === 0) return;
    const victim = mine[mine.length - 1];
    this.refs.update((rs) => rs.filter((r) => r.id !== victim.id));
    if (this.count() === 0) {
      this.freed.set(true);
      this.msg.set((t) => t.freedMsg);
    } else {
      const n = this.count();
      this.msg.set((t) => t.dropped(n));
    }
  }

  sendToThread(): void {
    if (this.kind() === 'rc') {
      this.compileError.set(true);
      this.msg.set((t) => t.noCompile);
      return;
    }
    this.seq++;
    this.refs.update((rs) => [...rs, { id: this.seq, owner: 1 }]);
    const n = this.count();
    this.msg.set((t) => t.moved(n));
  }

  /** el lost update sobre el contador no atómico: la razón real de que Rc no sea Send */
  raceDemo(): void {
    this.race.set({
      steps: [{ th: 1 }, { th: 2, bad: true }, { th: 1 }, { th: 2 }, { th: 1 }, { th: 2, bad: true }],
      final: 2,
    });
    this.msg.set((t) => t.raceMsg);
  }

  reset(): void {
    this.refs.set([{ id: 1, owner: 0 }]);
    this.freed.set(false);
    this.compileError.set(false);
    this.race.set(null);
    this.msg.set(null);
    this.seq = 1;
  }
}
