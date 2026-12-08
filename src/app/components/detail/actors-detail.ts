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

/** mensajes que entran "de la red" por ronda en tráfico automático */
const AUTO_MSGS = 10;

const ES = {
  ...COMMON_ES,
  title: 'Actores: mailbox + procesamiento secuencial',
  caption:
    'Click en un actor para mandarle un mensaje. Al procesar, a veces le escribe a otro actor. Cuando se vacían los mailboxes, se pausa solo.',
  source: 'Origen de los mensajes',
  onlyClicks: 'Solo tus clicks',
  autoTraffic: 'Tráfico automático',
  names: ['Contador', 'Logger', 'Notificador'],
  you: 'vos',
  net: 'red',
  sendTo: (name: string) => `Mandarle un mensaje a ${name}`,
  empty: 'vacío',
  processing: 'procesando',
  from: 'de',
  waiting: 'esperando mensajes',
  state: 'estado interno:',
  counter: 'contador',
  noLock: 'sin lock',
  busy: 'PROCESANDO',
  queued: 'EN COLA',
  idle: 'INACTIVO',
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
    'Click an actor to send it a message. While processing, it sometimes writes to another actor. When the mailboxes empty out, it pauses by itself.',
  source: 'Message source',
  onlyClicks: 'Only your clicks',
  autoTraffic: 'Automatic traffic',
  names: ['Counter', 'Logger', 'Notifier'],
  you: 'you',
  net: 'network',
  sendTo: (name) => `Send a message to ${name}`,
  empty: 'empty',
  processing: 'processing',
  from: 'from',
  waiting: 'waiting for messages',
  state: 'internal state:',
  counter: 'counter',
  noLock: 'no lock',
  busy: 'PROCESSING',
  queued: 'QUEUED',
  idle: 'IDLE',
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
 * para inyectarle un mensaje. Sin locks: la exclusión sale de la secuencialidad.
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

      <div class="board">
        @for (a of actors(); track a.id) {
          <button type="button" class="actor" [attr.data-st]="stateCls(a)" (click)="inject(a.id, 'you')"
                  [attr.aria-label]="t().sendTo(t().names[a.id])">
            <div class="a-top">
              <span class="a-name">{{ t().names[a.id] }}</span>
              <span [class]="'chip ' + stateCls(a)">{{ stateLabel(a) }}</span>
            </div>

            <div class="mailbox">
              <div class="mb-label">mailbox ({{ a.mailbox.length }})</div>
              <div class="mb-body">
                @if (a.mailbox.length === 0) {
                  <span class="mb-empty">{{ t().empty }}</span>
                }
                @for (m of mailboxPreview(a); track m.n) {
                  <span class="msg">m{{ m.n }}</span>
                }
                @if (a.mailbox.length > 6) {
                  <span class="mb-more">+{{ a.mailbox.length - 6 }}</span>
                }
              </div>
            </div>

            <div class="proc">
              @if (a.processing; as m) {
                <div class="proc-label">{{ t().processing }} <b>m{{ m.n }}</b><em>&nbsp;{{ t().from }} {{ sender(t(), m.from) }}</em></div>
                <div class="bar-track">
                  <div class="bar" [style.width.%]="(a.t / a.dur) * 100"></div>
                </div>
              } @else {
                <div class="proc-label idle-t">{{ t().waiting }}</div>
              }
            </div>

            <div class="state">
              {{ t().state }} <code>{{ t().counter }} = {{ a.processed }}</code>
              <span class="nolock">{{ t().noLock }}</span>
            </div>
          </button>
        }
      </div>

      <div class="invariant" [innerHTML]="t().invariant"></div>

      <app-event-log [entries]="events()">
        <span empty>{{ t().logEmpty }}</span>
      </app-event-log>
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .actor { text-align: left; font: inherit; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; cursor: pointer; color: var(--text); display: flex; flex-direction: column; gap: 8px; transition: border-color 0.15s; }
    .actor[data-st='act'] { border-color: var(--st-act); }
    .actor[data-st='want'] { border-color: var(--st-wait); border-style: dashed; }
    .actor:hover { border-color: #e6edf3; }
    .a-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
    .a-name { font-weight: 800; font-size: 0.9rem; }

    .mailbox { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 8px; padding: 6px 8px; }
    .mb-label { font-size: 0.62rem; text-transform: uppercase; letter-spacing: 1px; color: var(--st-idle); font-weight: 700; margin-bottom: 4px; }
    .mb-body { display: flex; gap: 3px; align-items: center; min-height: 24px; flex-wrap: wrap; }
    .mb-empty { color: var(--st-idle); font-style: italic; font-size: 0.72rem; }
    .msg { font-family: Consolas, monospace; font-size: 0.68rem; font-weight: 700; padding: 1px 6px; border: 1px solid #e6edf3; border-radius: 5px; color: #e6edf3; }
    .mb-more { font-size: 0.68rem; color: var(--text-dim); font-family: Consolas, monospace; }

    .proc { min-height: 34px; }
    .proc-label { font-size: 0.72rem; color: var(--text); margin-bottom: 4px; }
    .proc-label b { font-family: Consolas, monospace; }
    .proc-label em { color: var(--text-dim); font-style: normal; font-size: 0.66rem; }
    .proc-label.idle-t { color: var(--st-idle); font-style: italic; }
    .bar-track { height: 6px; background: var(--w-card); border-radius: 4px; overflow: hidden; }
    .bar { height: 100%; background: var(--st-act); }

    .state { font-size: 0.68rem; color: var(--text-dim); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .nolock { color: var(--st-idle); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }

    .invariant { margin-top: 12px; background: var(--w-card); border: 1px solid var(--w-line); border-left: 3px solid #e6edf3; border-radius: 0 8px 8px 0; padding: 10px 14px; font-size: 0.85rem; line-height: 1.55; color: var(--text); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
    }
  `,
})
export class ActorsDetail implements OnDestroy {
  readonly running = signal(false);
  readonly auto = signal(false);
  readonly actors = signal<Actor[]>(this.fresh());
  readonly t = injectText(ES, EN);
  /** cada línea del registro se arma con los textos del idioma actual */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });

  private rafId = 0;
  private lastTs = 0;
  private autoAcc = 0;
  private autoLeft = 0; // mensajes automáticos que faltan en esta ronda
  private seq = 0;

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

  mailboxPreview(a: Actor): Msg[] {
    return a.mailbox.slice(0, 6);
  }

  toggleAuto(): void {
    this.auto.update((v) => !v);
    this.autoLeft = this.auto() ? AUTO_MSGS : 0;
    if (this.auto() && !this.running()) this.toggleRun();
  }

  inject(id: number, from: Msg['from']): void {
    const as = this.actors().map((a) => ({ ...a, mailbox: [...a.mailbox] }));
    const n = ++this.seq;
    as[id].mailbox.push({ n, from });
    this.actors.set(as);
    if (from === 'you') {
      this.logEv((t) => t.youSent(n, t.names[id]));
      if (!this.running()) this.toggleRun();
    }
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      // en tráfico automático, cada Reproducir con todo quieto es otra ronda de mensajes
      if (this.auto() && this.autoLeft === 0 && this.quiet(this.actors())) {
        this.autoLeft = AUTO_MSGS;
        this.logEv((t) => t.newRound(AUTO_MSGS));
      } else if (!this.auto() && this.quiet(this.actors())) {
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

    const as = this.actors().map((a) => ({ ...a, mailbox: [...a.mailbox] }));
    const outbox: { to: number; from: number }[] = [];

    for (const a of as) {
      if (a.processing) {
        a.t += dt;
        if (a.t >= a.dur) {
          a.processed++;
          // al procesar, a veces le manda un mensaje a otro actor
          if (Math.random() < 0.45) {
            const to = (a.id + 1 + Math.floor(Math.random() * 2)) % 3;
            outbox.push({ to, from: a.id });
          }
          a.processing = null;
        }
      }
      if (!a.processing && a.mailbox.length > 0) {
        a.processing = a.mailbox.shift()!;
        a.t = 0;
        a.dur = 700 + Math.random() * 800;
      }
    }

    for (const o of outbox) {
      const n = ++this.seq;
      as[o.to].mailbox.push({ n, from: o.from });
      this.logEv((t) => t.forwarded(n, t.names[o.from], t.names[o.to]));
    }

    // tráfico automático: una tanda acotada de mensajes por ronda
    if (this.auto() && this.autoLeft > 0) {
      this.autoAcc += dt;
      if (this.autoAcc > 900) {
        this.autoAcc = 0;
        this.autoLeft--;
        const to = Math.floor(Math.random() * 3);
        as[to].mailbox.push({ n: ++this.seq, from: 'net' });
      }
    }

    this.actors.set(as);
    // nadie procesa, los mailboxes están vacíos y no falta tráfico: se pausa solo
    if (this.autoLeft === 0 && this.quiet(as)) {
      this.running.set(false);
      const total = as.reduce((n, a) => n + a.processed, 0);
      const auto = this.auto();
      this.logEv((t) => t.paused(total, auto));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private quiet(as: Actor[]): boolean {
    return as.every((a) => !a.processing && a.mailbox.length === 0);
  }

  private logEv(line: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), line]);
  }

  reset(): void {
    this.running.set(false);
    this.auto.set(false);
    cancelAnimationFrame(this.rafId);
    this.actors.set(this.fresh());
    this.log.set([]);
    this.autoAcc = 0;
    this.autoLeft = 0;
    this.seq = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
