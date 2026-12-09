import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type St = 'idle' | 'want' | 'cs' | 'dead';
type View = 'topo' | 'seq';

interface Node {
  st: St;
  ts?: number;
  oks: number;
  queue: number[];
}

interface Arrow {
  from: number;
  to: number;
  label: string;
  kind: 'req' | 'ok' | 'lost';
}

/** eventos locales que se anotan en el diagrama de secuencia */
type Ev = 'want8' | 'want12' | 'defer' | 'enter' | 'leave' | 'down' | 'stuck';

interface Step {
  nodes: Node[];
  arrows: Arrow[];
  /** eventos locales del paso, para el diagrama de secuencia */
  events?: { at: number; ev: Ev }[];
}

/** una fila del diagrama de secuencia: un mensaje o un evento local, del paso `step` */
interface SeqRow {
  step: number;
  kind: 'msg' | 'local';
  from: number;
  to: number;
  /** etiqueta del mensaje (REQ(8), OK…); los eventos locales usan `ev` */
  label: string;
  ev?: Ev;
  msgKind?: Arrow['kind'];
  num?: number;
}

const ES = {
  ...COMMON_ES,
  title: 'Ricart-Agrawala: pedir permiso a todos',
  caption: 'Sin coordinador: entrás cuando los n − 1 restantes te dieron OK. Si dos quieren entrar, gana el timestamp menor (y si empatan, el id menor).',
  scenario: 'Escenario',
  normal: 'Normal',
  p1Down: 'P1 caído',
  view: 'Vista',
  topo: 'Topología',
  seq: 'Secuencia',
  deferred: 'diferidos',
  onRequest: 'Al recibir un REQUEST',
  rules: [
    'No estoy en la CS ni quiero entrar → respondo OK',
    'Estoy en la CS → no respondo y lo encolo',
    'También quiero entrar → gana el timestamp menor',
  ],
  short: { idle: 'NO QUIERE', cs: 'EN LA CS', dead: 'CAÍDO' },
  waitTs: (ts: number | undefined) => `ESPERA · ts ${ts}`,
  waiting: 'ESPERANDO',
  ev: {
    want8: 'quiere entrar · ts 8',
    want12: 'quiere entrar · ts 12',
    defer: '8 < 12: no responde, encola a P2',
    enter: '2 OKs: entra a la CS',
    leave: 'sale de la CS',
    down: 'caído',
    stuck: '1 de 2 OKs: espera para siempre',
  } as Record<Ev, string>,
  intro:
    'Tocá Reproducir. Es el ejemplo del resumen: dos procesos piden la sección crítica casi a la vez y el timestamp de Lamport decide quién va primero.',
  normalSteps: [
    '<strong>P0 y P2 quieren entrar a la sección crítica al mismo tiempo.</strong> Cada uno toma su reloj de Lamport: P0 marca <strong>8</strong>, P2 marca <strong>12</strong>. P1 no está interesado. No hay coordinador.',
    'Cada uno <strong>broadcastea</strong> su pedido a todos los demás, con su número de proceso y su <strong>timestamp</strong>. Ahora tienen que esperar el OK de los n − 1 = 2 restantes.',
    '<strong>Regla 1</strong>: P1 no está en la sección crítica y no quiere entrar → le responde <strong>OK</strong> a los dos. A P1 no le importa quién gane.',
    '<strong>Regla 3</strong>: los dos quieren entrar, así que comparan timestamps. <strong>Gana el menor</strong>: 8 &lt; 12. P2 pierde y le manda OK a P0. P0 gana: <strong>no le responde</strong> a P2 y lo <strong>encola</strong>.',
    'P0 juntó los <strong>2 OKs</strong> (n − 1) → <strong>entra a la sección crítica</strong>. P2 tiene solo 1 y sigue esperando. Exclusión mutua garantizada: P2 no puede tener los dos OKs mientras P0 retenga el suyo.',
    '<strong>Al salir</strong> de la sección crítica, P0 le responde OK a <strong>todos los pedidos que había encolado</strong> (el de P2 lo encoló por la regla 3). Ahora P2 completa sus 2 OKs.',
    'P2 entra a la sección crítica. Cada acceso costó <strong>2(n − 1) = 4 mensajes</strong> (n − 1 pedidos + n − 1 OKs), sin líder y <strong>sin starvation</strong>: el timestamp más viejo siempre termina ganando.',
  ],
  failedSteps: [
    'Mismo escenario, pero <strong>P1 está caído</strong>. P0 y P2 no lo saben: para ellos sigue siendo uno de los n − 1 que tienen que dar OK.',
    'Los dos broadcastean su pedido. Los que van a P1 <strong>se pierden</strong>: nadie los procesa.',
    'Entre P0 y P2 la comparación funciona igual: 8 &lt; 12, P2 da OK y P0 lo encola. Pero P1 <strong>no responde nada</strong>.',
    '<strong>Nadie entra jamás.</strong> P0 necesita 2 OKs y tiene 1; P2 tiene 0. El silencio de P1 se interpreta como <strong>denegación de permiso</strong>. Se reemplazó el single point of failure del centralizado por <strong>n points of failure</strong>.',
  ],
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Ricart-Agrawala: ask everyone for permission',
  caption: 'No coordinator: you go in once the other n − 1 have given you OK. If two want in, the lower timestamp wins (and on a tie, the lower id).',
  scenario: 'Scenario',
  normal: 'Normal',
  p1Down: 'P1 down',
  view: 'View',
  topo: 'Topology',
  seq: 'Sequence',
  deferred: 'deferred',
  onRequest: 'On receiving a REQUEST',
  rules: [
    "I'm not in the CS and don't want in → I reply OK",
    "I'm in the CS → I don't reply and I queue it",
    'I want in too → the lower timestamp wins',
  ],
  short: { idle: 'NOT INTERESTED', cs: 'IN THE CS', dead: 'DOWN' },
  waitTs: (ts) => `WAITING · ts ${ts}`,
  waiting: 'WAITING',
  ev: {
    want8: 'wants in · ts 8',
    want12: 'wants in · ts 12',
    defer: "8 < 12: doesn't reply, queues P2",
    enter: '2 OKs: enters the CS',
    leave: 'leaves the CS',
    down: 'down',
    stuck: '1 of 2 OKs: waits forever',
  },
  intro:
    "Press Play. It's the example from the summary: two processes ask for the critical section at almost the same time and the Lamport timestamp decides who goes first.",
  normalSteps: [
    "<strong>P0 and P2 want to enter the critical section at the same time.</strong> Each one reads its Lamport clock: P0 stamps <strong>8</strong>, P2 stamps <strong>12</strong>. P1 isn't interested. There is no coordinator.",
    'Each one <strong>broadcasts</strong> its request to everyone else, with its process number and its <strong>timestamp</strong>. Now they have to wait for an OK from the other n − 1 = 2.',
    "<strong>Rule 1</strong>: P1 isn't in the critical section and doesn't want in → it replies <strong>OK</strong> to both. P1 doesn't care who wins.",
    "<strong>Rule 3</strong>: both want in, so they compare timestamps. <strong>The lower one wins</strong>: 8 &lt; 12. P2 loses and sends OK to P0. P0 wins: it <strong>doesn't reply</strong> to P2 and <strong>queues</strong> it.",
    "P0 has collected <strong>2 OKs</strong> (n − 1) → it <strong>enters the critical section</strong>. P2 has only 1 and keeps waiting. Mutual exclusion guaranteed: P2 can't have both OKs while P0 holds back its own.",
    '<strong>On leaving</strong> the critical section, P0 replies OK to <strong>every request it had queued</strong> (it queued P2\'s under rule 3). Now P2 completes its 2 OKs.',
    'P2 enters the critical section. Each access cost <strong>2(n − 1) = 4 messages</strong> (n − 1 requests + n − 1 OKs), with no leader and <strong>no starvation</strong>: the oldest timestamp always ends up winning.',
  ],
  failedSteps: [
    "Same scenario, but <strong>P1 is down</strong>. P0 and P2 don't know it: for them it's still one of the n − 1 that have to give OK.",
    'Both broadcast their request. The ones going to P1 <strong>are lost</strong>: nobody processes them.',
    'Between P0 and P2 the comparison works the same: 8 &lt; 12, P2 gives OK and P0 queues it. But P1 <strong>replies nothing</strong>.',
    "<strong>Nobody ever gets in.</strong> P0 needs 2 OKs and has 1; P2 has 0. P1's silence is read as a <strong>denial of permission</strong>. The centralized algorithm's single point of failure was replaced by <strong>n points of failure</strong>.",
  ],
};

const N = 3; // para entrar hacen falta n − 1 = 2 OKs

const idle = (): Node => ({ st: 'idle', oks: 0, queue: [] });

/** el escenario del resumen: P0 y P2 quieren a la vez (ts 8 y 12), P1 no */
const NORMAL: Step[] = [
  {
    nodes: [{ st: 'want', ts: 8, oks: 0, queue: [] }, idle(), { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [],
    events: [{ at: 0, ev: 'want8' }, { at: 2, ev: 'want12' }],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 0, queue: [] }, idle(), { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [
      { from: 0, to: 1, label: 'REQ(8)', kind: 'req' },
      { from: 0, to: 2, label: 'REQ(8)', kind: 'req' },
      { from: 2, to: 0, label: 'REQ(12)', kind: 'req' },
      { from: 2, to: 1, label: 'REQ(12)', kind: 'req' },
    ],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 1, queue: [] }, idle(), { st: 'want', ts: 12, oks: 1, queue: [] }],
    arrows: [
      { from: 1, to: 0, label: 'OK', kind: 'ok' },
      { from: 1, to: 2, label: 'OK', kind: 'ok' },
    ],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 2, queue: [2] }, idle(), { st: 'want', ts: 12, oks: 1, queue: [] }],
    arrows: [{ from: 2, to: 0, label: 'OK', kind: 'ok' }],
    events: [{ at: 0, ev: 'defer' }],
  },
  {
    nodes: [{ st: 'cs', ts: 8, oks: 2, queue: [2] }, idle(), { st: 'want', ts: 12, oks: 1, queue: [] }],
    arrows: [],
    events: [{ at: 0, ev: 'enter' }],
  },
  {
    nodes: [{ st: 'idle', oks: 0, queue: [] }, idle(), { st: 'want', ts: 12, oks: 2, queue: [] }],
    arrows: [{ from: 0, to: 2, label: 'OK', kind: 'ok' }],
    events: [{ at: 0, ev: 'leave' }],
  },
  {
    nodes: [idle(), idle(), { st: 'cs', ts: 12, oks: 2, queue: [] }],
    arrows: [],
    events: [{ at: 2, ev: 'enter' }],
  },
];

/** mismo escenario, pero P1 está caído: su silencio se lee como una negación */
const FAILED: Step[] = [
  {
    nodes: [{ st: 'want', ts: 8, oks: 0, queue: [] }, { st: 'dead', oks: 0, queue: [] }, { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [],
    events: [{ at: 0, ev: 'want8' }, { at: 1, ev: 'down' }, { at: 2, ev: 'want12' }],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 0, queue: [] }, { st: 'dead', oks: 0, queue: [] }, { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [
      { from: 0, to: 1, label: 'REQ(8)', kind: 'lost' },
      { from: 0, to: 2, label: 'REQ(8)', kind: 'req' },
      { from: 2, to: 0, label: 'REQ(12)', kind: 'req' },
      { from: 2, to: 1, label: 'REQ(12)', kind: 'lost' },
    ],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 1, queue: [2] }, { st: 'dead', oks: 0, queue: [] }, { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [{ from: 2, to: 0, label: 'OK', kind: 'ok' }],
    events: [{ at: 0, ev: 'defer' }],
  },
  {
    nodes: [{ st: 'want', ts: 8, oks: 1, queue: [2] }, { st: 'dead', oks: 0, queue: [] }, { st: 'want', ts: 12, oks: 0, queue: [] }],
    arrows: [],
    events: [{ at: 0, ev: 'stuck' }],
  },
];

/** filas del diagrama de secuencia: eventos locales y mensajes de cada paso, en orden */
function seqRows(steps: Step[]): SeqRow[] {
  const out: SeqRow[] = [];
  let num = 0;
  steps.forEach((s, k) => {
    // los eventos "sale de la CS" van antes de su OK; el resto, en el orden en que están
    for (const e of s.events ?? []) out.push({ step: k, kind: 'local', from: e.at, to: e.at, label: '', ev: e.ev });
    for (const a of s.arrows) out.push({ step: k, kind: 'msg', from: a.from, to: a.to, label: a.label, msgKind: a.kind, num: ++num });
  });
  return out;
}

const ROWS_NORMAL = seqRows(NORMAL);
const ROWS_FAILED = seqRows(FAILED);

/* topología (viewBox 480 × 290): un triángulo con P0 arriba */
const POS = [
  { x: 240, y: 46 },
  { x: 96, y: 236 },
  { x: 384, y: 236 },
];
const NW = 112; // ancho de la caja de un proceso
const NH = 46;

/* secuencia */
const COLS = [80, 240, 400];
const ROW_H = 26;
const SEQ_TOP = 54;

/**
 * Ricart-Agrawala paso a paso: broadcast con timestamps de Lamport, las tres reglas
 * de respuesta, y el modo "P1 caído" que bloquea a todos. Dos vistas del mismo
 * estado: la topología (con los mensajes del paso) y el diagrama de secuencia.
 */
@Component({
  selector: 'app-ricart-detail',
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
          <div class="seg" role="group" [attr.aria-label]="t().scenario">
            <button type="button" [class.on]="!failed()" [attr.aria-pressed]="!failed()" (click)="setFailed(false)">{{ t().normal }}</button>
            <button type="button" [class.on]="failed()" [attr.aria-pressed]="failed()" (click)="setFailed(true)">{{ t().p1Down }}</button>
          </div>
        </div>
      </div>

      <div class="board">
        <div class="stage">
          <div class="tabs" role="tablist" [attr.aria-label]="t().view">
            <button type="button" role="tab" [class.on]="view() === 'topo'" [attr.aria-selected]="view() === 'topo'" (click)="view.set('topo')">{{ t().topo }}</button>
            <button type="button" role="tab" [class.on]="view() === 'seq'" [attr.aria-selected]="view() === 'seq'" (click)="view.set('seq')">{{ t().seq }}</button>
          </div>

          <div class="scroll">
            @if (view() === 'topo') {
              <svg class="topo" viewBox="0 0 480 290">
                <defs>
                  @for (k of kinds; track k) {
                    <marker [attr.id]="'ra-' + k" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4">
                      <path d="M0 0 L8 4 L0 8 Z" [attr.fill]="headFill[k]" />
                    </marker>
                  }
                </defs>

                @for (e of pairs; track $index) {
                  <line [attr.x1]="pos[e[0]].x" [attr.y1]="pos[e[0]].y" [attr.x2]="pos[e[1]].x" [attr.y2]="pos[e[1]].y" class="link" />
                }

                @for (a of cur().arrows; track $index) {
                  <line [attr.x1]="ap(a).x1" [attr.y1]="ap(a).y1" [attr.x2]="ap(a).x2" [attr.y2]="ap(a).y2"
                        [attr.class]="'msg ' + a.kind" [attr.marker-end]="'url(#ra-' + a.kind + ')'" />
                  <text [attr.x]="ap(a).lx" [attr.y]="ap(a).ly" [attr.text-anchor]="ap(a).anchor" [attr.class]="'mlabel ' + a.kind">{{ a.label }}</text>
                }

                @for (n of cur().nodes; track $index; let i = $index) {
                  <rect [attr.x]="pos[i].x - nw / 2" [attr.y]="pos[i].y - nh / 2" [attr.width]="nw" [attr.height]="nh" rx="8" [attr.class]="'box ' + n.st" />
                  <text [attr.x]="pos[i].x" [attr.y]="pos[i].y - 3" text-anchor="middle" [attr.class]="'bx-t ' + n.st">P{{ i }}</text>
                  <text [attr.x]="pos[i].x" [attr.y]="pos[i].y + 13" text-anchor="middle" [attr.class]="'bx-s ' + n.st">{{ stShort(n) }}</text>
                }
              </svg>
            } @else {
              <svg class="seq" [attr.viewBox]="'0 0 480 ' + seqH()">
                <defs>
                  @for (k of kinds; track k) {
                    <marker [attr.id]="'ras-' + k" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4">
                      <path d="M0 0 L8 4 L0 8 Z" [attr.fill]="headFill[k]" />
                    </marker>
                  }
                </defs>
                @for (x of cols; track $index; let i = $index) {
                  <line [attr.x1]="x" [attr.x2]="x" y1="42" [attr.y2]="seqH() - 6" class="lifeline" />
                }
                @for (b of seqBars(); track $index) {
                  <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="rowH" [attr.class]="'bar ' + b.cls" />
                }
                @for (r of seqView(); track $index) {
                  <g [class.now]="r.now" [class.past]="!r.now">
                    @if (r.kind === 'msg') {
                      <line [attr.x1]="r.x1" [attr.x2]="r.x2" [attr.y1]="r.y" [attr.y2]="r.y" [attr.class]="'msg ' + r.msgKind"
                            [attr.marker-end]="'url(#ras-' + r.msgKind + ')'" />
                      <text [attr.x]="(r.x1 + r.x2) / 2" [attr.y]="r.y - 6" text-anchor="middle" [attr.class]="'mlabel ' + r.msgKind">
                        <tspan class="num">{{ r.num }}</tspan> {{ r.label }}
                      </text>
                    } @else {
                      <circle [attr.cx]="r.x1" [attr.cy]="r.y" r="3.5" class="ev-dot" />
                      <text [attr.x]="r.tx" [attr.y]="r.y + 4" [attr.text-anchor]="r.anchor" class="ev-text">{{ r.ev ? t().ev[r.ev] : r.label }}</text>
                    }
                  </g>
                }
                @for (x of cols; track $index; let i = $index) {
                  <rect [attr.x]="x - 40" y="8" width="80" height="32" rx="7" [attr.class]="'box ' + cur().nodes[i].st" />
                  <text [attr.x]="x" y="29" text-anchor="middle" [attr.class]="'bx-t ' + cur().nodes[i].st">P{{ i }}</text>
                }
              </svg>
            }
          </div>
        </div>

        <aside class="side">
          @for (n of cur().nodes; track $index; let i = $index) {
            <div class="panel proc" [attr.data-st]="n.st">
              <div class="r-head">
                <strong>P{{ i }}</strong>
                <span [class]="'chip ' + chipCls(n)">{{ chipText(n) }}</span>
              </div>
              @if (n.st === 'want' || n.st === 'cs') {
                <div class="r-line">
                  ts {{ n.ts }} · OKs
                  <span class="okbar">
                    @for (k of okSlots; track k) {
                      <span class="slot" [class.full]="k < n.oks"></span>
                    }
                  </span>
                  {{ n.oks }}/{{ needed }}
                </div>
              }
              @if (n.queue.length > 0) {
                <div class="r-line">{{ t().deferred }}: <strong>{{ queueLabel(n) }}</strong></div>
              }
            </div>
          }
          <div class="panel">
            <div class="p-title">{{ t().onRequest }}</div>
            @for (rule of t().rules; track $index) {
              <div class="rule"><b>{{ $index + 1 }}</b> {{ rule }}</div>
            }
          </div>
        </aside>
      </div>

      <app-step-footer [anim]="this" [total]="steps().length" [msg]="statusMsg()" [bad]="failed() && finished()" />
    </div>
  `,
  styles: `
    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; }
    .side { width: 260px; flex-shrink: 0; }
    .tabs { display: flex; gap: 4px; margin-bottom: 6px; }
    .tabs button { background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--text-dim); padding: 4px 8px 6px; cursor: pointer; font: inherit; font-size: 0.8rem; font-weight: 600; }
    .tabs button.on { color: var(--text); border-bottom-color: var(--st-act); }
    /* el diagrama queda centrado en el panel y a su tamaño natural */
    .scroll { flex: 1; display: flex; align-items: center; }
    .topo, .seq { display: block; width: 100%; height: auto; margin: 0 auto; }
    .topo { max-width: 500px; }
    .seq { max-width: 500px; }

    svg text { paint-order: stroke; stroke: var(--w-stage); stroke-width: 3px; stroke-linejoin: round; }
    .link { stroke: #2f3a48; stroke-width: 1.5; stroke-dasharray: 2 5; }
    .lifeline { stroke: #3a4554; stroke-width: 1.5; stroke-dasharray: 3 5; }
    .msg { stroke-width: 2; }
    .msg.req { stroke: #9aa7b5; }
    .msg.ok { stroke: var(--st-act); stroke-dasharray: 6 5; }
    .msg.lost { stroke: var(--st-dead); stroke-dasharray: 3 4; }
    .mlabel { font-family: Consolas, monospace; font-size: 11px; font-weight: 700; }
    .mlabel.req { fill: #c3ccd6; }
    .mlabel.ok { fill: #7fb0ff; }
    .mlabel.lost { fill: var(--st-dead-fg); }
    .mlabel .num { fill: var(--st-idle); }

    .box { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1; }
    .box.want { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; stroke-width: 1.5; }
    .box.cs { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .box.dead { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-dasharray: 3 3; }
    .bx-t { fill: #e6edf3; font-size: 14px; font-weight: 700; stroke: none; }
    .bx-t.dead { fill: var(--st-dead-fg); }
    .bx-s { fill: var(--st-idle); font-size: 10px; font-weight: 700; letter-spacing: 0.05em; stroke: none; }
    .bx-s.want { fill: var(--st-wait-fg); }
    .bx-s.cs { fill: var(--st-act-fg); }
    .bx-s.dead { fill: var(--st-dead-fg); }

    .bar.cs { fill: var(--st-act); }
    .bar.want { fill: var(--st-wait); opacity: 0.85; }
    .bar.dead { fill: var(--st-dead); opacity: 0.55; }
    .ev-dot { fill: #e6edf3; }
    .ev-text { fill: #a8b3c0; font-size: 11px; }
    /* las filas de pasos anteriores quedan atenuadas; las del paso actual, plenas */
    .past { opacity: 0.55; }

    .proc[data-st='cs'] { border-color: var(--st-act); }
    .proc[data-st='dead'] { opacity: 0.75; }
    .r-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.8rem; }
    .r-head strong { color: #fff; }
    .r-line { margin-top: 5px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.74rem; color: var(--text-dim); }
    .r-line strong { color: var(--text); font-family: Consolas, monospace; }
    .okbar { display: inline-flex; gap: 3px; }
    .slot { width: 14px; height: 8px; border-radius: 2px; border: 1px solid var(--st-act); }
    .slot.full { background: var(--st-act); }
    .rule { font-size: 0.74rem; color: var(--text-dim); line-height: 1.55; }
    .rule b { display: inline-block; width: 14px; color: var(--text); font-family: Consolas, monospace; }

    @media (max-width: 760px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
      .scroll { overflow-x: auto; }
      .topo, .seq { min-width: 440px; }
    }
  `,
})
export class RicartDetail extends SteppedAnim implements OnDestroy {
  readonly pos = POS;
  readonly nw = NW;
  readonly nh = NH;
  readonly cols = COLS;
  readonly rowH = ROW_H;
  readonly pairs = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  readonly kinds: Arrow['kind'][] = ['req', 'ok', 'lost'];
  readonly headFill: Record<Arrow['kind'], string> = { req: '#9aa7b5', ok: '#4c8dff', lost: '#ef5350' };
  readonly needed = N - 1;
  readonly okSlots = Array.from({ length: N - 1 }, (_, i) => i);

  readonly t = injectText(ES, EN);
  readonly view = signal<View>('topo');
  readonly failed = signal(false);
  readonly steps = computed(() => (this.failed() ? FAILED : NORMAL));

  protected stepCount(): number {
    return this.steps().length;
  }
  protected override stepTravel(_i: number): number {
    return 500;
  }
  protected override stepDwell(_i: number): number {
    return 4200;
  }

  private readonly curIndex = computed(() => (this.finished() ? this.steps().length - 1 : Math.max(this.index(), 0)));

  /** paso visible: antes de arrancar se muestra el estado inicial */
  readonly cur = computed<Step>(() => this.steps()[this.curIndex()]);

  /** filas de la secuencia hasta el paso actual (las del paso actual, resaltadas) */
  readonly seqView = computed(() => {
    const rows = this.failed() ? ROWS_FAILED : ROWS_NORMAL;
    const k = this.index() < 0 ? -1 : this.curIndex();
    return rows
      .filter((r) => r.step <= k)
      .map((r, v) => {
        const y = SEQ_TOP + v * ROW_H + ROW_H / 2;
        const xa = COLS[r.from];
        const xb = COLS[r.to];
        const right = xb > xa;
        const last = r.from === 2;
        return {
          ...r,
          y,
          now: r.step === k,
          x1: r.kind === 'msg' ? xa + (right ? 7 : -7) : xa,
          x2: right ? xb - 9 : xb + 9,
          tx: last ? xa - 9 : xa + 9,
          anchor: last ? 'end' : 'start',
        };
      });
  });

  readonly seqH = computed(() => {
    const all = (this.failed() ? ROWS_FAILED : ROWS_NORMAL).length;
    return SEQ_TOP + all * ROW_H + 10;
  });

  /** barras de estado por fila: en la CS (ancha), esperando o caído (finas) */
  readonly seqBars = computed(() => {
    const out: { x: number; y: number; w: number; cls: string }[] = [];
    const steps = this.steps();
    this.seqView().forEach((r, v) => {
      const y = SEQ_TOP + v * ROW_H;
      steps[r.step].nodes.forEach((n, i) => {
        const x = COLS[i];
        if (n.st === 'cs') out.push({ x: x - 5, y, w: 10, cls: 'cs' });
        else if (n.st === 'want') out.push({ x: x - 2, y, w: 4, cls: 'want' });
        else if (n.st === 'dead') out.push({ x: x - 2, y, w: 4, cls: 'dead' });
      });
    });
    return out;
  });

  setFailed(v: boolean): void {
    if (this.failed() === v) return;
    this.failed.set(v);
    this.reset();
  }

  stShort(n: Node): string {
    const t = this.t();
    return n.st === 'want' ? t.waitTs(n.ts) : t.short[n.st];
  }

  chipCls(n: Node): string {
    return n.st === 'cs' ? 'act' : n.st === 'want' ? 'want' : n.st === 'dead' ? 'dead' : '';
  }

  chipText(n: Node): string {
    const t = this.t();
    return n.st === 'want' ? t.waiting : t.short[n.st];
  }

  queueLabel(n: Node): string {
    return n.queue.map((q) => 'P' + q).join(', ');
  }

  /**
   * Flecha de a → b recortada en el borde de las cajas y corrida al costado, para que
   * a→b y b→a no se superpongan. La etiqueta va del lado hacia el que se corrió.
   */
  ap(a: Arrow): { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; anchor: string } {
    const f = POS[a.from];
    const t = POS[a.to];
    const d = Math.hypot(t.x - f.x, t.y - f.y);
    const ux = (t.x - f.x) / d;
    const uy = (t.y - f.y) / d;
    const off = 8;
    const nx = -uy * off;
    const ny = ux * off;
    const cut = Math.min(NW / 2 / Math.max(Math.abs(ux), 0.01), NH / 2 / Math.max(Math.abs(uy), 0.01));
    const x1 = f.x + ux * (cut + 4) + nx;
    const y1 = f.y + uy * (cut + 4) + ny;
    const x2 = t.x - ux * (cut + 6) + nx;
    const y2 = t.y - uy * (cut + 6) + ny;
    return {
      x1,
      y1,
      x2,
      y2,
      lx: (x1 + x2) / 2 + nx * 1.6,
      ly: (y1 + y2) / 2 + ny * 1.6 + 4,
      anchor: nx > 1 ? 'start' : nx < -1 ? 'end' : 'middle',
    };
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    const s = this.failed() ? t.failedSteps : t.normalSteps;
    if (this.finished()) return s[s.length - 1];
    const i = this.index();
    return i < 0 ? t.intro : s[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
