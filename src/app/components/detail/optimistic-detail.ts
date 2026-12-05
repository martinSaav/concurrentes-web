import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

interface Step {
  aState?: 'work' | 'ok' | 'fail' | 'wait';
  bState?: 'work' | 'ok' | 'fail' | 'wait';
  version: number; // versión commiteada del dato
  aRead?: number; // versión que leyó A
  bRead?: number;
  lock?: 'A' | 'B' | null;
  conflict?: boolean;
}

const OPTIMISTIC: Step[] = [
  { version: 1 },
  { aState: 'work', version: 1, aRead: 1 },
  { aState: 'work', bState: 'work', version: 1, aRead: 1, bRead: 1 },
  { aState: 'work', bState: 'work', version: 1, aRead: 1, bRead: 1 },
  { aState: 'ok', bState: 'work', version: 2, aRead: 1, bRead: 1 },
  { aState: 'ok', bState: 'fail', version: 2, aRead: 1, bRead: 1, conflict: true },
  { aState: 'ok', bState: 'work', version: 2, bRead: 2 },
  { aState: 'ok', bState: 'ok', version: 3, bRead: 2 },
];

const PESSIMISTIC: Step[] = [
  { version: 1, lock: null },
  { aState: 'work', version: 1, lock: 'A' },
  { aState: 'work', bState: 'wait', version: 1, aRead: 1, lock: 'A' },
  { aState: 'work', bState: 'wait', version: 1, aRead: 1, lock: 'A' },
  { aState: 'ok', bState: 'wait', version: 2, aRead: 1, lock: 'A' },
  { aState: 'ok', bState: 'work', version: 2, lock: 'B' },
  { aState: 'ok', bState: 'work', version: 2, bRead: 2, lock: 'B' },
  { aState: 'ok', bState: 'ok', version: 3, bRead: 2, lock: null },
];

/** lo que hace cada cliente y la explicación, paso a paso */
interface Line {
  a: string;
  b: string;
  msg: string;
}

const ES = {
  title: 'Optimista vs pesimista: dos clientes, un dato',
  caption: 'Los dos leen lo mismo y los dos quieren escribir. ¿Qué pasa?',
  control: 'Control de concurrencia',
  optimistic: 'Optimista',
  withLocks: 'Con locks',
  client: 'Cliente',
  read: 'leyó',
  shared: 'dato compartido',
  lockOf: (who: string) => `lock de ${who}`,
  lockFree: 'lock libre',
  noLocks: 'sin locks',
  mismatch: 'versión leída ≠ versión actual',
  cmpOpt:
    '<strong>Optimista</strong> · sin bloqueos, máximo paralelismo · detecta el conflicto <em>al commitear</em> · el perdedor <strong>rehace todo</strong>',
  cmpPess:
    '<strong>Pesimista (2PL)</strong> · bloquea desde el principio · sin trabajo desperdiciado · puede haber <strong>deadlocks</strong> y menos concurrencia',
  working: 'TRABAJANDO',
  committed: 'COMMITEÓ',
  aborted: 'ABORTADA',
  blocked: 'BLOQUEADO',
  idle: 'INACTIVO',
  intro: 'Tocá Reproducir. Escenario clásico: dos clientes leen el mismo dato y los dos quieren modificarlo.',
  outroPess:
    '<strong>Cuándo conviene cada uno</strong>: el pesimista, cuando hay <strong>muchas escrituras sobre los mismos datos</strong> — abortar y rehacer sería carísimo.',
  outroOpt:
    '<strong>Cuándo conviene cada uno</strong>: el optimista, cuando hay <strong>muchas más consultas que modificaciones</strong> — los conflictos son raros, así que casi nunca se paga el costo de rehacer. Es el modelo de Git/GitHub.',
  opt: [
    { a: '—', b: '—', msg: 'El dato está en <strong>v1</strong>. Nadie lo tocó todavía. En el modelo <strong>optimista</strong> se asume que los conflictos son raros: <strong>nadie toma locks</strong>.' },
    { a: 'lee v1', b: '—', msg: '<strong>Cliente A lee</strong> el dato y se guarda que leyó la <strong>versión 1</strong>. No bloquea nada: otros pueden leer y escribir mientras tanto.' },
    { a: 'trabaja', b: 'lee v1', msg: '<strong>Cliente B lee el mismo dato</strong>, también en v1. Los dos tienen su copia local. Acá ya está el conflicto latente… y nadie se enteró.' },
    { a: 'modifica local', b: 'modifica local', msg: 'Ambos modifican <strong>su copia local</strong>, sin ningún control. En esta fase el modelo optimista es <strong>totalmente paralelo</strong>: cero bloqueos.' },
    { a: 'commit', b: 'modifica local', msg: '<strong>A commitea</strong>: el sistema verifica si la versión sigue siendo la que A leyó (v1). <strong>Sí lo es</strong> → se aplican los cambios y el dato pasa a <strong>v2</strong>.' },
    { a: 'listo', b: 'conflicto: aborta', msg: '<strong>B intenta commitear</strong>: leyó v1, pero el dato ya está en <strong>v2</strong>. Alguien lo modificó en el medio → <strong>se detecta el conflicto y la transacción de B se ABORTA</strong>. Todo su trabajo se descarta.' },
    { a: 'listo', b: 'reintenta: lee v2', msg: 'B <strong>reintenta desde cero</strong>: vuelve a leer, ahora en v2, y rehace su trabajo sobre el valor actualizado.' },
    { a: 'listo', b: 'commit', msg: 'Ahora sí: la versión que leyó B coincide con la actual → commitea y el dato pasa a <strong>v3</strong>. <strong>Ventaja</strong>: libre de deadlocks, muy paralelo. <strong>Desventaja</strong>: rehacer todo es caro en alta carga.' },
  ] as Line[],
  pess: [
    { a: '—', b: '—', msg: 'Mismo escenario, pero con <strong>bloqueo (2PL)</strong>: antes de tocar el dato hay que tomar el lock.' },
    { a: 'toma el lock', b: '—', msg: '<strong>A toma el lock</strong> del dato. Ahora es el único que puede tocarlo.' },
    { a: 'lee v1', b: 'bloqueado', msg: '<strong>B quiere el lock y se BLOQUEA</strong>: queda esperando, sin hacer nada útil. Acá está el costo del modelo pesimista — pero también su garantía.' },
    { a: 'modifica', b: 'bloqueado', msg: 'A trabaja tranquilo: nadie puede leer un estado intermedio.' },
    { a: 'commit', b: 'bloqueado', msg: 'A commitea → el dato pasa a <strong>v2</strong>. Sigue reteniendo el lock (en <em>strict</em> 2PL se libera recién ahora).' },
    { a: 'libera el lock', b: 'toma el lock', msg: 'A libera y <strong>B despierta</strong> con el lock. No hubo conflicto ni trabajo desperdiciado: B simplemente esperó su turno.' },
    { a: 'listo', b: 'lee v2 y modifica', msg: 'B lee el valor <strong>ya actualizado</strong> (v2) y trabaja sobre él. Nunca leyó un dato viejo.' },
    { a: 'listo', b: 'commit', msg: 'B commitea → <strong>v3</strong>. <strong>Ventaja</strong>: cero trabajo desperdiciado. <strong>Desventaja</strong>: B estuvo bloqueado sin hacer nada, y si dos transacciones se piden locks cruzados → <strong>deadlock</strong>.' },
  ] as Line[],
};

const EN: typeof ES = {
  title: 'Optimistic vs pessimistic: two clients, one piece of data',
  caption: 'Both read the same thing and both want to write. What happens?',
  control: 'Concurrency control',
  optimistic: 'Optimistic',
  withLocks: 'With locks',
  client: 'Client',
  read: 'read',
  shared: 'shared data',
  lockOf: (who) => `${who}'s lock`,
  lockFree: 'lock free',
  noLocks: 'no locks',
  mismatch: 'version read ≠ current version',
  cmpOpt:
    '<strong>Optimistic</strong> · no locking, maximum parallelism · detects the conflict <em>on commit</em> · the loser <strong>redoes everything</strong>',
  cmpPess:
    '<strong>Pessimistic (2PL)</strong> · locks from the start · no wasted work · there can be <strong>deadlocks</strong> and less concurrency',
  working: 'WORKING',
  committed: 'COMMITTED',
  aborted: 'ABORTED',
  blocked: 'BLOCKED',
  idle: 'IDLE',
  intro: 'Press Play. Classic scenario: two clients read the same data and both want to modify it.',
  outroPess:
    '<strong>When each one fits</strong>: pessimistic, when there are <strong>many writes to the same data</strong> — aborting and redoing would be very expensive.',
  outroOpt:
    "<strong>When each one fits</strong>: optimistic, when there are <strong>far more queries than modifications</strong> — conflicts are rare, so the cost of redoing is almost never paid. It's the Git/GitHub model.",
  opt: [
    { a: '—', b: '—', msg: "The data is at <strong>v1</strong>. Nobody has touched it yet. The <strong>optimistic</strong> model assumes conflicts are rare: <strong>nobody takes locks</strong>." },
    { a: 'reads v1', b: '—', msg: "<strong>Client A reads</strong> the data and remembers it read <strong>version 1</strong>. It locks nothing: others can read and write in the meantime." },
    { a: 'works', b: 'reads v1', msg: "<strong>Client B reads the same data</strong>, also at v1. Both have their local copy. The conflict is already latent here… and nobody noticed." },
    { a: 'modifies locally', b: 'modifies locally', msg: 'Both modify <strong>their local copy</strong>, without any control. In this phase the optimistic model is <strong>fully parallel</strong>: zero blocking.' },
    { a: 'commit', b: 'modifies locally', msg: "<strong>A commits</strong>: the system checks whether the version is still the one A read (v1). <strong>It is</strong> → the changes are applied and the data moves to <strong>v2</strong>." },
    { a: 'done', b: 'conflict: aborts', msg: "<strong>B tries to commit</strong>: it read v1, but the data is already at <strong>v2</strong>. Someone modified it in between → <strong>the conflict is detected and B's transaction is ABORTED</strong>. All its work is thrown away." },
    { a: 'done', b: 'retries: reads v2', msg: 'B <strong>retries from scratch</strong>: it reads again, now at v2, and redoes its work on the updated value.' },
    { a: 'done', b: 'commit', msg: 'Now it works: the version B read matches the current one → it commits and the data moves to <strong>v3</strong>. <strong>Advantage</strong>: deadlock-free, very parallel. <strong>Disadvantage</strong>: redoing everything is expensive under high load.' },
  ],
  pess: [
    { a: '—', b: '—', msg: 'Same scenario, but with <strong>locking (2PL)</strong>: before touching the data you have to take the lock.' },
    { a: 'takes the lock', b: '—', msg: "<strong>A takes the data's lock</strong>. It's now the only one that can touch it." },
    { a: 'reads v1', b: 'blocked', msg: "<strong>B wants the lock and BLOCKS</strong>: it's left waiting, doing nothing useful. This is the cost of the pessimistic model — but also its guarantee." },
    { a: 'modifies', b: 'blocked', msg: 'A works undisturbed: nobody can read an intermediate state.' },
    { a: 'commit', b: 'blocked', msg: 'A commits → the data moves to <strong>v2</strong>. It still holds the lock (in <em>strict</em> 2PL it is released only now).' },
    { a: 'releases the lock', b: 'takes the lock', msg: 'A releases and <strong>B wakes up</strong> with the lock. There was no conflict and no wasted work: B simply waited its turn.' },
    { a: 'done', b: 'reads v2 and modifies', msg: 'B reads the <strong>already updated</strong> value (v2) and works on it. It never read stale data.' },
    { a: 'done', b: 'commit', msg: 'B commits → <strong>v3</strong>. <strong>Advantage</strong>: zero wasted work. <strong>Disadvantage</strong>: B was blocked doing nothing, and if two transactions request crossed locks → <strong>deadlock</strong>.' },
  ],
};

/**
 * Control de concurrencia: optimista (sin locks, verifica al commitear
 * y aborta si hubo conflicto) vs pesimista (2PL, bloquea y espera).
 */
@Component({
  selector: 'app-optimistic-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
          <div class="seg" role="group" [attr.aria-label]="t().control">
            <button type="button" [class.on]="!pess()" [attr.aria-pressed]="!pess()" (click)="setPess(false)">{{ t().optimistic }}</button>
            <button type="button" [class.on]="pess()" [attr.aria-pressed]="pess()" (click)="setPess(true)">{{ t().withLocks }}</button>
          </div>
        </div>
      </div>

      <div class="board">
        <!-- cliente A -->
        <div class="client" [attr.data-st]="cur()?.aState">
          <div class="c-head">{{ t().client }} A <span [class]="'chip ' + chip(cur()?.aState)[0]">{{ chip(cur()?.aState)[1] }}</span></div>
          <div class="c-act">{{ line().a }}</div>
          @if (cur()?.aRead) {
            <div class="c-read">{{ t().read }} <strong>v{{ cur()!.aRead }}</strong></div>
          }
        </div>

        <!-- el dato -->
        <div class="data" [class.conflict]="cur()?.conflict">
          <div class="d-label">{{ t().shared }}</div>
          <div class="d-ver">v{{ cur()?.version ?? 1 }}</div>
          @if (pess()) {
            <div class="d-lock" [class.taken]="!!cur()?.lock">
              @if (cur()?.lock; as l) { {{ t().lockOf(l) }} } @else { {{ t().lockFree }} }
            </div>
          } @else {
            <div class="d-lock free">{{ t().noLocks }}</div>
          }
          @if (cur()?.conflict) {
            <div class="d-conf">{{ t().mismatch }}</div>
          }
        </div>

        <!-- cliente B -->
        <div class="client" [attr.data-st]="cur()?.bState">
          <div class="c-head">{{ t().client }} B <span [class]="'chip ' + chip(cur()?.bState)[0]">{{ chip(cur()?.bState)[1] }}</span></div>
          <div class="c-act">{{ line().b }}</div>
          @if (cur()?.bRead) {
            <div class="c-read">{{ t().read }} <strong>v{{ cur()!.bRead }}</strong></div>
          }
        </div>
      </div>

      <div class="cmp">
        <div class="cmp-col" [class.on]="!pess()" [innerHTML]="t().cmpOpt"></div>
        <div class="cmp-col" [class.on]="pess()" [innerHTML]="t().cmpPess"></div>
      </div>

      <app-step-footer [anim]="this" [total]="steps().length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: 1fr 0.85fr 1fr; gap: 12px; align-items: stretch; }
    .client { background: var(--w-card); border: 1.5px solid var(--st-idle-line); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 6px; transition: border-color 0.25s, background 0.25s; }
    .client[data-st='work'] { border-color: var(--st-act); }
    .client[data-st='ok'] { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .client[data-st='fail'] { border-color: var(--st-dead); background: var(--st-dead-bg); }
    .client[data-st='wait'] { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .c-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; font-weight: 700; font-size: 0.86rem; color: #fff; }
    .c-act { font-size: 0.9rem; color: var(--text); min-height: 22px; }
    .c-read { font-size: 0.7rem; color: var(--text-dim); font-family: Consolas, monospace; }
    .c-read strong { color: var(--text); }

    .data { background: var(--w-stage); border: 2px solid var(--st-idle-line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; transition: border-color 0.25s; }
    .data.conflict { border-color: var(--st-dead); }
    .d-label { font-size: 0.6rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--st-idle); font-weight: 700; }
    .d-ver { font-family: Consolas, monospace; font-size: 2rem; font-weight: 800; color: var(--text); line-height: 1.1; }
    .d-lock { font-size: 0.7rem; color: var(--st-idle); font-family: Consolas, monospace; }
    .d-lock.taken { color: var(--st-act-fg); }
    .d-lock.free { font-style: italic; }
    .d-conf { font-size: 0.66rem; color: var(--st-dead-fg); text-align: center; font-weight: 700; }

    .cmp { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
    .cmp-col { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 9px; padding: 8px 12px; font-size: 0.74rem; color: var(--st-idle); line-height: 1.5; transition: border-color 0.2s, color 0.2s; }
    .cmp-col.on { border-color: #e6edf3; color: var(--text-dim); }
    .cmp-col.on strong { color: var(--text); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .cmp { grid-template-columns: 1fr; }
    }
  `,
})
export class OptimisticDetail extends SteppedAnim implements OnDestroy {
  readonly pess = signal(false);
  readonly t = injectText(ES, EN);

  readonly steps = computed<Step[]>(() => (this.pess() ? PESSIMISTIC : OPTIMISTIC));

  protected stepCount(): number {
    return this.steps().length;
  }
  protected override stepTravel(_i: number): number {
    return 450;
  }
  protected override stepDwell(_i: number): number {
    return 3400;
  }

  readonly cur = computed<Step | null>(() => {
    const i = this.index();
    if (i < 0) return this.steps()[0];
    return this.finished() ? this.steps()[this.steps().length - 1] : this.steps()[i];
  });

  /** qué hace cada cliente y la explicación del paso mostrado */
  readonly line = computed<Line>(() => {
    const t = this.t();
    const lines = this.pess() ? t.pess : t.opt;
    const i = this.index();
    if (i < 0) return lines[0];
    return this.finished() ? lines[lines.length - 1] : lines[i];
  });

  /** estado del cliente → [clase del chip, texto] */
  chip(s: Step['aState']): [string, string] {
    const t = this.t();
    switch (s) {
      case 'work':
        return ['act', t.working];
      case 'ok':
        return ['ok', t.committed];
      case 'fail':
        return ['dead', t.aborted];
      case 'wait':
        return ['want', t.blocked];
      default:
        return ['', t.idle];
    }
  }

  setPess(v: boolean): void {
    if (this.pess() === v) return;
    this.pess.set(v);
    this.reset();
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return this.pess() ? t.outroPess : t.outroOpt;
    return this.index() < 0 ? t.intro : this.line().msg;
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
