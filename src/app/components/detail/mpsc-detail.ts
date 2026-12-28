import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Producer {
  id: number;
  alive: boolean;
  blocked: boolean; // canal acotado lleno
  t: number;
  dur: number;
  sent: number;
}

interface Item {
  /** número de mensaje (m1, m2, …) */
  n: number;
  from: number;
  /** cuándo se mandó (reloj del widget): los recién llegados entran animados por su cable */
  born: number;
}

const CAP = 3;
/** mensajes de cada productor por ronda: después dropea su Sender solo y el canal se cierra */
const QUOTA = 6;
/** cuánto dura la animación de un mensaje que entra al canal (ms) */
const SEND_MS = 650;

/* geometría del SVG: productores a la izquierda (cada uno con su tx), cables que se juntan
   en la boca del canal (un tubo horizontal, la cabeza a la derecha) y el consumidor con
   el único rx a la derecha; en el celular, todo más angosto */
interface Geo {
  W: number;
  H: number;
  px: number; // x de los productores
  pr: number; // radio de un productor
  pys: number[]; // y de cada productor
  bw: number; // ancho de los rótulos tx / rx
  cy: number; // y del canal y del consumidor
  ph: number; // alto del tubo
  x1: number; // x de la salida del canal
  iw: number; // lado de un mensaje
  pitch: number; // separación entre mensajes en el tubo
  slots: number; // lugares visibles del canal sin límite
  cx: number; // x del consumidor
  cr: number; // radio del consumidor
}
const WIDE: Geo = {
  W: 640, H: 284, px: 64, pr: 22, pys: [56, 142, 228], bw: 26, cy: 142, ph: 54,
  x1: 470, iw: 36, pitch: 44, slots: 5, cx: 566, cr: 38,
};
const NARROW: Geo = {
  W: 420, H: 284, px: 38, pr: 19, pys: [56, 142, 228], bw: 22, cy: 142, ph: 48,
  x1: 318, iw: 32, pitch: 38, slots: 4, cx: 378, cr: 33,
};
const NARROW_MQ = '(max-width: 720px)';

/** x del lugar k del canal (k = 0 es la cabeza: el próximo que recibe el consumidor) */
const slotX = (g: Geo, k: number) => g.x1 - 6 - g.iw / 2 - k * g.pitch;
/** dónde empieza el cable de un productor: a la derecha de su tx */
const wire0 = (g: Geo) => g.px + g.pr + g.bw;

const ES = {
  ...COMMON_ES,
  title: 'Canal mpsc: múltiples productores, un consumidor',
  caption:
    'Cada productor manda 6 mensajes y dropea su Sender. Click en uno para <strong>dropearlo</strong> antes. ¿Qué pasa cuando caen los tres?',
  diagram:
    'Tres productores, cada uno con su Sender (tx), conectados por cables que se juntan en la boca del canal. El canal es un tubo con la cabeza a la derecha, donde el consumidor, con el único Receiver (rx), saca los mensajes.',
  chanType: 'Tipo de canal',
  prodSpeed: 'velocidad productores',
  consSpeed: 'velocidad consumidor',
  dropAria: (n: number) => `Dropear el Sender de P${n}`,
  chanLabel: (bounded: boolean, n: number) =>
    bounded ? `sync_channel(${CAP}) · en cola ${n}/${CAP}` : `channel() · sin límite · en cola ${n}`,
  closed: 'cerrado',
  sentOf: (n: number) => `enviados ${n}/${QUOTA}`,
  consumer: 'Consumidor',
  received: 'recibidos',
  recvErr: 'recv() → Err',
  moveNote: 'Los mensajes <strong>se mueven</strong> al canal (ownership): el productor ya no los puede tocar.',
  lgMsg: 'mensaje en el canal',
  lgAct: 'produce / procesa',
  lgWant: 'bloqueado / esperando',
  lgDead: 'Sender dropeado',
  lgOk: 'terminó',
  errNote: 'todos los Senders fueron dropeados y el canal se vació: así se detecta el FIN sin ningún flag compartido.',
  logEmpty:
    'Tocá Reproducir. El <code>Sender</code> se clona (P1, P2, P3); el <code>Receiver</code> es único: por eso "mpsc". Después probá dropear productores de a uno.',
  cons: { ok: 'terminó', idle: 'en pausa', act: 'procesando', want: 'esperando' } as Record<string, string>,
  prod: { dead: 'dropeado', want: 'bloqueado', act: 'produciendo', idle: 'en pausa' } as Record<string, string>,
  setBounded: `Canal nuevo, acotado: <code>sync_channel(${CAP})</code>. Si está lleno, <code>send()</code> BLOQUEA al productor (backpressure).`,
  setUnbounded: 'Canal nuevo, sin límite: send() nunca bloquea… y la cola puede crecer sin control si el consumidor no da abasto.',
  dropLeft: (p: number, left: number) => `P${p} dropea su <code>Sender</code>. Quedan ${left}: el canal sigue abierto.`,
  dropLast: (p: number) =>
    `P${p} era el último: <strong>no quedan Senders</strong>. El consumidor va a drenar la cola y recv() devolverá Err.`,
  busySending: (p: number) =>
    `P${p} está bloqueado adentro de <code>send()</code>, que está usando su <code>Sender</code>: no lo puede dropear hasta que haya lugar.`,
  again: `Otra ronda: tres Senders nuevos, ${QUOTA} mensajes cada uno.`,
  full: (p: number) => `P${p} quiere mandar pero el canal está lleno → <code>send()</code> lo bloquea.`,
  quotaLeft: (p: number, left: number) => `P${p} mandó sus ${QUOTA} mensajes y su <code>Sender</code> se dropea. Quedan ${left}.`,
  quotaLast: (p: number) => `P${p} mandó sus ${QUOTA} mensajes y era el último <code>Sender</code>: el canal se cierra.`,
  gotErr: (n: number) =>
    `<code>rx.recv()</code> devolvió <code>Err</code>: canal cerrado y vacío. El consumidor procesó <strong>${n}</strong> mensajes y termina limpiamente.`,
  paused:
    '<span class="evlog-end"><strong>Se pausó solo</strong>: el canal quedó cerrado y vacío. Reproducir arranca otra ronda.</span>',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'mpsc channel: multiple producers, one consumer',
  caption:
    'Each producer sends 6 messages and drops its Sender. Click one to <strong>drop it</strong> earlier. What happens when all three are gone?',
  diagram:
    'Three producers, each with its Sender (tx), connected by wires that merge at the mouth of the channel. The channel is a tube with its head on the right, where the consumer, holding the only Receiver (rx), takes the messages out.',
  chanType: 'Channel type',
  prodSpeed: 'producer speed',
  consSpeed: 'consumer speed',
  dropAria: (n) => `Drop P${n}'s Sender`,
  chanLabel: (bounded, n) => (bounded ? `sync_channel(${CAP}) · queued ${n}/${CAP}` : `channel() · unbounded · queued ${n}`),
  closed: 'closed',
  sentOf: (n) => `sent ${n}/${QUOTA}`,
  consumer: 'Consumer',
  received: 'received',
  recvErr: 'recv() → Err',
  moveNote: 'Messages <strong>are moved</strong> into the channel (ownership): the producer can no longer touch them.',
  lgMsg: 'message in the channel',
  lgAct: 'producing / processing',
  lgWant: 'blocked / waiting',
  lgDead: 'Sender dropped',
  lgOk: 'finished',
  errNote: 'every Sender was dropped and the channel drained: that is how the END is detected without any shared flag.',
  logEmpty:
    'Press Play. The <code>Sender</code> is cloned (P1, P2, P3); the <code>Receiver</code> is unique, hence "mpsc". Then try dropping producers one by one.',
  cons: { ok: 'finished', idle: 'paused', act: 'processing', want: 'waiting' },
  prod: { dead: 'dropped', want: 'blocked', act: 'producing', idle: 'paused' },
  setBounded: `New bounded channel, <code>sync_channel(${CAP})</code>: when it is full, <code>send()</code> BLOCKS the producer (backpressure).`,
  setUnbounded: "New unbounded channel: send() never blocks… and the queue can grow out of control if the consumer can't keep up.",
  dropLeft: (p, left) => `P${p} drops its <code>Sender</code>. ${left} left, so the channel stays open.`,
  dropLast: (p) =>
    `P${p} was the last one: <strong>no Senders left</strong>. The consumer will drain the queue and recv() will return Err.`,
  busySending: (p) =>
    `P${p} is blocked inside <code>send()</code>, which is using its <code>Sender</code>: it can't drop it until there is room.`,
  again: `Another round: three new Senders, ${QUOTA} messages each.`,
  full: (p) => `P${p} wants to send but the channel is full → <code>send()</code> blocks it.`,
  quotaLeft: (p, left) => `P${p} sent its ${QUOTA} messages and its <code>Sender</code> is dropped. ${left} left.`,
  quotaLast: (p) => `P${p} sent its ${QUOTA} messages and was the last <code>Sender</code>: the channel closes.`,
  gotErr: (n) =>
    `<code>rx.recv()</code> returned <code>Err</code>: channel closed and empty. The consumer processed <strong>${n}</strong> messages and exits cleanly.`,
  paused:
    '<span class="evlog-end"><strong>It paused by itself</strong>: the channel ended up closed and empty. Play starts another round.</span>',
};

type Text = typeof ES;

/**
 * Canal mpsc: 3 productores clonan el Sender, un único Receiver consume.
 * Click en un productor lo "dropea"; cuando caen todos y se vacía el canal,
 * recv() devuelve Err y el consumidor termina. Toggle de canal acotado.
 */
@Component({
  selector: 'app-mpsc-detail',
  imports: [EventLog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="t().caption"></div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().chanType">
            <button type="button" [class.on]="!bounded()" [attr.aria-pressed]="!bounded()" (click)="bounded() && toggleBounded()">channel()</button>
            <button type="button" [class.on]="bounded()" [attr.aria-pressed]="bounded()" (click)="!bounded() && toggleBounded()">sync_channel({{ cap }})</button>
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

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + G().H" role="group" [attr.aria-label]="t().diagram">
          <!-- cables: cada Sender clonado llega a la misma boca del canal -->
          @for (p of producers(); track p.id) {
            <path class="wire" [attr.data-st]="prodCls(p)" [attr.d]="wirePath(p.id)" />
          }

          <!-- el canal: un tubo; acotado, solo entran 3 -->
          <g class="chan" [class.closed]="channelClosed()">
            <rect class="pipe" [attr.x]="entrance()" [attr.y]="G().cy - G().ph / 2" [attr.width]="G().x1 - entrance()"
                  [attr.height]="G().ph" rx="10" />
            <text class="chan-l" [attr.x]="(entrance() + G().x1) / 2" [attr.y]="G().cy - G().ph / 2 - 10">
              {{ t().chanLabel(bounded(), queue().length) }}
            </text>
            @if (bounded()) {
              @for (k of capSlots; track k) {
                <rect class="slot" [attr.x]="slotX(k) - G().iw / 2" [attr.y]="G().cy - G().iw / 2" [attr.width]="G().iw"
                      [attr.height]="G().iw" rx="7" />
              }
            }
            @if (channelClosed()) {
              <line class="cap" [attr.x1]="entrance()" [attr.y1]="G().cy - G().ph / 2 - 4" [attr.x2]="entrance()"
                    [attr.y2]="G().cy + G().ph / 2 + 4" />
              <text class="cap-l" [attr.x]="entrance()" [attr.y]="G().cy + G().ph / 2 + 18">{{ t().closed }}</text>
            }
            @if (overflow() > 0) {
              <text class="more" [attr.x]="slotX(G().slots - 1)" [attr.y]="G().cy + 4">+{{ overflow() }}</text>
            }
          </g>

          <!-- salida del canal hacia el rx del consumidor -->
          <line class="out" [attr.x1]="G().x1" [attr.y1]="G().cy" [attr.x2]="G().cx - G().cr - G().bw" [attr.y2]="G().cy" />

          <!-- productores: click = dropear su Sender -->
          @for (p of producers(); track p.id) {
            <g
              class="prod"
              [attr.data-st]="prodCls(p)"
              [attr.role]="p.alive ? 'button' : null"
              [attr.tabindex]="p.alive ? 0 : null"
              [attr.aria-disabled]="p.blocked ? 'true' : null"
              [attr.aria-label]="t().dropAria(p.id + 1)"
              (click)="dropProducer(p.id)"
              (keydown.enter)="dropProducer(p.id)"
              (keydown.space)="dropProducer(p.id); $event.preventDefault()"
            >
              <rect class="hit" x="0" [attr.y]="G().pys[p.id] - G().pr - 8" [attr.width]="wire0()" [attr.height]="2 * G().pr + 34" />
              <circle class="node" [attr.cx]="G().px" [attr.cy]="G().pys[p.id]" [attr.r]="G().pr" />
              @if (p.alive && !p.blocked && running()) {
                <circle
                  class="ring"
                  [attr.cx]="G().px"
                  [attr.cy]="G().pys[p.id]"
                  [attr.r]="G().pr + 4"
                  [attr.stroke-dasharray]="prodRingC()"
                  [attr.stroke-dashoffset]="prodRingC() * (1 - p.t / p.dur)"
                  [attr.transform]="'rotate(-90 ' + G().px + ' ' + G().pys[p.id] + ')'"
                />
              }
              <text class="p-name" [attr.x]="G().px" [attr.y]="G().pys[p.id] + 4">P{{ p.id + 1 }}</text>
              <!-- su Sender (tx): al dropearlo, queda tachado -->
              <g class="badge" [class.gone]="!p.alive">
                <rect [attr.x]="G().px + G().pr + 2" [attr.y]="G().pys[p.id] - 9" [attr.width]="G().bw - 4" height="18" rx="5" />
                <text [attr.x]="G().px + G().pr + G().bw / 2" [attr.y]="G().pys[p.id] + 4">tx</text>
                @if (!p.alive) {
                  <line [attr.x1]="G().px + G().pr + 2" [attr.y1]="G().pys[p.id] + 9" [attr.x2]="G().px + G().pr + G().bw - 2"
                        [attr.y2]="G().pys[p.id] - 9" />
                }
              </g>
              <text class="p-st" [attr.x]="G().px" [attr.y]="G().pys[p.id] + G().pr + 13">{{ prodLabel(p) }}</text>
              <text class="p-sent" [attr.x]="G().px" [attr.y]="G().pys[p.id] + G().pr + 25">{{ t().sentOf(p.sent) }}</text>
            </g>
          }

          <!-- consumidor, con el único Receiver (rx) -->
          <g class="cons" [attr.data-st]="consCls()">
            <g class="badge">
              <rect [attr.x]="G().cx - G().cr - G().bw" [attr.y]="G().cy - 9" [attr.width]="G().bw - 4" height="18" rx="5" />
              <text [attr.x]="G().cx - G().cr - G().bw / 2 - 2" [attr.y]="G().cy + 4">rx</text>
            </g>
            <circle class="node" [attr.cx]="G().cx" [attr.cy]="G().cy" [attr.r]="G().cr" />
            @if (processing()) {
              <circle
                class="ring"
                [attr.cx]="G().cx"
                [attr.cy]="G().cy"
                [attr.r]="G().cr + 5"
                [attr.stroke-dasharray]="consRingC()"
                [attr.stroke-dashoffset]="consRingC() * (1 - consT() / consDur())"
                [attr.transform]="'rotate(-90 ' + G().cx + ' ' + G().cy + ')'"
              />
            }
            <text class="c-st" [attr.x]="G().cx" [attr.y]="processing() ? G().cy - G().cr * 0.48 : G().cy + 3.5">{{ consLabel() }}</text>
            <text class="c-name" [attr.x]="G().cx" [attr.y]="G().cy + G().cr + 20">{{ t().consumer }}</text>
            <text class="c-sub" [attr.x]="G().cx" [attr.y]="G().cy + G().cr + 36">
              @if (consumerDone()) { {{ t().recvErr }} } @else { {{ t().received }}: <tspan class="v">{{ received() }}</tspan> }
            </text>
          </g>

          <!-- los mensajes: entran por su cable, avanzan por el tubo y pasan al consumidor -->
          @for (m of tokens(); track m.n) {
            <g
              class="tok"
              [class.enter]="m.enter"
              [attr.data-k]="m.kind"
              [style.transform]="tr(m.x, m.y)"
              [style.--x0]="m.x0 + 'px'"
              [style.--y0]="m.y0 + 'px'"
              [style.--ax]="m.ax + 'px'"
              [style.--ay]="m.ay + 'px'"
              [style.--bx]="m.bx + 'px'"
              [style.--by]="m.by + 'px'"
              [style.--x1]="m.x1 + 'px'"
            >
              <rect [attr.x]="-G().iw / 2" [attr.y]="-G().iw / 2" [attr.width]="G().iw" [attr.height]="G().iw" rx="7" />
              <text class="tn" y="-1">m{{ m.n }}</text>
              <text class="tf" y="11">P{{ m.from + 1 }}</text>
            </g>
          }
        </svg>

        <div class="lg">
          <span><i class="sw sq"></i>{{ t().lgMsg }}</span>
          <span><i class="sw act"></i>{{ t().lgAct }}</span>
          <span><i class="sw want"></i>{{ t().lgWant }}</span>
          <span><i class="sw dead"></i>{{ t().lgDead }}</span>
          <span><i class="sw ok"></i>{{ t().lgOk }}</span>
        </div>
        <div class="note" [innerHTML]="t().moveNote"></div>
      </div>

      @if (consumerDone()) {
        <div class="err-box">
          <code>rx.recv()</code> → <code>Err(RecvError)</code>: <span>{{ t().errNote }}</span>
        </div>
      }

      <app-event-log [entries]="events()" [done]="consumerDone()">
        <span empty [innerHTML]="t().logEmpty"></span>
      </app-event-log>
    </div>
  `,
  styles: `
    .sliders { display: flex; gap: 22px; flex-wrap: wrap; margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.8rem; color: var(--text-dim); }
    .sliders input { accent-color: var(--st-act); width: 140px; }

    svg { display: block; width: 100%; height: auto; }

    .wire { fill: none; stroke: var(--st-idle-line); stroke-width: 2; transition: stroke 0.2s, opacity 0.2s; }
    .wire[data-st='act'] { stroke: #3a5a8c; }
    .wire[data-st='want'] { stroke: var(--st-wait); stroke-dasharray: 5 4; }
    .wire[data-st='dead'] { stroke-dasharray: 3 5; opacity: 0.45; }

    .pipe { fill: #0f141b; stroke: var(--st-idle-line); stroke-width: 2; }
    .chan.closed .pipe { stroke: var(--st-dead); stroke-dasharray: 6 4; }
    .chan-l { fill: var(--st-idle); font: 700 10px Consolas, monospace; text-anchor: middle; }
    .slot { fill: none; stroke: var(--st-idle); stroke-width: 1.2; stroke-dasharray: 4 3; opacity: 0.55; }
    .cap { stroke: var(--st-dead); stroke-width: 4; stroke-linecap: round; }
    .cap-l { fill: var(--st-dead-fg); font-size: 10px; font-weight: 800; text-anchor: middle; text-transform: uppercase; letter-spacing: 0.06em; }
    .more { fill: var(--text-dim); font: 700 12px Consolas, monospace; text-anchor: middle; }
    .out { stroke: var(--st-idle-line); stroke-width: 2; }

    .prod[role='button'] { cursor: pointer; outline: none; }
    .hit { fill: transparent; }
    .node { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 2; transition: fill 0.2s, stroke 0.2s; }
    [data-st='act'] > .node { fill: var(--st-act-bg); stroke: var(--st-act); }
    [data-st='want'] > .node { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 5 3; }
    [data-st='dead'] > .node { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-dasharray: 4 3; opacity: 0.7; }
    [data-st='ok'] > .node { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .prod[role='button']:hover > .node, .prod[role='button']:focus-visible > .node { stroke: var(--st-dead); stroke-dasharray: none; }
    .ring { fill: none; stroke: var(--st-act); stroke-width: 3; stroke-linecap: round; }

    .p-name { fill: #e6edf3; font-size: 12px; font-weight: 800; text-anchor: middle; }
    .p-st, .c-st { fill: var(--st-idle); font-size: 9.5px; font-weight: 700; text-anchor: middle; }
    [data-st='act'] > .p-st, [data-st='act'] > .c-st { fill: var(--st-act-fg); }
    [data-st='want'] > .p-st, [data-st='want'] > .c-st { fill: var(--st-wait-fg); }
    [data-st='dead'] > .p-st { fill: var(--st-dead-fg); }
    [data-st='ok'] > .c-st { fill: var(--st-ok-fg); }
    .p-sent { fill: var(--text-dim); font: 9.5px Consolas, monospace; text-anchor: middle; }
    .c-name { fill: var(--text); font-size: 13px; font-weight: 800; text-anchor: middle; }
    .c-sub { fill: var(--text-dim); font: 10.5px Consolas, monospace; text-anchor: middle; }
    .c-sub .v { fill: var(--text); font-weight: 700; }
    [data-st='ok'] > .c-sub { fill: var(--st-ok-fg); }

    .badge rect { fill: #0d1117; stroke: var(--st-idle); stroke-width: 1.2; }
    .badge text { fill: var(--text); font: 700 10px Consolas, monospace; text-anchor: middle; }
    .badge.gone rect { stroke: var(--st-dead); opacity: 0.6; }
    .badge.gone text { fill: var(--st-dead-fg); opacity: 0.6; }
    .badge line { stroke: var(--st-dead); stroke-width: 2; stroke-linecap: round; }

    .tok { pointer-events: none; transition: transform 0.35s ease; }
    .tok.enter { animation: mp-send 0.65s linear; }
    @keyframes mp-send {
      0% { translate: var(--x0) var(--y0); }
      20% { translate: var(--ax) var(--ay); }
      40% { translate: var(--bx) var(--by); }
      60% { translate: var(--x1) 0px; }
      100% { translate: 0px 0px; }
    }
    .tok rect { fill: var(--w-card); stroke: #e6edf3; stroke-width: 1.5; }
    .tok .tn { fill: #e6edf3; font: 700 11px Consolas, monospace; text-anchor: middle; }
    .tok .tf { fill: var(--st-idle); font: 9px Consolas, monospace; text-anchor: middle; }
    .tok[data-k='proc'] rect { fill: var(--st-act-bg); stroke: var(--st-act); }
    .tok[data-k='proc'] .tn { fill: var(--st-act-fg); }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.sq { border-radius: 3px; border-color: #e6edf3; background: var(--w-card); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.want { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .sw.dead { border-color: var(--st-dead); border-style: dashed; background: var(--st-dead-bg); }
    .sw.ok { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .note { margin-top: 6px; font-size: 0.74rem; color: var(--st-idle); text-align: center; }
    .note strong { color: var(--text-dim); }

    .err-box { margin-top: 10px; background: var(--st-ok-bg); border: 1px solid var(--st-ok); border-radius: 9px; padding: 8px 12px; font-size: 0.8rem; line-height: 1.5; color: var(--text-dim); }

    @media (max-width: 720px) {
      .p-name { font-size: 13px; }
      .p-st { font-size: 10px; }
      .c-st { font-size: 8.5px; }
      .p-sent, .chan-l { font-size: 10.5px; }
      .c-sub { font-size: 11.5px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tok, .node, .wire { transition: none; }
      .tok.enter { animation: none; }
    }
  `,
})
export class MpscDetail implements OnDestroy {
  readonly cap = CAP;
  readonly capSlots = Array.from({ length: CAP }, (_, k) => k);

  readonly running = signal(false);
  readonly bounded = signal(false);
  readonly prodSpeed = signal(5);
  readonly consSpeed = signal(7);
  readonly producers = signal<Producer[]>(this.fresh());
  readonly queue = signal<Item[]>([]);
  readonly processing = signal<Item | null>(null);
  readonly consT = signal(0);
  readonly consDur = signal(1);
  readonly received = signal(0);
  readonly consumerDone = signal(false);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly wire0 = computed(() => wire0(this.G()));
  /** boca del canal: acotado, el tubo solo tiene lugar para CAP mensajes */
  readonly entrance = computed(() => {
    const g = this.G();
    return this.bounded() ? slotX(g, CAP - 1) - g.iw / 2 - 12 : slotX(g, g.slots - 1) - g.iw / 2 - 12;
  });
  readonly prodRingC = computed(() => 2 * Math.PI * (this.G().pr + 4));
  readonly consRingC = computed(() => 2 * Math.PI * (this.G().cr + 5));

  readonly channelClosed = computed(() => this.producers().every((p) => !p.alive));
  readonly consCls = computed(() =>
    this.consumerDone() ? 'ok' : !this.running() ? 'idle' : this.processing() ? 'act' : 'want',
  );
  readonly consLabel = computed(() => this.t().cons[this.consCls()]);

  /** mensajes que no entran en el tubo sin límite (se muestran como "+k" al final) */
  readonly overflow = computed(() => {
    const q = this.queue().length;
    const max = this.G().slots;
    return !this.bounded() && q > max ? q - (max - 1) : 0;
  });

  /** los mensajes que se ven: los de la cola en su lugar del tubo y el que procesa el consumidor */
  readonly tokens = computed(() => {
    const g = this.G();
    const q = this.queue();
    const entr = this.entrance();
    const shown = this.overflow() > 0 ? g.slots - 1 : q.length;
    const out = q.slice(0, shown).map((it, k) => {
      const x = slotX(g, k);
      // recién mandado: entra animado desde el tx de su productor, por su cable hasta la boca del canal
      const a = this.onWire(it.from, 1 / 3);
      const b = this.onWire(it.from, 2 / 3);
      return {
        n: it.n,
        from: it.from,
        x,
        y: g.cy,
        kind: 'q',
        enter: this.clock - it.born < this.sendMs,
        x0: wire0(g) - x,
        y0: g.pys[it.from] - g.cy,
        ax: a.x - x,
        ay: a.y - g.cy,
        bx: b.x - x,
        by: b.y - g.cy,
        x1: entr - x,
      };
    });
    const p = this.processing();
    if (p) {
      out.push({ n: p.n, from: p.from, x: g.cx, y: g.cy + 7, kind: 'proc', enter: false, x0: 0, y0: 0, ax: 0, ay: 0, bx: 0, by: 0, x1: 0 });
    }
    return out;
  });

  prodCls(p: Producer): string {
    return !p.alive ? 'dead' : p.blocked ? 'want' : this.running() ? 'act' : 'idle';
  }
  prodLabel(p: Producer): string {
    return this.t().prod[this.prodCls(p)];
  }

  private rafId = 0;
  private lastTs = 0;
  private seq = 0;
  private clock = 0;
  /** con movimiento reducido, los mensajes llegan al canal sin animación */
  private readonly sendMs = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SEND_MS;

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  slotX(k: number): number {
    return slotX(this.G(), k);
  }

  /** puntos de control del cable de un productor: sale de su tx y entra horizontal a la boca del canal */
  private wireCtl(id: number): number[][] {
    const g = this.G();
    const x0 = wire0(g);
    const y0 = g.pys[id];
    const x1 = this.entrance();
    const dx = x1 - x0;
    return [[x0, y0], [x0 + dx * 0.5, y0], [x1 - dx * 0.45, g.cy], [x1, g.cy]];
  }

  wirePath(id: number): string {
    const [p0, c1, c2, p3] = this.wireCtl(id);
    return `M${p0[0]} ${p0[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p3[0]} ${p3[1]}`;
  }

  /** punto del cable en u ∈ [0, 1] (bezier cúbica) */
  private onWire(id: number, u: number): { x: number; y: number } {
    const [p0, c1, c2, p3] = this.wireCtl(id);
    const v = 1 - u;
    const f = (i: number) => v * v * v * p0[i] + 3 * v * v * u * c1[i] + 3 * v * u * u * c2[i] + u * u * u * p3[i];
    return { x: f(0), y: f(1) };
  }

  private fresh(): Producer[] {
    return [0, 1, 2].map((id) => ({
      id,
      alive: true,
      blocked: false,
      t: 0,
      dur: this.prodDur(),
      sent: 0,
    }));
  }

  private prodDur(): number {
    return 2600 - this.prodSpeed() * 210 + Math.random() * 500;
  }
  private procDur(): number {
    return 1300 - this.consSpeed() * 100 + Math.random() * 200;
  }

  setProdSpeed(ev: Event): void {
    this.prodSpeed.set(+(ev.target as HTMLInputElement).value);
  }
  setConsSpeed(ev: Event): void {
    this.consSpeed.set(+(ev.target as HTMLInputElement).value);
  }

  /** la capacidad se elige al crear el canal: cambiar de tipo es empezar de nuevo con otro */
  toggleBounded(): void {
    this.bounded.update((v) => !v);
    this.newChannel();
    const b = this.bounded();
    this.logEv((t) => (b ? t.setBounded : t.setUnbounded));
  }

  dropProducer(id: number): void {
    const ps = this.producers().map((p) => ({ ...p }));
    if (!ps[id].alive) return;
    if (ps[id].blocked) {
      this.logEv((t) => t.busySending(id + 1));
      return;
    }
    ps[id].alive = false;
    this.producers.set(ps);
    const left = ps.filter((p) => p.alive).length;
    this.logEv((t) => (left > 0 ? t.dropLeft(id + 1, left) : t.dropLast(id + 1)));
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // la ronda anterior terminó (canal cerrado y vacío): tres Senders nuevos
      if (this.consumerDone()) {
        this.newChannel();
        this.logEv((t) => t.again);
      }
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private newChannel(): void {
    this.producers.set(this.fresh());
    this.queue.set([]);
    this.processing.set(null);
    this.consT.set(0);
    this.received.set(0);
    this.consumerDone.set(false);
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.clock += dt;

    // productores
    const ps = this.producers().map((p) => ({ ...p }));
    for (const p of ps) {
      if (!p.alive) continue;
      const full = this.bounded() && this.queue().length >= CAP;
      if (p.t >= p.dur) {
        if (full) {
          if (!p.blocked) {
            p.blocked = true;
            const n = p.id + 1;
            this.logEv((t) => t.full(n));
          }
        } else {
          const item: Item = { n: ++this.seq, from: p.id, born: this.clock };
          this.queue.update((q) => [...q, item]);
          p.sent++;
          p.blocked = false;
          p.t = 0;
          p.dur = this.prodDur();
          if (p.sent >= QUOTA) {
            // terminó lo suyo: el Sender sale de scope y se dropea solo
            p.alive = false;
            const left = ps.filter((x) => x.alive).length;
            const n = p.id + 1;
            this.logEv((t) => (left > 0 ? t.quotaLeft(n, left) : t.quotaLast(n)));
          }
        }
      } else {
        p.t += dt;
      }
    }
    this.producers.set(ps);

    // consumidor
    if (!this.consumerDone()) {
      if (this.processing()) {
        this.consT.update((t) => t + dt);
        if (this.consT() >= this.consDur()) {
          this.received.update((r) => r + 1);
          this.processing.set(null);
        }
      }
      if (!this.processing()) {
        const q = this.queue();
        if (q.length > 0 && this.clock - q[0].born >= this.sendMs) {
          this.processing.set(q[0]);
          this.queue.set(q.slice(1));
          this.consT.set(0);
          this.consDur.set(this.procDur());
        } else if (q.length === 0 && this.channelClosed()) {
          this.consumerDone.set(true);
          this.running.set(false);
          const n = this.received();
          this.logEv((t) => t.gotErr(n));
          this.logEv((t) => t.paused);
          return;
        }
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(f: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), f]);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.producers.set(this.fresh());
    this.queue.set([]);
    this.processing.set(null);
    this.consT.set(0);
    this.received.set(0);
    this.consumerDone.set(false);
    this.log.set([]);
    this.seq = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
