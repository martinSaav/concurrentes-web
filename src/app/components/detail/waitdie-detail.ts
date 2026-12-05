import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';

type Algo = 'wait-die' | 'wound-wait';
type Who = 'old' | 'young'; // quién pide el recurso que tiene el otro

const TS = { old: 5, young: 10 };

interface Phase {
  /** estado de cada transacción en esta fase */
  old: 'tiene' | 'pide' | 'espera' | 'muere' | 'herida' | 'obtiene' | 'idle';
  young: 'tiene' | 'pide' | 'espera' | 'muere' | 'herida' | 'obtiene' | 'idle';
  holder: Who | null; // quién tiene el recurso
  arrow: boolean; // flecha "pide" del solicitante al recurso
  msg: string;
}

/** el desenlace de cada una de las 4 combinaciones */
function outcome(algo: Algo, who: Who): 'wait' | 'die' | 'wound' {
  if (algo === 'wait-die') return who === 'old' ? 'wait' : 'die';
  return who === 'old' ? 'wound' : 'wait';
}

function phases(algo: Algo, who: Who): Phase[] {
  const other: Who = who === 'old' ? 'young' : 'old';
  const name = (w: Who) => (w === 'old' ? `T<sub>vieja</sub> (ts ${TS.old})` : `T<sub>joven</sub> (ts ${TS.young})`);
  const base = (o: Phase['old'], y: Phase['young'], holder: Who | null, arrow: boolean, msg: string): Phase => ({
    old: o,
    young: y,
    holder,
    arrow,
    msg,
  });
  const st = (w: Who, mine: Phase['old'], theirs: Phase['old']) =>
    who === w ? mine : theirs;

  const p0 = base(st('old', 'idle', 'tiene'), st('young', 'idle', 'tiene'), other, false,
    `${name(other)} tiene tomado el recurso <strong>R</strong>. Cada transacción recibió un timestamp único y global al iniciar (Lamport): <strong>menor timestamp = más vieja</strong>.`);
  const p1 = base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, true,
    `${name(who)} quiere R y está por bloquearse esperándolo. Antes de esperar, se <strong>comparan los timestamps</strong>: ${TS[who]} contra ${TS[other]}.`);

  const res = outcome(algo, who);
  let p2: Phase;
  let p3: Phase | null = null;
  if (res === 'wait') {
    p2 = base(st('old', 'espera', 'tiene'), st('young', 'espera', 'tiene'), other, true,
      algo === 'wait-die'
        ? `<strong>Wait-die</strong>: el que pide es <strong>más viejo</strong> (${TS[who]} &lt; ${TS[other]}) → <strong>WAIT</strong>, espera a que el joven libere R.`
        : `<strong>Wound-wait</strong>: el que pide es <strong>más joven</strong> (${TS[who]} &gt; ${TS[other]}) → <strong>WAIT</strong>, espera a que el viejo libere R.`);
    p3 = base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false,
      `${name(other)} termina y libera R → ${name(who)} lo obtiene. Nadie abortó.`);
  } else if (res === 'die') {
    p2 = base(st('old', 'muere', 'tiene'), st('young', 'muere', 'tiene'), other, false,
      `<strong>Wait-die</strong>: el que pide es <strong>más joven</strong> (${TS[who]} &gt; ${TS[other]}) → <strong>DIE</strong>: la joven <strong>aborta</strong>. El nuevo no espera al viejo.`);
    p3 = base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, false,
      `La joven se <strong>reinicia más tarde con su MISMO timestamp</strong> (${TS[who]}). Con el tiempo pasa a ser la más vieja del sistema y deja de morir: no hay starvation.`);
  } else {
    p2 = base(st('old', 'pide', 'herida'), st('young', 'pide', 'herida'), other, true,
      `<strong>Wound-wait</strong>: el que pide es <strong>más viejo</strong> (${TS[who]} &lt; ${TS[other]}) → <strong>WOUND</strong>: "hiere" a la joven, que <strong>aborta</strong> y suelta R.`);
    p3 = base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false,
      `${name(who)} se queda con R y sigue. La joven se reinicia después, conservando su timestamp.`);
  }
  return p3 ? [p0, p1, p2, p3] : [p0, p1, p2];
}

/**
 * Prevención de deadlock con timestamps: wait-die vs wound-wait.
 * Elegís algoritmo y quién pide; se ve la comparación y el desenlace,
 * con la tabla 2×2 resaltando el caso actual.
 */
@Component({
  selector: 'app-waitdie-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Wait-die vs wound-wait: ¿quién espera y quién aborta?</div>
          <div class="caption">Dos transacciones, un recurso. El timestamp decide; la que aborta es siempre la más joven.</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
        </div>
      </div>

      <div class="pickers">
        <div class="pick">
          <span class="pk">algoritmo</span>
          <div class="seg" role="group" aria-label="Algoritmo">
            <button type="button" [class.on]="algo() === 'wait-die'" (click)="set('wait-die', who())">wait-die</button>
            <button type="button" [class.on]="algo() === 'wound-wait'" (click)="set('wound-wait', who())">wound-wait</button>
          </div>
        </div>
        <div class="pick">
          <span class="pk">quién pide</span>
          <div class="seg" role="group" aria-label="Quién pide el recurso">
            <button type="button" [class.on]="who() === 'old'" (click)="set(algo(), 'old')">la vieja pide</button>
            <button type="button" [class.on]="who() === 'young'" (click)="set(algo(), 'young')">la joven pide</button>
          </div>
        </div>
      </div>

      <div class="board">
        <div class="stage">
          <div class="tx old" [class]="'tx old s-' + cur().old">
            <div class="tx-name">T vieja</div>
            <div class="tx-ts">ts = {{ ts.old }}</div>
            <span [class]="'chip ' + chip(cur().old)">{{ label(cur().old) }}</span>
          </div>

          <div class="res" [class.held]="cur().holder !== null">
            <div class="res-name">R</div>
            <div class="res-by">
              @if (cur().holder === 'old') { ← de la vieja }
              @else if (cur().holder === 'young') { de la joven → }
              @else { libre }
            </div>
            @if (cur().arrow) {
              <div class="req" [class.from-old]="who() === 'old'" [class.from-young]="who() === 'young'">pide</div>
            }
          </div>

          <div class="tx young" [class]="'tx young s-' + cur().young">
            <div class="tx-name">T joven</div>
            <div class="tx-ts">ts = {{ ts.young }}</div>
            <span [class]="'chip ' + chip(cur().young)">{{ label(cur().young) }}</span>
          </div>
        </div>

        <div class="side">
          <div class="p-title">las 4 combinaciones</div>
          <table class="mx">
            <tr><th></th><th>la vieja pide</th><th>la joven pide</th></tr>
            <tr [class.row-on]="algo() === 'wait-die'">
              <td>wait-die</td>
              <td [class.on]="isCell('wait-die', 'old')"><span class="w">espera</span></td>
              <td [class.on]="isCell('wait-die', 'young')"><span class="d">la joven muere</span></td>
            </tr>
            <tr [class.row-on]="algo() === 'wound-wait'">
              <td>wound-wait</td>
              <td [class.on]="isCell('wound-wait', 'old')"><span class="d">hiere a la joven</span></td>
              <td [class.on]="isCell('wound-wait', 'young')"><span class="w">espera</span></td>
            </tr>
          </table>
          <div class="p-note">
            En los dos, las esperas van <strong>en un solo sentido</strong> (wait-die: solo viejo espera a joven;
            wound-wait: solo joven espera a viejo) → <strong>no puede cerrarse un ciclo</strong>.
          </div>
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps().length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .pickers { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
    .pick { display: flex; align-items: center; gap: 8px; }
    .pk { font-size: 0.66rem; color: var(--st-idle); text-transform: uppercase; letter-spacing: 1px; }

    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; display: grid; grid-template-columns: 1fr 0.9fr 1fr; gap: 12px; align-items: center; padding: 22px 14px; }
    .tx { background: var(--w-card); border: 1.5px solid var(--st-idle-line); border-radius: 10px; padding: 12px; text-align: center; transition: border-color 0.3s, background 0.3s; display: flex; flex-direction: column; align-items: center; }
    .tx-name { font-weight: 800; color: #fff; font-size: 0.95rem; }
    .tx-ts { font-family: Consolas, monospace; color: var(--text-dim); font-size: 0.85rem; margin: 2px 0 8px; }
    .tx.s-tiene { border-color: var(--st-act); background: var(--st-act-bg); }
    .tx.s-pide, .tx.s-espera { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .tx.s-muere, .tx.s-herida { border-color: var(--st-dead); background: var(--st-dead-bg); }
    .tx.s-obtiene { border-color: var(--st-ok); background: var(--st-ok-bg); }

    .res { position: relative; background: var(--w-card); border: 1.5px solid var(--st-idle-line); border-radius: 10px; padding: 14px 8px; text-align: center; transition: border-color 0.3s; }
    .res.held { border-color: var(--st-act); }
    .res-name { font-family: Consolas, monospace; font-size: 1.6rem; font-weight: 800; color: #fff; }
    .res-by { font-size: 0.72rem; color: var(--text-dim); }
    .req { position: absolute; top: -12px; font-size: 0.68rem; font-weight: 800; color: #0b1220; background: var(--st-wait); border-radius: 6px; padding: 1px 8px; }
    .req.from-old { left: -10px; }
    .req.from-young { right: -10px; }

    .side { width: 290px; flex-shrink: 0; display: block; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; }
    .mx { width: 100%; border-collapse: collapse; font-size: 0.74rem; }
    .mx th { color: var(--st-idle); font-weight: 700; text-align: left; padding: 4px; font-size: 0.66rem; }
    .mx td { padding: 6px 4px; border-top: 1px solid var(--border); color: var(--text-dim); }
    .mx td:first-child { font-family: Consolas, monospace; color: var(--text); }
    .mx td.on { background: var(--st-act-bg); outline: 1.5px solid var(--st-act); border-radius: 4px; }
    .w { color: var(--st-wait-fg); font-weight: 700; }
    .d { color: var(--st-dead-fg); font-weight: 700; }
    .p-note { margin-top: 9px; }

    @media (max-width: 720px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
      .stage { grid-template-columns: 1fr; }
    }
  `,
})
export class WaitdieDetail extends SteppedAnim implements OnDestroy {
  readonly ts = TS;
  readonly algo = signal<Algo>('wait-die');
  readonly who = signal<Who>('young');

  readonly steps = computed(() => phases(this.algo(), this.who()));

  protected stepCount(): number {
    return this.steps().length;
  }
  protected override stepTravel(_i: number): number {
    return 450;
  }
  protected override stepDwell(_i: number): number {
    return 3800;
  }

  readonly cur = computed<Phase>(() => {
    const s = this.steps();
    if (this.finished()) return s[s.length - 1];
    return s[Math.max(this.index(), 0)];
  });

  set(a: Algo, w: Who): void {
    this.algo.set(a);
    this.who.set(w);
    this.reset();
  }

  isCell(a: Algo, w: Who): boolean {
    return this.algo() === a && this.who() === w;
  }

  /** clase de chip del kit para cada estado de la transacción */
  chip(s: Phase['old']): string {
    switch (s) {
      case 'tiene': return 'act';
      case 'pide':
      case 'espera': return 'want';
      case 'muere':
      case 'herida': return 'dead';
      case 'obtiene': return 'ok';
      default: return '';
    }
  }

  label(s: Phase['old']): string {
    switch (s) {
      case 'tiene': return 'TIENE R';
      case 'pide': return 'PIDE R';
      case 'espera': return 'WAIT · ESPERA';
      case 'muere': return 'DIE · ABORTA';
      case 'herida': return 'WOUNDED · ABORTA';
      case 'obtiene': return 'OBTIENE R';
      default: return 'SIN R';
    }
  }

  readonly statusMsg = computed(() => {
    const s = this.steps();
    if (this.finished()) {
      return 'En los dos algoritmos <strong>la que aborta es siempre la más joven</strong>: la vieja estadísticamente lleva más trabajo hecho, y abortarla saldría más caro. La diferencia es <strong>quién toma la iniciativa</strong>: en wait-die la joven "se muere sola" al pedir; en wound-wait la vieja "la hiere" para quitarle el recurso.';
    }
    const i = this.index();
    if (i < 0) return 'Elegí el algoritmo y quién pide el recurso, y tocá Reproducir. Probá las 4 combinaciones.';
    return s[i].msg;
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
