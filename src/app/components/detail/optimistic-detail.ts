import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';

interface Step {
  a: string; // qué hace/tiene el cliente A
  b: string;
  aState?: 'work' | 'ok' | 'fail' | 'wait';
  bState?: 'work' | 'ok' | 'fail' | 'wait';
  version: number; // versión commiteada del dato
  aRead?: number; // versión que leyó A
  bRead?: number;
  lock?: 'A' | 'B' | null;
  conflict?: boolean;
  msg: string;
}

const OPTIMISTIC: Step[] = [
  { a: '—', b: '—', version: 1, msg: 'El dato está en <strong>v1</strong>. Nadie lo tocó todavía. En el modelo <strong>optimista</strong> se asume que los conflictos son raros: <strong>nadie toma locks</strong>.' },
  { a: 'lee v1', b: '—', aState: 'work', version: 1, aRead: 1, msg: '<strong>Cliente A lee</strong> el dato y se guarda que leyó la <strong>versión 1</strong>. No bloquea nada: otros pueden leer y escribir mientras tanto.' },
  { a: 'trabaja', b: 'lee v1', aState: 'work', bState: 'work', version: 1, aRead: 1, bRead: 1, msg: '<strong>Cliente B lee el mismo dato</strong>, también en v1. Los dos tienen su copia local. Acá ya está el conflicto latente… y nadie se enteró.' },
  { a: 'modifica local', b: 'modifica local', aState: 'work', bState: 'work', version: 1, aRead: 1, bRead: 1, msg: 'Ambos modifican <strong>su copia local</strong>, sin ningún control. En esta fase el modelo optimista es <strong>totalmente paralelo</strong>: cero bloqueos.' },
  { a: 'commit', b: 'modifica local', aState: 'ok', bState: 'work', version: 2, aRead: 1, bRead: 1, msg: '<strong>A commitea</strong>: el sistema verifica si la versión sigue siendo la que A leyó (v1). <strong>Sí lo es</strong> → se aplican los cambios y el dato pasa a <strong>v2</strong>.' },
  { a: 'listo', b: 'conflicto: aborta', aState: 'ok', bState: 'fail', version: 2, aRead: 1, bRead: 1, conflict: true, msg: '<strong>B intenta commitear</strong>: leyó v1, pero el dato ya está en <strong>v2</strong>. Alguien lo modificó en el medio → <strong>se detecta el conflicto y la transacción de B se ABORTA</strong>. Todo su trabajo se descarta.' },
  { a: 'listo', b: 'reintenta: lee v2', aState: 'ok', bState: 'work', version: 2, bRead: 2, msg: 'B <strong>reintenta desde cero</strong>: vuelve a leer, ahora en v2, y rehace su trabajo sobre el valor actualizado.' },
  { a: 'listo', b: 'commit', aState: 'ok', bState: 'ok', version: 3, bRead: 2, msg: 'Ahora sí: la versión que leyó B coincide con la actual → commitea y el dato pasa a <strong>v3</strong>. <strong>Ventaja</strong>: libre de deadlocks, muy paralelo. <strong>Desventaja</strong>: rehacer todo es caro en alta carga.' },
];

const PESSIMISTIC: Step[] = [
  { a: '—', b: '—', version: 1, lock: null, msg: 'Mismo escenario, pero con <strong>bloqueo (2PL)</strong>: antes de tocar el dato hay que tomar el lock.' },
  { a: 'toma el lock', b: '—', aState: 'work', version: 1, lock: 'A', msg: '<strong>A toma el lock</strong> del dato. Ahora es el único que puede tocarlo.' },
  { a: 'lee v1', b: 'bloqueado', aState: 'work', bState: 'wait', version: 1, aRead: 1, lock: 'A', msg: '<strong>B quiere el lock y se BLOQUEA</strong>: queda esperando, sin hacer nada útil. Acá está el costo del modelo pesimista — pero también su garantía.' },
  { a: 'modifica', b: 'bloqueado', aState: 'work', bState: 'wait', version: 1, aRead: 1, lock: 'A', msg: 'A trabaja tranquilo: nadie puede leer un estado intermedio.' },
  { a: 'commit', b: 'bloqueado', aState: 'ok', bState: 'wait', version: 2, aRead: 1, lock: 'A', msg: 'A commitea → el dato pasa a <strong>v2</strong>. Sigue reteniendo el lock (en <em>strict</em> 2PL se libera recién ahora).' },
  { a: 'libera el lock', b: 'toma el lock', aState: 'ok', bState: 'work', version: 2, lock: 'B', msg: 'A libera y <strong>B despierta</strong> con el lock. No hubo conflicto ni trabajo desperdiciado: B simplemente esperó su turno.' },
  { a: 'listo', b: 'lee v2 y modifica', aState: 'ok', bState: 'work', version: 2, bRead: 2, lock: 'B', msg: 'B lee el valor <strong>ya actualizado</strong> (v2) y trabaja sobre él. Nunca leyó un dato viejo.' },
  { a: 'listo', b: 'commit', aState: 'ok', bState: 'ok', version: 3, bRead: 2, lock: null, msg: 'B commitea → <strong>v3</strong>. <strong>Ventaja</strong>: cero trabajo desperdiciado. <strong>Desventaja</strong>: B estuvo bloqueado sin hacer nada, y si dos transacciones se piden locks cruzados → <strong>deadlock</strong>.' },
];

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
          <div class="title">Optimista vs pesimista: dos clientes, un dato</div>
          <div class="caption">Los dos leen lo mismo y los dos quieren escribir. ¿Qué pasa?</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
          <div class="seg" role="group" aria-label="Control de concurrencia">
            <button type="button" [class.on]="!pess()" [attr.aria-pressed]="!pess()" (click)="setPess(false)">Optimista</button>
            <button type="button" [class.on]="pess()" [attr.aria-pressed]="pess()" (click)="setPess(true)">Con locks</button>
          </div>
        </div>
      </div>

      <div class="board">
        <!-- cliente A -->
        <div class="client" [attr.data-st]="cur()?.aState">
          <div class="c-head">Cliente A <span [class]="'chip ' + chip(cur()?.aState)[0]">{{ chip(cur()?.aState)[1] }}</span></div>
          <div class="c-act">{{ cur()?.a ?? '—' }}</div>
          @if (cur()?.aRead) {
            <div class="c-read">leyó <strong>v{{ cur()!.aRead }}</strong></div>
          }
        </div>

        <!-- el dato -->
        <div class="data" [class.conflict]="cur()?.conflict">
          <div class="d-label">dato compartido</div>
          <div class="d-ver">v{{ cur()?.version ?? 1 }}</div>
          @if (pess()) {
            <div class="d-lock" [class.taken]="!!cur()?.lock">
              @if (cur()?.lock; as l) { lock de {{ l }} } @else { lock libre }
            </div>
          } @else {
            <div class="d-lock free">sin locks</div>
          }
          @if (cur()?.conflict) {
            <div class="d-conf">versión leída ≠ versión actual</div>
          }
        </div>

        <!-- cliente B -->
        <div class="client" [attr.data-st]="cur()?.bState">
          <div class="c-head">Cliente B <span [class]="'chip ' + chip(cur()?.bState)[0]">{{ chip(cur()?.bState)[1] }}</span></div>
          <div class="c-act">{{ cur()?.b ?? '—' }}</div>
          @if (cur()?.bRead) {
            <div class="c-read">leyó <strong>v{{ cur()!.bRead }}</strong></div>
          }
        </div>
      </div>

      <div class="cmp">
        <div class="cmp-col" [class.on]="!pess()">
          <strong>Optimista</strong> · sin bloqueos, máximo paralelismo · detecta el conflicto
          <em>al commitear</em> · el perdedor <strong>rehace todo</strong>
        </div>
        <div class="cmp-col" [class.on]="pess()">
          <strong>Pesimista (2PL)</strong> · bloquea desde el principio · sin trabajo desperdiciado ·
          puede haber <strong>deadlocks</strong> y menos concurrencia
        </div>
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

  /** estado del cliente → [clase del chip, texto] */
  chip(s: Step['aState']): [string, string] {
    switch (s) {
      case 'work':
        return ['act', 'TRABAJANDO'];
      case 'ok':
        return ['ok', 'COMMITEÓ'];
      case 'fail':
        return ['dead', 'ABORTADA'];
      case 'wait':
        return ['want', 'BLOQUEADO'];
      default:
        return ['', 'INACTIVO'];
    }
  }

  setPess(v: boolean): void {
    if (this.pess() === v) return;
    this.pess.set(v);
    this.reset();
  }

  readonly statusMsg = computed(() => {
    if (this.finished()) {
      return this.pess()
        ? '<strong>Cuándo conviene cada uno</strong>: el pesimista, cuando hay <strong>muchas escrituras sobre los mismos datos</strong> — abortar y rehacer sería carísimo.'
        : '<strong>Cuándo conviene cada uno</strong>: el optimista, cuando hay <strong>muchas más consultas que modificaciones</strong> — los conflictos son raros, así que casi nunca se paga el costo de rehacer. Es el modelo de Git/GitHub.';
    }
    const i = this.index();
    if (i < 0) {
      return 'Tocá Reproducir. Escenario clásico: dos clientes leen el mismo dato y los dos quieren modificarlo.';
    }
    return this.steps()[i].msg;
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
