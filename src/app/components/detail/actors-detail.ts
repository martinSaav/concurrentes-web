import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Msg {
  /** número de mensaje (m1, m2, …) */
  n: number;
  /** quién lo mandó: vos (un click), la red (tráfico automático) o el id de otro actor */
  from: 'you' | 'net' | number;
}

interface Actor {
  id: number;
  mailbox: Msg[];
  processing: Msg | null;
  t: number;
  dur: number;
  processed: number; // estado interno: muta SIN locks
}

/** un mensaje en viaje hacia el mailbox de `to` (send es asincrónico: el que manda sigue) */
interface Flight {
  id: number;
  msg: Msg;
  to: number;
  t: number;
  dur: number;
}

/** "+1" que sube del estado interno cuando un actor termina un mensaje */
interface Pop {
  id: number;
  actor: number;
  born: number;
}

/** mensajes que entran "de la red" por ronda en tráfico automático */
const AUTO_MSGS = 10;
/** lugares visibles del mailbox; si hay más, el de arriba muestra "+k" */
const SLOTS = 5;
const FLY_IN_MS = 500; // de afuera (vos o la red) al mailbox
const FLY_MS = 1000; // de un actor al mailbox de otro
const POP_MS = 1100;

/* geometría del SVG: tres columnas, cada una con su mailbox (un tubo abierto
   arriba, la cabeza de la cola abajo) que desemboca en el actor (un círculo) */
interface Geo {
  W: number;
  H: number;
  cols: number[]; // x de cada actor
  tw: number; // medio ancho del tubo
  pw: number; // ancho de un mensaje
  ph: number; // alto de un mensaje
  pitch: number; // separación entre lugares del mailbox
  mouth: number; // y de la boca del tubo
  r: number; // radio del actor
  cy: number; // y del centro del actor
}
const WIDE: Geo = { W: 640, H: 338, cols: [110, 320, 530], tw: 30, pw: 40, ph: 20, pitch: 28, mouth: 50, r: 38, cy: 252 };
const NARROW: Geo = { W: 420, H: 322, cols: [72, 210, 348], tw: 24, pw: 36, ph: 18, pitch: 26, mouth: 50, r: 34, cy: 238 };
const NARROW_MQ = '(max-width: 720px)';

const tubeBottom = (g: Geo) => g.mouth + SLOTS * g.pitch + 8;
/** centro del lugar k del mailbox (k = 0 es la cabeza: el próximo en procesarse) */
const slotY = (g: Geo, k: number) => tubeBottom(g) - 4 - g.ph / 2 - k * g.pitch;
/** donde termina un vuelo: justo arriba de la boca del tubo */
const landY = (g: Geo) => g.mouth - g.ph / 2 - 2;

interface Pt {
  x: number;
  y: number;
}
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
function bezier([a, b, c, d]: Pt[], p: number): Pt {
  const q = 1 - p;
  return {
    x: q * q * q * a.x + 3 * q * q * p * b.x + 3 * q * p * p * c.x + p * p * p * d.x,
    y: q * q * q * a.y + 3 * q * q * p * b.y + 3 * q * p * p * c.y + p * p * p * d.y,
  };
}

const ES = {
  ...COMMON_ES,
  title: 'Actores: mailbox + procesamiento secuencial',
  caption:
    'Click en un actor para mandarle un mensaje: cae en su mailbox, una cola FIFO, y el actor los procesa de a uno. Al procesar, a veces le escribe a otro actor. Cuando todo se vacía, se pausa solo.',
  diagram:
    'Tres actores, cada uno con su mailbox: un tubo que desemboca en el actor, con el próximo mensaje abajo. Los mensajes viajan de un actor a otro y caen en el mailbox del destinatario.',
  source: 'Origen de los mensajes',
  onlyClicks: 'Solo tus clicks',
  autoTraffic: 'Tráfico automático',
  names: ['Contador', 'Logger', 'Notificador'],
  you: 'vos',
  net: 'red',
  sendTo: (name: string) => `Mandarle un mensaje a ${name}`,
  mailbox: 'mailbox',
  counter: 'contador',
  busy: 'procesando',
  queued: 'en cola',
  idle: 'inactivo',
  lgMail: 'en el mailbox, esperando',
  lgProc: 'procesando, de a uno',
  lgFly: 'en viaje: send no espera',
  lgIdle: 'inactivo',
  lgState: 'estado interno, sin lock',
  invariant: `<strong>El invariante clave:</strong> cada actor procesa <strong>un mensaje a la vez</strong>, así que
    su estado interno jamás lo tocan dos "manos" a la vez, aunque le lleguen 100 mensajes juntos.
    La exclusión mutua no viene de un lock: viene de la <strong>secuencialidad del mailbox</strong>.`,
  logEmpty:
    'Tocá Reproducir y clickeá actores para cargarles el mailbox. Pasá a tráfico automático para ver actores mandándose mensajes entre ellos.',
  youSent: (n: number, name: string) =>
    `Mensaje tuyo <code>m${n}</code> al mailbox de <strong>${name}</strong> (send es asincrónico: no espera respuesta).`,
  newRound: (k: number) => `Otra ronda: entran ${k} mensajes de la red.`,
  nothingToRun: 'Los mailboxes están vacíos: click en un actor para mandarle un mensaje.',
  forwarded: (n: number, from: string, to: string) =>
    `<code>m${n}</code>: <strong>${from}</strong> → mailbox de <strong>${to}</strong> (los actores colaboran mandándose mensajes).`,
  paused: (total: number, auto: boolean) =>
    `<span class="evlog-end"><strong>Se pausó solo</strong>: los mailboxes quedaron vacíos (${total} mensajes procesados). ` +
    (auto ? 'Reproducir manda otra tanda.' : 'Click en un actor para mandarle otro.') +
    '</span>',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Actors: mailbox + sequential processing',
  caption:
    'Click an actor to send it a message: it lands in its mailbox, a FIFO queue, and the actor processes them one at a time. While processing, it sometimes writes to another actor. When everything is empty, it pauses by itself.',
  diagram:
    "Three actors, each with its mailbox: a tube that feeds into the actor, with the next message at the bottom. Messages travel from one actor to another and drop into the recipient's mailbox.",
  source: 'Message source',
  onlyClicks: 'Only your clicks',
  autoTraffic: 'Automatic traffic',
  names: ['Counter', 'Logger', 'Notifier'],
  you: 'you',
  net: 'network',
  sendTo: (name) => `Send a message to ${name}`,
  mailbox: 'mailbox',
  counter: 'counter',
  busy: 'processing',
  queued: 'queued',
  idle: 'idle',
  lgMail: 'in the mailbox, waiting',
  lgProc: 'processing, one at a time',
  lgFly: "in flight: send doesn't wait",
  lgIdle: 'idle',
  lgState: 'internal state, no lock',
  invariant: `<strong>The key invariant:</strong> each actor processes <strong>one message at a time</strong>, so
    its internal state is never touched by two "hands" at once, even if 100 messages arrive together.
    Mutual exclusion doesn't come from a lock: it comes from the <strong>mailbox being sequential</strong>.`,
  logEmpty:
    'Press Play and click actors to fill their mailboxes. Switch to automatic traffic to see actors sending messages to each other.',
  youSent: (n, name) =>
    `Your message <code>m${n}</code> to <strong>${name}</strong>'s mailbox (send is asynchronous: it doesn't wait for a reply).`,
  newRound: (k) => `Another round: ${k} messages come in from the network.`,
  nothingToRun: 'The mailboxes are empty: click an actor to send it a message.',
  forwarded: (n, from, to) =>
    `<code>m${n}</code>: <strong>${from}</strong> → <strong>${to}</strong>'s mailbox (actors cooperate by sending each other messages).`,
  paused: (total, auto) =>
    `<span class="evlog-end"><strong>Paused by itself</strong>: the mailboxes are empty (${total} messages processed). ` +
    (auto ? 'Play sends another batch.' : 'Click an actor to send it another one.') +
    '</span>',
};

type Text = typeof ES;

/**
 * Modelo de actores: 3 actores con mailbox. Cada actor procesa DE A UN
 * mensaje y puede mandar mensajes a otros al procesar. Click en un actor
 * para mandarle un mensaje. Sin locks: la exclusión sale de la secuencialidad.
 * Los mensajes viajan (send no espera) y caen en el mailbox del destinatario.
 */
@Component({
  selector: 'app-actors-detail',
  imports: [EventLog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().source">
            <button type="button" [class.on]="!auto()" [attr.aria-pressed]="!auto()" (click)="auto() && toggleAuto()">{{ t().onlyClicks }}</button>
            <button type="button" [class.on]="auto()" [attr.aria-pressed]="auto()" (click)="!auto() && toggleAuto()">{{ t().autoTraffic }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="stage">
        <svg [attr.viewBox]="'0 0 ' + G().W + ' ' + G().H" role="group" [attr.aria-label]="t().diagram">
          <defs>
            <marker id="act-ar" orient="auto" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="6" refY="4">
              <path d="M0 0 L8 4 L0 8 Z" />
            </marker>
          </defs>

          <!-- cada actor: su mailbox (tubo) arriba y el actor abajo; toda la columna es el botón -->
          @for (a of actors(); track a.id) {
            <g
              class="col"
              [attr.data-st]="stateCls(a)"
              role="button"
              tabindex="0"
              [attr.aria-label]="t().sendTo(t().names[a.id])"
              (click)="inject(a.id, 'you')"
              (keydown.enter)="inject(a.id, 'you')"
              (keydown.space)="inject(a.id, 'you'); $event.preventDefault()"
            >
              <rect class="hit" [attr.x]="G().cols[a.id] - colHalf()" y="0" [attr.width]="2 * colHalf()" [attr.height]="G().H" />
              <path class="tube" [attr.d]="tubePath(a.id)" />
              <text class="mb-l" [attr.transform]="mbLabelAt(a.id)">{{ t().mailbox }} ({{ a.mailbox.length }})</text>
              <line class="neck" [attr.x1]="G().cols[a.id]" [attr.y1]="tubeEnd() + 2" [attr.x2]="G().cols[a.id]"
                    [attr.y2]="G().cy - G().r - 4" marker-end="url(#act-ar)" />
              <circle class="node" [attr.cx]="G().cols[a.id]" [attr.cy]="G().cy" [attr.r]="G().r" />
              @if (a.processing) {
                <circle
                  class="ring"
                  [attr.cx]="G().cols[a.id]"
                  [attr.cy]="G().cy"
                  [attr.r]="G().r + 5"
                  [attr.stroke-dasharray]="ringC()"
                  [attr.stroke-dashoffset]="ringC() * (1 - a.t / a.dur)"
                  [attr.transform]="'rotate(-90 ' + G().cols[a.id] + ' ' + G().cy + ')'"
                />
              }
              <text class="st-t" [attr.x]="G().cols[a.id]" [attr.y]="a.processing ? G().cy - G().r * 0.4 : G().cy + 3.5">
                {{ stateLabel(a) }}
              </text>
              <text class="a-name" [attr.x]="G().cols[a.id]" [attr.y]="G().cy + G().r + 20">{{ t().names[a.id] }}</text>
              <text class="a-state" [attr.x]="G().cols[a.id]" [attr.y]="G().cy + G().r + 37">
                {{ t().counter }} = <tspan class="v">{{ a.processed }}</tspan>
              </text>
              @if (overflow()[a.id] > 0) {
                <text class="more" [attr.x]="G().cols[a.id]" [attr.y]="topSlotY() + 4">+{{ overflow()[a.id] }}</text>
              }
            </g>
          }

          <!-- recorrido de los mensajes entre actores -->
          @for (f of flyView(); track f.id) {
            @if (f.path) {
              <path class="trail" [attr.d]="f.path" />
            }
          }

          <!-- mensajes en los mailboxes y el que se está procesando (se deslizan al avanzar la cola) -->
          @for (m of tokens(); track m.n) {
            <g class="tok" [attr.data-k]="m.kind" [style.transform]="tr(m.x, m.y)" [style.--drop]="m.drop + 'px'">
              <rect [attr.x]="-G().pw / 2" [attr.y]="-G().ph / 2" [attr.width]="G().pw" [attr.height]="G().ph" rx="6" />
              <text y="3.5">m{{ m.n }}</text>
            </g>
          }

          <!-- mensajes en viaje -->
          @for (f of flyView(); track f.id) {
            <g class="fly" [style.transform]="tr(f.x, f.y)">
              <rect [attr.x]="-G().pw / 2" [attr.y]="-G().ph / 2" [attr.width]="G().pw" [attr.height]="G().ph" rx="6" />
              <text y="3.5">m{{ f.n }}</text>
              @if (f.label) {
                <text class="src" [attr.x]="G().pw / 2 + 6" y="3.5">{{ f.label }}</text>
              }
            </g>
          }

          @for (p of pops(); track p.id) {
            <text class="pop" [attr.x]="G().cols[p.actor] + G().r + 9" [attr.y]="G().cy + 5">+1</text>
          }
        </svg>

        <div class="lg">
          <span><i class="sw pill wait"></i>{{ t().lgMail }}</span>
          <span><i class="sw act"></i>{{ t().lgProc }}</span>
          <span><i class="sw pill fly"></i>{{ t().lgFly }}</span>
          <span><i class="sw idle"></i>{{ t().lgIdle }}</span>
          <span><code class="sw-st">{{ t().counter }} = n</code>{{ t().lgState }}</span>
        </div>
      </div>

      <div class="invariant" [innerHTML]="t().invariant"></div>

      <app-event-log [entries]="events()">
        <span empty>{{ t().logEmpty }}</span>
      </app-event-log>
    </div>
  `,
  styles: `
    svg { display: block; width: 100%; height: auto; }

    .col { cursor: pointer; outline: none; }
    .hit { fill: transparent; }
    .tube { fill: #0f141b; stroke: var(--w-line); stroke-width: 1.5; }
    .col[data-st='want'] .tube, .col[data-st='act'] .tube { stroke: var(--st-idle-line); }
    .mb-l { fill: var(--st-idle); font-size: 8.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; text-anchor: middle; }
    .neck { stroke: var(--st-idle-line); stroke-width: 1.5; }
    #act-ar path { fill: var(--st-idle-line); }

    .node { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 2; transition: fill 0.2s, stroke 0.2s; }
    .col[data-st='act'] .node { fill: var(--st-act-bg); stroke: var(--st-act); }
    .col[data-st='want'] .node { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 5 3; }
    .col:hover .node, .col:focus-visible .node { stroke: #e6edf3; }
    .ring { fill: none; stroke: var(--st-act); stroke-width: 3; stroke-linecap: round; }

    .st-t { fill: var(--st-idle); font-size: 9.5px; font-weight: 700; text-anchor: middle; }
    .col[data-st='act'] .st-t { fill: var(--st-act-fg); }
    .col[data-st='want'] .st-t { fill: var(--st-wait-fg); }
    .a-name { fill: var(--text); font-size: 13px; font-weight: 800; text-anchor: middle; }
    .a-state { fill: var(--text-dim); font: 10.5px Consolas, monospace; text-anchor: middle; }
    .a-state .v { fill: var(--st-ok-fg); font-weight: 700; }
    .more { fill: var(--text-dim); font: 700 11px Consolas, monospace; text-anchor: middle; }

    .tok, .fly, .trail, .pop { pointer-events: none; }
    .tok { transition: transform 0.35s ease; animation: act-drop 0.3s ease-out; }
    .tok rect { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-width: 1.5; }
    .tok text { fill: var(--st-wait-fg); font: 700 10.5px Consolas, monospace; text-anchor: middle; }
    .tok[data-k='proc'] rect { fill: var(--st-act-bg); stroke: var(--st-act); }
    .tok[data-k='proc'] text { fill: var(--st-act-fg); }
    @keyframes act-drop { from { translate: 0 calc(-1 * var(--drop)); } }

    .fly rect { fill: var(--w-card); stroke: #e6edf3; stroke-width: 1.5; }
    .fly text { fill: #e6edf3; font: 700 10.5px Consolas, monospace; text-anchor: middle; }
    .fly .src { fill: var(--text-dim); font: 600 10px system-ui, sans-serif; text-anchor: start; }
    .trail { fill: none; stroke: var(--st-idle-line); stroke-width: 1.5; stroke-dasharray: 4 4; }

    .pop { font: 800 13px Consolas, monospace; fill: var(--st-ok-fg); text-anchor: start; animation: act-rise 1.1s ease-out forwards; }
    @keyframes act-rise { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-22px); } }

    .lg { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin-top: 8px; font-size: 0.72rem; color: var(--text-dim); }
    .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .sw { display: inline-block; width: 11px; height: 11px; border: 1.5px solid; border-radius: 50%; }
    .sw.pill { width: 16px; height: 9px; border-radius: 3px; }
    .sw.wait { border-color: var(--st-wait); background: var(--st-wait-bg); }
    .sw.fly { border-color: #e6edf3; background: var(--w-card); }
    .sw.act { border-color: var(--st-act); background: var(--st-act-bg); }
    .sw.idle { border-color: var(--st-idle-line); background: var(--w-card); }
    .sw-st { font-size: 0.66rem; color: var(--st-ok-fg); background: #0d1117; border: 1px solid var(--w-line); border-radius: 4px; padding: 0 4px; }

    .invariant { margin-top: 12px; background: var(--w-card); border: 1px solid var(--w-line); border-left: 3px solid #e6edf3; border-radius: 0 8px 8px 0; padding: 10px 14px; font-size: 0.85rem; line-height: 1.55; color: var(--text); }

    @media (max-width: 720px) {
      .a-name { font-size: 14px; }
      .a-state, .tok text, .fly text { font-size: 11.5px; }
      .mb-l { font-size: 9.5px; }
      .st-t { font-size: 8.5px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tok, .node { transition: none; animation: none; }
      .pop { animation: none; opacity: 0; }
    }
  `,
})
export class ActorsDetail implements OnDestroy {
  readonly running = signal(false);
  readonly auto = signal(false);
  readonly actors = signal<Actor[]>(this.fresh());
  readonly flights = signal<Flight[]>([]);
  private readonly popList = signal<Pop[]>([]);
  readonly t = injectText(ES, EN);
  /** cada línea del registro se arma con los textos del idioma actual */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });

  private readonly mq = matchMedia(NARROW_MQ);
  private readonly narrow = signal(this.mq.matches);
  private readonly onMq = (e: MediaQueryListEvent) => this.narrow.set(e.matches);
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  readonly G = computed(() => (this.narrow() ? NARROW : WIDE));
  readonly colHalf = computed(() => (this.G().cols[1] - this.G().cols[0]) / 2);
  readonly tubeEnd = computed(() => tubeBottom(this.G()));
  readonly topSlotY = computed(() => slotY(this.G(), SLOTS - 1));
  readonly ringC = computed(() => 2 * Math.PI * (this.G().r + 5));

  /** cuántos mensajes no entran en el tubo (se muestran como "+k" arriba) */
  readonly overflow = computed(() => this.actors().map((a) => (a.mailbox.length > SLOTS ? a.mailbox.length - (SLOTS - 1) : 0)));

  /** los mensajes que se ven quietos: los del mailbox en su lugar y el que se procesa, adentro del actor */
  readonly tokens = computed(() => {
    const g = this.G();
    const out: { n: number; x: number; y: number; kind: 'mb' | 'proc'; drop: number }[] = [];
    for (const a of this.actors()) {
      const x = g.cols[a.id];
      const shown = a.mailbox.length > SLOTS ? SLOTS - 1 : a.mailbox.length;
      a.mailbox.slice(0, shown).forEach((m, k) => {
        const y = slotY(g, k);
        out.push({ n: m.n, x, y, kind: 'mb', drop: y - landY(g) });
      });
      if (a.processing) out.push({ n: a.processing.n, x, y: g.cy + 6, kind: 'proc', drop: 0 });
    }
    return out;
  });

  /** posición de cada mensaje en viaje sobre su curva */
  readonly flyView = computed(() => {
    const g = this.G();
    const t = this.t();
    return this.flights().map((f) => {
      const pts = this.flightPts(f, g);
      const p = bezier(pts, ease(f.dur > 0 ? Math.min(f.t / f.dur, 1) : 1));
      const between = typeof f.msg.from === 'number';
      return {
        id: f.id,
        n: f.msg.n,
        x: p.x,
        y: p.y,
        path: between ? `M${pts[0].x} ${pts[0].y} C${pts[1].x} ${pts[1].y} ${pts[2].x} ${pts[2].y} ${pts[3].x} ${pts[3].y}` : '',
        label: between ? '' : this.sender(t, f.msg.from),
      };
    });
  });

  /** solo el último "+1" de cada actor */
  readonly pops = computed(() => {
    const last = new Map<number, Pop>();
    for (const p of this.popList()) last.set(p.actor, p);
    return [...last.values()];
  });

  private rafId = 0;
  private lastTs = 0;
  private clock = 0;
  private autoAcc = 0;
  private autoLeft = 0; // mensajes automáticos que faltan en esta ronda
  private seq = 0;
  private flightSeq = 0;
  private popSeq = 0;

  constructor() {
    this.mq.addEventListener('change', this.onMq);
  }

  private fresh(): Actor[] {
    return [0, 1, 2].map((id) => ({
      id,
      mailbox: [],
      processing: null,
      t: 0,
      dur: 1,
      processed: 0,
    }));
  }

  tr(x: number, y: number): string {
    return `translate(${x}px, ${y}px)`;
  }

  /** el tubo del mailbox: abierto arriba, con las esquinas de abajo redondeadas */
  tubePath(id: number): string {
    const g = this.G();
    const x = g.cols[id];
    const b = tubeBottom(g);
    const l = x - g.tw;
    const r = x + g.tw;
    return `M${l} ${g.mouth} V${b - 6} Q${l} ${b} ${l + 6} ${b} H${r - 6} Q${r} ${b} ${r} ${b - 6} V${g.mouth}`;
  }

  /** rótulo "mailbox (n)" vertical, al costado izquierdo del tubo */
  mbLabelAt(id: number): string {
    const g = this.G();
    return `translate(${g.cols[id] - g.tw - 8}, ${(g.mouth + tubeBottom(g)) / 2}) rotate(-90)`;
  }

  /** curva de un vuelo: de afuera cae derecho; entre actores sale del costado del emisor y entra al tubo desde arriba */
  private flightPts(f: Flight, g: Geo): Pt[] {
    const x1 = g.cols[f.to];
    const end = { x: x1, y: landY(g) };
    const from = f.msg.from;
    if (typeof from !== 'number') {
      const start = { x: x1, y: -g.ph };
      return [start, start, end, end];
    }
    const x0 = g.cols[from];
    const dir = Math.sign(x1 - x0);
    return [
      { x: x0 + dir * g.r * 0.72, y: g.cy - g.r * 0.7 },
      { x: x0 + dir * this.colHalf(), y: g.mouth + 10 },
      { x: x1, y: 0 },
      end,
    ];
  }

  stateCls(a: Actor): string {
    if (a.processing) return 'act';
    return a.mailbox.length > 0 ? 'want' : 'idle';
  }
  stateLabel(a: Actor): string {
    const t = this.t();
    if (a.processing) return t.busy;
    return a.mailbox.length > 0 ? t.queued : t.idle;
  }

  sender(t: Text, from: Msg['from']): string {
    if (from === 'you') return t.you;
    if (from === 'net') return t.net;
    return t.names[from];
  }

  toggleAuto(): void {
    this.auto.update((v) => !v);
    this.autoLeft = this.auto() ? AUTO_MSGS : 0;
    if (this.auto() && !this.running()) this.toggleRun();
  }

  /** manda un mensaje: sale volando hacia el mailbox de `id` */
  inject(id: number, from: Msg['from']): void {
    const n = ++this.seq;
    this.launch({ n, from }, id);
    if (from === 'you') {
      this.logEv((t) => t.youSent(n, t.names[id]));
      if (!this.running()) this.toggleRun();
    }
  }

  private launch(msg: Msg, to: number): void {
    const dur = this.still ? 0 : typeof msg.from === 'number' ? FLY_MS : FLY_IN_MS;
    this.flights.update((fs) => [...fs, { id: ++this.flightSeq, msg, to, t: 0, dur }]);
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      const quiet = this.quiet(this.actors(), this.flights());
      // en tráfico automático, cada Reproducir con todo quieto es otra ronda de mensajes
      if (this.auto() && this.autoLeft === 0 && quiet) {
        this.autoLeft = AUTO_MSGS;
        this.logEv((t) => t.newRound(AUTO_MSGS));
      } else if (!this.auto() && quiet) {
        // solo tus clicks y nada en los mailboxes: no hay nada que correr
        this.logEv((t) => t.nothingToRun);
        return;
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
    this.clock += dt;

    const as = this.actors().map((a) => ({ ...a, mailbox: [...a.mailbox] }));

    // los que terminan de procesar; al terminar, a veces le escriben a otro actor
    for (const a of as) {
      if (a.processing) {
        a.t += dt;
        if (a.t >= a.dur) {
          a.processed++;
          this.popList.update((ps) => [...ps, { id: ++this.popSeq, actor: a.id, born: this.clock }]);
          if (Math.random() < 0.45) {
            const to = (a.id + 1 + Math.floor(Math.random() * 2)) % 3;
            const n = ++this.seq;
            const from = a.id;
            this.launch({ n, from }, to);
            this.logEv((t) => t.forwarded(n, t.names[from], t.names[to]));
          }
          a.processing = null;
        }
      }
    }

    // los mensajes que llegan caen al final de la cola del destinatario
    const fs: Flight[] = [];
    for (const f of this.flights()) {
      const nf = { ...f, t: f.t + dt };
      if (nf.t >= nf.dur) as[nf.to].mailbox.push(nf.msg);
      else fs.push(nf);
    }

    // el que está libre toma el próximo de su mailbox: de a uno, en orden
    for (const a of as) {
      if (!a.processing && a.mailbox.length > 0) {
        a.processing = a.mailbox.shift()!;
        a.t = 0;
        a.dur = 700 + Math.random() * 800;
      }
    }

    // tráfico automático: una tanda acotada de mensajes por ronda
    if (this.auto() && this.autoLeft > 0) {
      this.autoAcc += dt;
      if (this.autoAcc > 900) {
        this.autoAcc = 0;
        this.autoLeft--;
        const dur = this.still ? 0 : FLY_IN_MS;
        fs.push({ id: ++this.flightSeq, msg: { n: ++this.seq, from: 'net' }, to: Math.floor(Math.random() * 3), t: 0, dur });
      }
    }

    this.actors.set(as);
    this.flights.set(fs);
    this.popList.update((ps) => (ps.some((p) => this.clock - p.born > POP_MS) ? ps.filter((p) => this.clock - p.born <= POP_MS) : ps));

    // nadie procesa, los mailboxes están vacíos, no hay nada en viaje y no falta tráfico: se pausa solo
    if (this.autoLeft === 0 && this.quiet(as, fs)) {
      this.running.set(false);
      const total = as.reduce((n, a) => n + a.processed, 0);
      const auto = this.auto();
      this.logEv((t) => t.paused(total, auto));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private quiet(as: Actor[], fs: Flight[]): boolean {
    return fs.length === 0 && as.every((a) => !a.processing && a.mailbox.length === 0);
  }

  private logEv(line: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), line]);
  }

  reset(): void {
    this.running.set(false);
    this.auto.set(false);
    cancelAnimationFrame(this.rafId);
    this.actors.set(this.fresh());
    this.flights.set([]);
    this.popList.set([]);
    this.log.set([]);
    this.autoAcc = 0;
    this.autoLeft = 0;
    this.seq = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    this.mq.removeEventListener('change', this.onMq);
  }
}
