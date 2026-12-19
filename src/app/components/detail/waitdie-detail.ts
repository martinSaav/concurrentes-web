import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

type Algo = 'wait-die' | 'wound-wait';
type Who = 'old' | 'young'; // quién pide el recurso que tiene el otro
type Outcome = 'wait' | 'die' | 'wound';

const TS = { old: 5, young: 10 };
/** dónde está "ahora" en el eje de timestamps (después de reiniciar, más adelante) */
const NOW = 12;
const NOW_RESTART = 15;
const TS_MAX = 16;

const ES = {
  title: 'Wait-die vs wound-wait: ¿quién espera y quién aborta?',
  caption: 'Dos transacciones, un recurso. El timestamp decide; la que aborta es siempre la más joven.',
  combos: 'Elegí el caso',
  diagram:
    'Dos transacciones, la vieja (timestamp 5) a la izquierda y la joven (timestamp 10) a la derecha, y el recurso R en el medio. Arriba, sus timestamps en un eje de tiempo.',
  oldAsks: 'pide la vieja',
  youngAsks: 'pide la joven',
  txOld: 'T vieja',
  txYoung: 'T joven',
  old: 'vieja',
  young: 'joven',
  now: 'ahora',
  axis: 'inicio',
  waits: 'espera',
  youngDies: 'la joven muere',
  woundsYoung: 'hiere a la joven',
  lgHold: 'tiene R',
  lgAsk: 'pide R',
  lgWound: 'hiere',
  note: 'En los dos, las esperas van <strong>en un solo sentido</strong> (wait-die: solo la vieja espera a la joven; wound-wait: solo la joven a la vieja), así que <strong>no puede cerrarse un ciclo</strong>.',
  labels: {
    tiene: 'tiene R',
    pide: 'pide R',
    espera: 'espera',
    muere: 'muere',
    herida: 'herida',
    obtiene: 'obtiene R',
    idle: 'sin R',
  },
  name: (w: Who) => (w === 'old' ? `T<sub>vieja</sub> (ts ${TS.old})` : `T<sub>joven</sub> (ts ${TS.young})`),
  holds: (other: string) =>
    `${other} tiene tomado el recurso <strong>R</strong>. Cada transacción recibió un timestamp único y global al iniciar (Lamport): <strong>menor timestamp = más vieja</strong>.`,
  wants: (me: string, a: number, b: number) =>
    `${me} quiere R y está por bloquearse esperándolo. Antes de esperar, se <strong>comparan los timestamps</strong>: ${a} contra ${b}.`,
  waitDieWait: (a: number, b: number) =>
    `<strong>Wait-die</strong>: el que pide es <strong>más viejo</strong> (${a} &lt; ${b}) → <strong>WAIT</strong>, espera a que el joven libere R.`,
  woundWaitWait: (a: number, b: number) =>
    `<strong>Wound-wait</strong>: el que pide es <strong>más joven</strong> (${a} &gt; ${b}) → <strong>WAIT</strong>, espera a que el viejo libere R.`,
  gets: (other: string, me: string) => `${other} termina y libera R → ${me} lo obtiene. Nadie abortó.`,
  die: (a: number, b: number) =>
    `<strong>Wait-die</strong>: el que pide es <strong>más joven</strong> (${a} &gt; ${b}) → <strong>DIE</strong>: la joven <strong>aborta</strong>. El nuevo no espera al viejo.`,
  restart: (a: number) =>
    `La joven se <strong>reinicia más tarde con su MISMO timestamp</strong> (${a}): el tiempo avanza y ella no. Con el tiempo pasa a ser la más vieja del sistema y deja de morir: no hay starvation.`,
  wound: (a: number, b: number) =>
    `<strong>Wound-wait</strong>: el que pide es <strong>más viejo</strong> (${a} &lt; ${b}) → <strong>WOUND</strong>: "hiere" a la joven, que <strong>aborta</strong> y suelta R.`,
  keeps: (me: string) => `${me} se queda con R y sigue. La joven se reinicia después, conservando su timestamp.`,
  intro: 'Elegí uno de los 4 casos en la tabla y tocá Reproducir.',
  outro:
    'En los dos algoritmos <strong>la que aborta es siempre la más joven</strong>: la vieja estadísticamente lleva más trabajo hecho, y abortarla saldría más caro. La diferencia es <strong>quién toma la iniciativa</strong>: en wait-die la joven "se muere sola" al pedir; en wound-wait la vieja "la hiere" para quitarle el recurso.',
};

const EN: typeof ES = {
  title: 'Wait-die vs wound-wait: who waits and who aborts?',
  caption: 'Two transactions, one resource. The timestamp decides; the one that aborts is always the younger one.',
  combos: 'Pick a case',
  diagram:
    'Two transactions, the old one (timestamp 5) on the left and the young one (timestamp 10) on the right, and resource R in the middle. At the top, their timestamps on a time axis.',
  oldAsks: 'old one asks',
  youngAsks: 'young one asks',
  txOld: 'T old',
  txYoung: 'T young',
  old: 'old',
  young: 'young',
  now: 'now',
  axis: 'start',
  waits: 'waits',
  youngDies: 'the young one dies',
  woundsYoung: 'wounds the young one',
  lgHold: 'holds R',
  lgAsk: 'asks for R',
  lgWound: 'wounds',
  note: "In both, waits go <strong>in a single direction</strong> (wait-die: only old waits for young; wound-wait: only young waits for old), so <strong>a cycle can't close</strong>.",
  labels: {
    tiene: 'holds R',
    pide: 'asks for R',
    espera: 'waits',
    muere: 'dies',
    herida: 'wounded',
    obtiene: 'gets R',
    idle: 'no R',
  },
  name: (w) => (w === 'old' ? `T<sub>old</sub> (ts ${TS.old})` : `T<sub>young</sub> (ts ${TS.young})`),
  holds: (other) =>
    `${other} holds resource <strong>R</strong>. Each transaction got a unique, global timestamp when it started (Lamport): <strong>lower timestamp = older</strong>.`,
  wants: (me, a, b) =>
    `${me} wants R and is about to block waiting for it. Before waiting, the <strong>timestamps are compared</strong>: ${a} against ${b}.`,
  waitDieWait: (a, b) =>
    `<strong>Wait-die</strong>: the requester is <strong>older</strong> (${a} &lt; ${b}) → <strong>WAIT</strong>, it waits for the young one to release R.`,
  woundWaitWait: (a, b) =>
    `<strong>Wound-wait</strong>: the requester is <strong>younger</strong> (${a} &gt; ${b}) → <strong>WAIT</strong>, it waits for the old one to release R.`,
  gets: (other, me) => `${other} finishes and releases R → ${me} gets it. Nobody aborted.`,
  die: (a, b) =>
    `<strong>Wait-die</strong>: the requester is <strong>younger</strong> (${a} &gt; ${b}) → <strong>DIE</strong>: the young one <strong>aborts</strong>. The new one doesn't wait for the old one.`,
  restart: (a) =>
    `The young one <strong>restarts later with its SAME timestamp</strong> (${a}): time moves on and it doesn't. Over time it becomes the oldest in the system and stops dying: no starvation.`,
  wound: (a, b) =>
    `<strong>Wound-wait</strong>: the requester is <strong>older</strong> (${a} &lt; ${b}) → <strong>WOUND</strong>: it "wounds" the young one, which <strong>aborts</strong> and releases R.`,
  keeps: (me) => `${me} keeps R and carries on. The young one restarts later, keeping its timestamp.`,
  intro: 'Pick one of the 4 cases in the table and press Play.',
  outro:
    'In both algorithms <strong>the one that aborts is always the younger one</strong>: the old one has statistically done more work, and aborting it would cost more. The difference is <strong>who takes the initiative</strong>: in wait-die the young one "dies on its own" when it asks; in wound-wait the old one "wounds" it to take the resource.',
};

type Text = typeof ES;
type TxState = 'tiene' | 'pide' | 'espera' | 'muere' | 'herida' | 'obtiene' | 'idle';

interface Phase {
  /** estado de cada transacción en esta fase */
  old: TxState;
  young: TxState;
  holder: Who | null; // quién tiene el recurso
  arrow: boolean; // flecha "pide" del solicitante al recurso
  msg: string;
}

/** el desenlace de cada una de las 4 combinaciones */
function outcome(algo: Algo, who: Who): Outcome {
  if (algo === 'wait-die') return who === 'old' ? 'wait' : 'die';
  return who === 'old' ? 'wound' : 'wait';
}

function phases(algo: Algo, who: Who, t: Text): Phase[] {
  const other: Who = who === 'old' ? 'young' : 'old';
  const name = t.name;
  const base = (o: TxState, y: TxState, holder: Who | null, arrow: boolean, msg: string): Phase => ({
    old: o,
    young: y,
    holder,
    arrow,
    msg,
  });
  const st = (w: Who, mine: TxState, theirs: TxState) => (who === w ? mine : theirs);

  const p0 = base(st('old', 'idle', 'tiene'), st('young', 'idle', 'tiene'), other, false, t.holds(name(other)));
  const p1 = base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, true,
    t.wants(name(who), TS[who], TS[other]));

  const res = outcome(algo, who);
  if (res === 'wait') {
    return [
      p0,
      p1,
      base(st('old', 'espera', 'tiene'), st('young', 'espera', 'tiene'), other, true,
        algo === 'wait-die' ? t.waitDieWait(TS[who], TS[other]) : t.woundWaitWait(TS[who], TS[other])),
      base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false, t.gets(name(other), name(who))),
    ];
  }
  if (res === 'die') {
    return [
      p0,
      p1,
      base(st('old', 'muere', 'tiene'), st('young', 'muere', 'tiene'), other, false, t.die(TS[who], TS[other])),
      base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, false, t.restart(TS[who])),
    ];
  }
  return [
    p0,
    p1,
    base(st('old', 'pide', 'herida'), st('young', 'pide', 'herida'), other, true, t.wound(TS[who], TS[other])),
    base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false, t.keeps(name(who))),
  ];
}

/* geometría: la vieja a la izquierda, la joven a la derecha, R en el medio;
   arriba, el eje de timestamps */
interface Geo {
  W: number;
  cx: number;
  tx: number; // distancia de cada transacción al centro
  r: number;
  rh: number; // medio lado de R
  ax0: number;
  ax1: number;
  badgeW: number;
}
const WIDE: Geo = { W: 640, cx: 320, tx: 190, r: 30, rh: 30, ax0: 60, ax1: 580, badgeW: 132 };
const NARROW: Geo = { W: 420, cx: 210, tx: 134, r: 26, rh: 26, ax0: 34, ax1: 390, badgeW: 116 };
const NARROW_MQ = '(max-width: 720px)';
const H = 250;
const AX_Y = 38;
const CY = 146;
const BADGE_Y = 214;

/**
 * Prevención de deadlock con timestamps, dibujada: las dos transacciones
 * con sus timestamps en un eje de tiempo, el recurso R en el medio, quién lo
 * tiene (línea azul) y quién lo pide (flecha punteada). Debajo de R aparece
 * la comparación y el veredicto; en wound-wait, la vieja "hiere" a la joven
 * con una flecha roja. La tabla 2×2 de abajo es también el selector del caso.
 */
@Component({
  selector: 'app-waitdie-detail',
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
        </div>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + h" role="img" [attr.aria-label]="t().diagram">
          <defs>
            <marker id="wd-ar-ask" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" style="fill: var(--st-wait)" />
            </marker>
            <marker id="wd-ar-wound" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" style="fill: var(--st-dead)" />
            </marker>
          </defs>

          <!-- eje de timestamps: menor = más vieja -->
          <line class="axis" [attr.x1]="G().ax0" [attr.x2]="G().ax1" [attr.y1]="axY" [attr.y2]="axY" />
          @for (k of ticks; track k) {
            <line class="tick" [attr.x1]="tsX(k)" [attr.x2]="tsX(k)" [attr.y1]="axY - 3" [attr.y2]="axY + 3" />
            <text class="tick-t" [attr.x]="tsX(k)" [attr.y]="axY + 16">{{ k }}</text>
          }
          <text class="ax-t" [attr.x]="G().ax0 - 6" [attr.y]="axY + 4">ts</text>
          @for (p of pins(); track p.who) {
            <circle class="pin" [attr.data-st]="p.st" [attr.cx]="p.x" [attr.cy]="axY" r="6" />
            <text class="pin-t" [attr.x]="p.x" [attr.y]="axY - 12">{{ p.label }}</text>
          }
          <g class="now" [style.transform]="tr(tsX(now()), axY)">
            <path d="M-5 -14 h10 l-5 7 z" />
            <line y1="-7" y2="7" />
            <text class="now-t" y="-19">{{ t().now }}</text>
          </g>

          <!-- R y quién lo tiene -->
          @for (l of links(); track l.who) {
            <line class="link" [attr.data-k]="l.k" [attr.x1]="l.x1" [attr.x2]="l.x2" [attr.y1]="cy" [attr.y2]="cy"
                  [attr.marker-end]="l.k === 'ask' ? 'url(#wd-ar-ask)' : null" />
          }
          <g class="res" [class.held]="cur().holder !== null" [attr.transform]="'translate(' + G().cx + ',' + cy + ')'">
            <rect [attr.x]="-G().rh" [attr.y]="-G().rh" [attr.width]="2 * G().rh" [attr.height]="2 * G().rh" rx="9" />
            <text y="9">R</text>
          </g>

          <!-- wound-wait: la vieja hiere a la joven -->
          @if (woundArc(); as d) {
            <path class="wound pop" [attr.d]="d" marker-end="url(#wd-ar-wound)" />
          }

          <!-- las dos transacciones -->
          @for (x of txs(); track x.who) {
            <g class="tx" [attr.data-st]="x.st" [attr.transform]="'translate(' + x.x + ',' + cy + ')'">
              <circle class="body" [attr.r]="G().r" />
              <text class="ts" y="5">ts {{ x.ts }}</text>
              @if (x.st === 'muere' || x.st === 'herida') {
                <g class="mark x" [attr.transform]="'translate(' + (G().r * 0.72) + ',' + (-G().r * 0.72) + ')'">
                  <g class="pop">
                    <circle r="9" />
                    <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" />
                  </g>
                </g>
              } @else if (x.st === 'espera') {
                <g class="mark hg" [attr.transform]="'translate(' + (G().r * 0.72) + ',' + (-G().r * 0.72) + ')'">
                  <g class="pop">
                    <circle r="9" />
                    <path d="M-4 -5 h8 l-8 10 h8 z" />
                  </g>
                </g>
              } @else if (x.restart) {
                <g class="mark rs" [attr.transform]="'translate(' + (G().r * 0.72) + ',' + (-G().r * 0.72) + ')'">
                  <g class="pop">
                    <circle r="9" />
                    <path d="M3.5 -2 A4.5 4.5 0 1 0 4 2.5 M3.5 -5.5 v3.5 h-3.5" />
                  </g>
                </g>
              }
              <text class="name" [attr.y]="G().r + 18">{{ x.who === 'old' ? t().txOld : t().txYoung }}</text>
              <text class="state" [attr.y]="G().r + 33">{{ t().labels[x.st] }}</text>
            </g>
          }

          <!-- comparación de timestamps y veredicto -->
          @if (cmp(); as c) {
            <g class="badge" [attr.data-v]="c.verdict" [attr.transform]="'translate(' + G().cx + ',' + badgeY + ')'">
              @for (txt of [c.text]; track txt) {
                <g class="pop">
                  <rect [attr.x]="-G().badgeW / 2" y="-13" [attr.width]="G().badgeW" height="26" rx="7" />
                  <text y="5">{{ txt }}</text>
                </g>
              }
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw hold"></i>{{ t().lgHold }}</span>
          <span><i class="sw ask"></i>{{ t().lgAsk }}</span>
          <span><i class="sw wnd"></i>{{ t().lgWound }}</span>
        </div>
      </div>

      <!-- las 4 combinaciones: tabla y selector a la vez -->
      <div class="cases">
        <div class="mx" role="group" [attr.aria-label]="t().combos">
          <span class="mh corner">{{ t().combos }}</span>
          <span class="mh">{{ t().oldAsks }}</span>
          <span class="mh">{{ t().youngAsks }}</span>
          @for (a of algos; track a) {
            <span class="mr">{{ a }}</span>
            @for (w of whos; track w) {
              <button type="button" class="cell" [attr.data-o]="outcomeOf(a, w)" [class.on]="isCell(a, w)"
                      [attr.aria-label]="a + ', ' + (w === 'old' ? t().oldAsks : t().youngAsks) + ': ' + cellText(a, w)"
                      [attr.aria-pressed]="isCell(a, w)" (click)="set(a, w)">
                <i class="ic"></i>{{ cellText(a, w) }}
              </button>
            }
          }
        </div>
        <div class="p-note" [innerHTML]="t().note"></div>
      </div>

      <app-step-footer [anim]="this" [total]="steps().length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }
    .axis { stroke: var(--w-line); stroke-width: 1.5; }
    .tick { stroke: var(--w-line); }
    .tick-t { fill: var(--st-idle); font: 600 10px Consolas, monospace; text-anchor: middle; }
    .ax-t { fill: var(--text-dim); font: 700 11px Consolas, monospace; text-anchor: end; }
    .pin { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 2; transition: fill 0.25s, stroke 0.25s; }
    .pin-t { fill: var(--text-dim); font-size: 11px; font-weight: 700; text-anchor: middle; }
    .now { transition: transform 0.6s ease; }
    .now path { fill: var(--text-dim); }
    .now line { stroke: var(--text-dim); stroke-width: 1.5; }
    .now-t { fill: var(--text-dim); font-size: 10px; font-weight: 700; text-anchor: middle; }

    .res rect { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1.5; transition: stroke 0.25s; }
    .res.held rect { stroke: #e6edf3; }
    .res text { fill: #e6edf3; font: 800 26px Consolas, monospace; text-anchor: middle; }

    .link { stroke-width: 4; stroke-linecap: round; }
    .link[data-k='hold'] { stroke: var(--st-act); }
    .link[data-k='got'] { stroke: var(--st-ok); }
    .link[data-k='broken'] { stroke: var(--st-dead); stroke-dasharray: 3 6; }
    .link[data-k='ask'] { stroke: var(--st-wait); stroke-width: 2.2; stroke-dasharray: 6 4; stroke-linecap: butt; }
    .wound { fill: none; stroke: var(--st-dead); stroke-width: 2.5; }

    .body { fill: var(--w-card); stroke: var(--st-idle); stroke-width: 1.5; transition: fill 0.25s, stroke 0.25s; }
    .tx[data-st='tiene'] .body, .pin[data-st='tiene'] { fill: var(--st-act-bg); stroke: var(--st-act); }
    .tx[data-st='pide'] .body, .tx[data-st='espera'] .body, .pin[data-st='pide'], .pin[data-st='espera'] { fill: var(--st-wait-bg); stroke: var(--st-wait); }
    .tx[data-st='pide'] .body, .tx[data-st='espera'] .body { stroke-dasharray: 5 3; }
    .tx[data-st='muere'] .body, .tx[data-st='herida'] .body, .pin[data-st='muere'], .pin[data-st='herida'] { fill: var(--st-dead-bg); stroke: var(--st-dead); }
    .tx[data-st='obtiene'] .body, .pin[data-st='obtiene'] { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .ts { fill: #e6edf3; font: 800 13px Consolas, monospace; text-anchor: middle; }
    .name { fill: var(--text); font-size: 12px; font-weight: 700; text-anchor: middle; }
    .state { fill: var(--text-dim); font-size: 11px; text-anchor: middle; }
    .tx[data-st='tiene'] .state { fill: var(--st-act-fg); }
    .tx[data-st='pide'] .state, .tx[data-st='espera'] .state { fill: var(--st-wait-fg); }
    .tx[data-st='muere'] .state, .tx[data-st='herida'] .state { fill: var(--st-dead-fg); }
    .tx[data-st='obtiene'] .state { fill: var(--st-ok-fg); }

    .mark path { fill: none; stroke-width: 1.6; stroke-linejoin: round; }
    .mark.x circle { fill: var(--st-dead-bg); stroke: var(--st-dead); }
    .mark.x path { stroke: var(--st-dead-fg); stroke-width: 1.8; }
    .mark.hg circle { fill: var(--st-wait-bg); stroke: var(--st-wait); }
    .mark.hg path { stroke: var(--st-wait-fg); stroke-width: 1.3; }
    .mark.rs circle { fill: var(--w-card); stroke: var(--st-idle); }
    .mark.rs path { stroke: #e6edf3; }

    .badge rect { fill: #0f141b; stroke: var(--st-idle-line); stroke-width: 1.5; }
    .badge text { fill: var(--text); font: 800 13px Consolas, monospace; text-anchor: middle; }
    .badge[data-v='wait'] rect { stroke: var(--st-wait); }
    .badge[data-v='wait'] text { fill: var(--st-wait-fg); }
    .badge[data-v='die'] rect, .badge[data-v='wound'] rect { stroke: var(--st-dead); }
    .badge[data-v='die'] text, .badge[data-v='wound'] text { fill: var(--st-dead-fg); }

    .pop { animation: wd-pop 0.3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes wd-pop { from { opacity: 0; transform: scale(0.6); } }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 20px; height: 0; border-top: 4px solid; border-radius: 2px; }
    .sw.hold { border-color: var(--st-act); }
    .sw.ask { border-top: 2px dashed var(--st-wait); }
    .sw.wnd { border-top: 2.5px solid var(--st-dead); }

    .cases { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; margin-top: 12px; }
    .mx { display: grid; grid-template-columns: auto 1fr 1fr; gap: 6px; flex: 1 1 360px; align-items: center; }
    .mh { font-size: 0.66rem; color: var(--st-idle); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 700; text-align: center; }
    .mh.corner { text-align: left; }
    .mr { font: 700 0.78rem Consolas, monospace; color: var(--text); padding-right: 4px; }
    .cell { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 8px 6px; border-radius: 8px; border: 1.5px solid var(--w-line);
      background: var(--w-card); color: var(--text-dim); font: inherit; font-size: 0.76rem; font-weight: 700; cursor: pointer; transition: border-color 0.2s, background 0.2s; }
    .cell:hover:not(.on) { border-color: var(--st-idle); color: var(--text); }
    .cell.on { border-color: #e6edf3; color: var(--text); background: #1b2330; }
    .ic { display: inline-block; flex-shrink: 0; width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid; font-style: normal; }
    .cell[data-o='wait'] .ic { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .cell[data-o='die'] .ic, .cell[data-o='wound'] .ic { border-color: var(--st-dead); background: var(--st-dead-bg); }
    .cell[data-o='wait'] { color: var(--st-wait-fg); }
    .cell[data-o='die'], .cell[data-o='wound'] { color: var(--st-dead-fg); }
    .p-note { flex: 1 1 220px; font-size: 0.8rem; line-height: 1.5; color: var(--text-dim); }
    .p-note strong { color: var(--text); }

    /* en el celular el SVG se achica bastante: textos más grandes */
    @media (max-width: 720px) {
      .tick-t, .now-t { font-size: 11px; }
      .pin-t, .ax-t, .state { font-size: 12px; }
      .name { font-size: 13px; }
      .badge text { font-size: 14px; }
      .cell { font-size: 0.72rem; padding: 8px 4px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .now, .body, .pin, .res rect, .cell { transition: none; }
      .pop { animation: none; }
    }
  `,
})
export class WaitdieDetail extends SteppedAnim implements OnDestroy {
  readonly ts = TS;
  readonly algo = signal<Algo>('wait-die');
  readonly who = signal<Who>('young');
  readonly t = injectText(ES, EN);

  readonly h = H;
  readonly cy = CY;
  readonly axY = AX_Y;
  readonly badgeY = BADGE_Y;
  readonly ticks = [0, 5, 10, 15];
  readonly algos: Algo[] = ['wait-die', 'wound-wait'];
  readonly whos: Who[] = ['old', 'young'];

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));

  readonly steps = computed(() => phases(this.algo(), this.who(), this.t()));

  constructor() {
    super();
    this.mq.addEventListener('change', this.onMq);
  }

  protected stepCount(): number {
    return this.steps().length;
  }
  protected override stepTravel(_i: number): number {
    return 450;
  }
  protected override stepDwell(_i: number): number {
    return 3800;
  }

  /** paso que se muestra: -1 antes de arrancar, el último al terminar */
  private readonly k = computed(() => (this.finished() ? this.steps().length - 1 : this.index()));

  readonly cur = computed<Phase>(() => this.steps()[Math.max(this.k(), 0)]);
  readonly res = computed(() => outcome(this.algo(), this.who()));

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  tsX(ts: number): number {
    const g = this.G();
    return g.ax0 + (ts / TS_MAX) * (g.ax1 - g.ax0);
  }

  /** la joven que murió se reinicia con su mismo timestamp, pero "ahora" ya avanzó */
  private readonly restarting = computed(() => this.res() === 'die' && this.k() === 3);
  readonly now = computed(() => (this.restarting() ? NOW_RESTART : NOW));

  private txX(w: Who): number {
    const g = this.G();
    return g.cx + (w === 'old' ? -1 : 1) * g.tx;
  }

  readonly txs = computed(() => {
    const c = this.cur();
    return (['old', 'young'] as Who[]).map((w) => ({
      who: w,
      x: this.txX(w),
      ts: TS[w],
      st: c[w],
      restart: w === this.who() && this.restarting(),
    }));
  });

  readonly pins = computed(() => {
    const c = this.cur();
    const t = this.t();
    return (['old', 'young'] as Who[]).map((w) => ({
      who: w,
      x: this.tsX(TS[w]),
      st: c[w],
      label: w === 'old' ? t.old : t.young,
    }));
  });

  /** línea de cada lado hacia R: la tiene (azul), la obtuvo (verde), la perdió (roja) o la pide (flecha) */
  readonly links = computed(() => {
    const g = this.G();
    const c = this.cur();
    const out: { who: Who; k: string; x1: number; x2: number }[] = [];
    for (const w of ['old', 'young'] as Who[]) {
      const s = w === 'old' ? -1 : 1;
      const x1 = this.txX(w) - s * (g.r + 4);
      const x2 = g.cx + s * (g.rh + 4);
      const st = c[w];
      if (st === 'tiene') out.push({ who: w, k: 'hold', x1, x2 });
      else if (st === 'obtiene') out.push({ who: w, k: 'got', x1, x2 });
      else if (st === 'herida') out.push({ who: w, k: 'broken', x1, x2 });
      else if (c.arrow && w === this.who()) out.push({ who: w, k: 'ask', x1, x2 });
    }
    return out;
  });

  /** wound-wait, cuando la vieja hiere: arco rojo por encima de R hacia la joven */
  readonly woundArc = computed(() => {
    if (this.res() !== 'wound' || this.k() !== 2) return null;
    const g = this.G();
    const x0 = this.txX('old');
    const x1 = this.txX('young');
    const y = CY - g.r - 2;
    return `M ${x0 + 6} ${y} Q ${g.cx} ${CY - 120} ${x1 - 8} ${y - 2}`;
  });

  /** desde que se pide: la comparación; desde el paso siguiente, también el veredicto */
  readonly cmp = computed(() => {
    const k = this.k();
    if (k < 1) return null;
    const w = this.who();
    const a = TS[w];
    const b = TS[w === 'old' ? 'young' : 'old'];
    const base = `${a} ${a < b ? '<' : '>'} ${b}`;
    if (k < 2) return { text: base, verdict: '' };
    const v = this.res();
    return { text: `${base} → ${v.toUpperCase()}`, verdict: v };
  });

  set(a: Algo, w: Who): void {
    this.algo.set(a);
    this.who.set(w);
    this.reset();
  }

  isCell(a: Algo, w: Who): boolean {
    return this.algo() === a && this.who() === w;
  }

  outcomeOf(a: Algo, w: Who): Outcome {
    return outcome(a, w);
  }

  cellText(a: Algo, w: Who): string {
    const t = this.t();
    const o = outcome(a, w);
    return o === 'wait' ? t.waits : o === 'die' ? t.youngDies : t.woundsYoung;
  }

  readonly statusMsg = computed(() => {
    const s = this.steps();
    if (this.finished()) return this.t().outro;
    const i = this.index();
    if (i < 0) return this.t().intro;
    return s[i].msg;
  });

  ngOnDestroy(): void {
    this.destroy();
    this.mq.removeEventListener('change', this.onMq);
  }
}
