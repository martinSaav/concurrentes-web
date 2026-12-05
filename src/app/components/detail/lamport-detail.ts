import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';

interface Msg {
  id: string;
  from: number;
  sendRow: number;
  to: number;
  recvRow: number;
}

/** el ejemplo de Tanenbaum: tres procesos con relojes que avanzan a ritmos distintos */
const RATES = [6, 8, 10];
const ROWS = 11;
const MSGS: Msg[] = [
  { id: 'A', from: 0, sendRow: 1, to: 1, recvRow: 2 },
  { id: 'B', from: 1, sendRow: 3, to: 2, recvRow: 4 },
  { id: 'C', from: 2, sendRow: 6, to: 1, recvRow: 7 },
  { id: 'D', from: 1, sendRow: 8, to: 0, recvRow: 9 },
];
const NAMES = ['P1', 'P2', 'P3'];

/** valores de reloj de cada proceso en cada fila; con lamport=true aplica la regla de recepción */
function clocks(lamport: boolean): number[][] {
  const c = RATES.map(() => new Array<number>(ROWS).fill(0));
  for (let r = 1; r < ROWS; r++) {
    for (let p = 0; p < RATES.length; p++) {
      let v = c[p][r - 1] + RATES[p];
      if (lamport) {
        const m = MSGS.find((x) => x.to === p && x.recvRow === r);
        if (m) v = Math.max(v, c[m.from][m.sendRow] + 1);
      }
      c[p][r] = v;
    }
  }
  return c;
}

const PHYS = clocks(false);
const LAMP = clocks(true);

interface Step {
  upTo: number; // mensajes visibles: MSGS[0..upTo)
  msg: (lamport: boolean) => string;
}

const STEPS: Step[] = [
  {
    upTo: 0,
    msg: () =>
      'Tres procesos en máquinas distintas, <strong>sin reloj global</strong>. Cada reloj local avanza a su propio ritmo: P1 de a 6, P2 de a 8, P3 de a 10. Ninguno está "mal": simplemente no hay forma de que coincidan.',
  },
  {
    upTo: 1,
    msg: () =>
      '<strong>Mensaje A</strong>: P1 lo envía en su tiempo 6 y P2 lo recibe en su tiempo 16. Llega "después" de salir: todo bien.',
  },
  {
    upTo: 2,
    msg: () => '<strong>Mensaje B</strong>: sale de P2 en 24 y llega a P3 en 40. También consistente.',
  },
  {
    upTo: 3,
    msg: (l) =>
      l
        ? '<strong>Mensaje C</strong> con Lamport: viaja con el timestamp <strong>60</strong>. Al recibirlo, P2 adelanta su reloj a <span class="formula">max(56, 60) + 1 = 61</span>. Ahora la recepción queda <strong>después</strong> del envío.'
        : '<strong>Mensaje C</strong>: sale de P3 en <strong>60</strong> y llega a P2 en <strong>56</strong>. ¡Según los relojes, <strong>llegó antes de salir</strong>! Imposible: el orden causal quedó roto.',
  },
  {
    upTo: 4,
    msg: (l) =>
      l
        ? '<strong>Mensaje D</strong>: sale de P2 en 69 (su reloj ya venía corregido) y P1 lo recibe ajustando a <span class="formula">max(54, 69) + 1 = 70</span>. Consistente de nuevo.'
        : '<strong>Mensaje D</strong>: sale de P2 en <strong>64</strong> y llega a P1 en <strong>54</strong>. Otra vez el efecto antes que la causa.',
  },
];

/**
 * Relojes lógicos de Lamport sobre el ejemplo clásico de Tanenbaum:
 * con relojes físicos hay mensajes que "llegan antes de salir";
 * con la regla de recepción max(C, ts) + 1 el orden causal se respeta.
 */
@Component({
  selector: 'app-lamport-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Relojes de Lamport: que el efecto nunca preceda a la causa</div>
          <div class="caption">Cada columna es el reloj de un proceso; las flechas, mensajes.</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
          <div class="seg" role="group" aria-label="Relojes">
            <button type="button" [class.on]="!lamport()" [attr.aria-pressed]="!lamport()" (click)="lamport.set(false)">Relojes físicos</button>
            <button type="button" [class.on]="lamport()" [attr.aria-pressed]="lamport()" (click)="lamport.set(true)">Con Lamport</button>
          </div>
        </div>
      </div>

      <div class="canvas">
        <svg viewBox="0 0 100 96">
          <defs>
            <marker id="lok" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#8b95b5" />
            </marker>
            <marker id="lbad" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#ef5350" />
            </marker>
          </defs>

          @for (p of procs; track p) {
            <text [attr.x]="colX(p)" y="5" text-anchor="middle" class="ph">{{ names[p] }}</text>
            <line [attr.x1]="colX(p)" y1="7" [attr.x2]="colX(p)" y2="94" class="life" />
            @for (r of rows; track r) {
              <rect [attr.x]="colX(p) - 6" [attr.y]="rowY(r) - 3" width="12" height="6" rx="1"
                    class="cell" [class.fixed]="isFixed(p, r)" [class.bad]="isBadRecv(p, r)" />
              <text [attr.x]="colX(p)" [attr.y]="rowY(r) + 1.2" text-anchor="middle" class="cv"
                    [class.fixed-t]="isFixed(p, r)" [class.bad-t]="isBadRecv(p, r)">{{ value(p, r) }}</text>
            }
          }

          @for (m of shown(); track m.id) {
            <line [attr.x1]="ax(m, true)" [attr.y1]="rowY(m.sendRow)" [attr.x2]="ax(m, false)" [attr.y2]="rowY(m.recvRow)"
                  class="msg" [class.badm]="isBad(m)" [attr.marker-end]="isBad(m) ? 'url(#lbad)' : 'url(#lok)'" />
            <text [attr.x]="(ax(m, true) + ax(m, false)) / 2" [attr.y]="(rowY(m.sendRow) + rowY(m.recvRow)) / 2 - 1.4"
                  text-anchor="middle" class="ml" [class.badl]="isBad(m)">{{ m.id }}</text>
          }
        </svg>
      </div>

      <div class="lg-row">
        <span class="lg"><span class="sw bad-sw"></span> recepción con reloj ≤ envío (causalidad rota)</span>
        <span class="lg"><span class="sw fix-sw"></span> reloj adelantado por la regla de Lamport</span>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .canvas { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 8px; }
    svg { width: 100%; max-width: 520px; height: auto; display: block; margin: 0 auto; }
    svg text { paint-order: stroke; stroke: var(--w-stage); stroke-width: 0.8px; stroke-linejoin: round; }
    .ph { font-size: 3.4px; font-weight: 800; fill: var(--text); }
    .life { stroke: #3a4554; stroke-width: 0.3; stroke-dasharray: 1 1.5; }
    .cell { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 0.3; }
    .cell.fixed { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .cell.bad { fill: var(--st-dead-bg); stroke: var(--st-dead); }
    .cv { fill: #c8d0e4; font-size: 3px; font-family: Consolas, monospace; }
    .cv.fixed-t { fill: var(--st-ok-fg); font-weight: 700; }
    .cv.bad-t { fill: var(--st-dead-fg); font-weight: 700; }
    .msg { stroke: #9aa7b5; stroke-width: 0.5; }
    .msg.badm { stroke: var(--st-dead); }
    .ml { fill: #c8d0e4; font-size: 3.2px; font-weight: 800; }
    .ml.badl { fill: var(--st-dead-fg); }

    .lg-row { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; margin-top: 10px; font-size: 0.74rem; color: var(--text-dim); }
    .lg { display: flex; align-items: center; gap: 6px; }
    .sw { width: 12px; height: 12px; border-radius: 3px; border: 1.5px solid; }
    .bad-sw { background: var(--st-dead-bg); border-color: var(--st-dead); }
    .fix-sw { background: var(--st-ok-bg); border-color: var(--st-ok); }
  `,
})
export class LamportDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly procs = [0, 1, 2];
  readonly rows = Array.from({ length: ROWS }, (_, i) => i);
  readonly names = NAMES;

  readonly lamport = signal(false);

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 500;
  }
  protected override stepDwell(_i: number): number {
    return 4200;
  }

  /** cantidad de mensajes visibles en el paso actual (al terminar, todos) */
  private readonly upTo = computed(() => {
    if (this.finished()) return MSGS.length;
    const i = this.index();
    return i < 0 ? 0 : STEPS[i].upTo;
  });

  readonly shown = computed(() => MSGS.slice(0, this.upTo()));

  colX(p: number): number {
    return 20 + p * 30;
  }
  rowY(r: number): number {
    return 12 + r * 8.1;
  }
  /** las flechas salen y llegan al borde de la celda, no a su centro */
  ax(m: Msg, start: boolean): number {
    const dir = Math.sign(m.to - m.from);
    return start ? this.colX(m.from) + dir * 6 : this.colX(m.to) - dir * 6;
  }

  private table(): number[][] {
    return this.lamport() ? LAMP : PHYS;
  }

  value(p: number, r: number): number {
    return this.table()[p][r];
  }

  /** un mensaje está mal si se recibe con un reloj menor o igual al del envío */
  isBad(m: Msg): boolean {
    const t = this.table();
    return t[m.to][m.recvRow] <= t[m.from][m.sendRow];
  }

  isBadRecv(p: number, r: number): boolean {
    return this.shown().some((m) => m.to === p && m.recvRow === r && this.isBad(m));
  }

  /** celda cuyo valor cambió por la regla de Lamport (solo cuenta si su mensaje ya se mostró) */
  isFixed(p: number, r: number): boolean {
    if (!this.lamport() || LAMP[p][r] === PHYS[p][r]) return false;
    // la corrección nace en una recepción visible y se arrastra hacia abajo
    return this.shown().some((m) => m.to === p && m.recvRow <= r);
  }

  readonly statusMsg = computed(() => {
    const l = this.lamport();
    if (this.finished()) {
      return l
        ? '<strong>Con Lamport, todo envío precede a su recepción.</strong> Las reglas: (1) cada evento incrementa el reloj local; (2) el mensaje viaja con el reloj del emisor; (3) al recibir, <span class="formula">C = max(C, ts) + 1</span>. No se sincroniza la hora real: se garantiza el <strong>orden causal</strong>.'
        : 'Con relojes físicos no sincronizados, <strong>C y D llegan "antes" de salir</strong>. Cambiá a <strong>con Lamport</strong> para ver cómo la regla de recepción lo corrige.';
    }
    const i = this.index();
    if (i < 0) {
      return 'Tocá Reproducir. Primero miralo con <strong>relojes físicos</strong>; después repetilo <strong>con Lamport</strong>.';
    }
    return STEPS[i].msg(l);
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
