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
}

const CAP = 3;
/** mensajes de cada productor por ronda: después dropea su Sender solo y el canal se cierra */
const QUOTA = 6;

const ES = {
  ...COMMON_ES,
  title: 'Canal mpsc: múltiples productores, un consumidor',
  caption:
    'Cada productor manda 6 mensajes y dropea su Sender. Click en uno para <strong>dropearlo</strong> antes. ¿Qué pasa cuando caen los tres?',
  chanType: 'Tipo de canal',
  prodSpeed: 'velocidad productores',
  consSpeed: 'velocidad consumidor',
  dropAria: (n: number) => `Dropear el Sender de P${n}`,
  dropped: 'Sender dropeado',
  sendBlocked: 'send() bloqueado: canal lleno',
  sending: (n: number) => `tx.send(…) · enviados ${n}`,
  chan: 'canal',
  unbounded: '(sin límite)',
  queued: 'en cola',
  closed: 'CERRADO',
  empty: 'vacío',
  moveNote: 'los mensajes <strong>se mueven</strong> (ownership): el productor ya no los puede tocar',
  consumer: 'Consumidor',
  recvErr: 'recv() devolvió Err',
  processing: (n: number, from: number) => `procesando m${n} (de P${from})`,
  recvBlocked: 'rx.recv() bloqueado: canal vacío',
  received: 'recibidos',
  errNote: 'todos los Senders fueron dropeados y el canal se vació: así se detecta el FIN sin ningún flag compartido.',
  logEmpty:
    'Tocá Reproducir. El <code>Sender</code> se clona (P1, P2, P3); el <code>Receiver</code> es único — por eso "mpsc". Después probá dropear productores de a uno.',
  cons: { ok: 'TERMINÓ', idle: 'EN PAUSA', act: 'PROCESANDO', want: 'ESPERANDO' } as Record<string, string>,
  prod: { dead: 'DROPEADO', want: 'BLOQUEADO', act: 'PRODUCIENDO', idle: 'EN PAUSA' } as Record<string, string>,
  setBounded: `Canal acotado <code>sync_channel(${CAP})</code>: si está lleno, <code>send()</code> BLOQUEA al productor (backpressure).`,
  setUnbounded: 'Canal sin límite: send() nunca bloquea… y la cola puede crecer sin control si el consumidor no da abasto.',
  dropLeft: (p: number, left: number) => `P${p} dropea su <code>Sender</code>. Quedan ${left} — el canal sigue abierto.`,
  dropLast: (p: number) =>
    `P${p} era el último: <strong>no quedan Senders</strong>. El consumidor va a drenar la cola y recv() devolverá Err.`,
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
  chanType: 'Channel type',
  prodSpeed: 'producer speed',
  consSpeed: 'consumer speed',
  dropAria: (n) => `Drop P${n}'s Sender`,
  dropped: 'Sender dropped',
  sendBlocked: 'send() blocked: channel full',
  sending: (n) => `tx.send(…) · sent ${n}`,
  chan: 'channel',
  unbounded: '(unbounded)',
  queued: 'queued',
  closed: 'CLOSED',
  empty: 'empty',
  moveNote: 'messages <strong>are moved</strong> (ownership): the producer can no longer touch them',
  consumer: 'Consumer',
  recvErr: 'recv() returned Err',
  processing: (n, from) => `processing m${n} (from P${from})`,
  recvBlocked: 'rx.recv() blocked: channel empty',
  received: 'received',
  errNote: 'every Sender was dropped and the channel drained: that is how the END is detected without any shared flag.',
  logEmpty:
    'Press Play. The <code>Sender</code> is cloned (P1, P2, P3); the <code>Receiver</code> is unique — hence "mpsc". Then try dropping producers one by one.',
  cons: { ok: 'FINISHED', idle: 'PAUSED', act: 'PROCESSING', want: 'WAITING' },
  prod: { dead: 'DROPPED', want: 'BLOCKED', act: 'PRODUCING', idle: 'PAUSED' },
  setBounded: `Bounded channel <code>sync_channel(${CAP})</code>: when it is full, <code>send()</code> BLOCKS the producer (backpressure).`,
  setUnbounded: "Unbounded channel: send() never blocks… and the queue can grow out of control if the consumer can't keep up.",
  dropLeft: (p, left) => `P${p} drops its <code>Sender</code>. ${left} left — the channel stays open.`,
  dropLast: (p) =>
    `P${p} was the last one: <strong>no Senders left</strong>. The consumer will drain the queue and recv() will return Err.`,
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

      <div class="board">
        <!-- productores -->
        <div class="col">
          @for (p of producers(); track p.id) {
            <button type="button" class="agent prod" [attr.data-st]="prodCls(p)" [disabled]="!p.alive"
                    [attr.aria-label]="t().dropAria(p.id + 1)" (click)="dropProducer(p.id)">
              <div class="a-head">
                <span class="a-name">P{{ p.id + 1 }}</span>
                <span [class]="'chip ' + prodCls(p)">{{ prodLabel(p) }}</span>
              </div>
              <div class="a-state">
                @if (!p.alive) { {{ t().dropped }} } @else if (p.blocked) { {{ t().sendBlocked }} } @else { {{ t().sending(p.sent) }} }
              </div>
              <div class="bar-track">
                @if (p.alive) {
                  <div class="bar" [class.blockbar]="p.blocked"
                       [style.width.%]="p.blocked ? 100 : (p.t / p.dur) * 100"></div>
                }
              </div>
            </button>
          }
        </div>

        <!-- canal -->
        <div class="chan" [class.closed]="channelClosed()">
          <div class="chan-label">
            {{ t().chan }} {{ bounded() ? '· cap ' + cap : t().unbounded }} · {{ t().queued }}: {{ queue().length }}
          </div>
          <div class="chan-body">
            @if (queue().length === 0) {
              @if (channelClosed()) { <span class="chip dead">{{ t().closed }}</span> } @else if (!bounded()) { <span class="chan-empty">{{ t().empty }}</span> }
            }
            @for (it of queue(); track it.n) {
              <span class="item"><b>m{{ it.n }}</b><small>P{{ it.from + 1 }}</small></span>
            }
            @if (bounded()) {
              @for (s of freeSlots(); track $index) { <span class="item free"></span> }
            }
          </div>
          <div class="chan-note" [innerHTML]="t().moveNote"></div>
        </div>

        <!-- consumidor -->
        <div class="col">
          <div class="agent" [attr.data-st]="consCls()">
            <div class="a-head">
              <span class="a-name">{{ t().consumer }}</span>
              <span [class]="'chip ' + consCls()">{{ consLabel() }}</span>
            </div>
            <div class="a-state">
              @if (consumerDone()) { {{ t().recvErr }} } @else if (processing(); as it) { {{ t().processing(it.n, it.from + 1) }} } @else { {{ t().recvBlocked }} }
            </div>
            <div class="bar-track">
              @if (processing()) {
                <div class="bar" [style.width.%]="(consT() / consDur()) * 100"></div>
              }
            </div>
            <div class="cons-count">{{ t().received }}: <strong>{{ received() }}</strong></div>
          </div>
          @if (consumerDone()) {
            <div class="err-box">
              <code>rx.recv()</code> → <code>Err(RecvError)</code><br />
              <span>{{ t().errNote }}</span>
            </div>
          }
        </div>
      </div>

      <app-event-log [entries]="events()" [done]="consumerDone()">
        <span empty [innerHTML]="t().logEmpty"></span>
      </app-event-log>
    </div>
  `,
  styles: `
    .sliders { display: flex; gap: 22px; flex-wrap: wrap; margin-bottom: 12px; }
    .sliders label { display: flex; align-items: center; gap: 10px; font-size: 0.8rem; color: var(--text-dim); }
    .sliders input { accent-color: var(--st-act); width: 140px; }

    .board { display: grid; grid-template-columns: 1fr 1.3fr 1fr; gap: 12px; align-items: start; }
    .col { display: flex; flex-direction: column; gap: 8px; }
    .agent { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 9px; padding: 8px 10px; color: var(--text); }
    .agent[data-st='want'] { border-color: var(--st-wait); border-style: dashed; background: var(--st-wait-bg); }
    .agent[data-st='act'] { border-color: var(--st-act); background: var(--st-act-bg); }
    .agent[data-st='dead'] { border-color: var(--st-dead); border-style: dashed; opacity: 0.6; }
    .agent[data-st='ok'] { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .prod { width: 100%; text-align: left; font: inherit; cursor: pointer; }
    .prod:hover:not(:disabled) { border-color: var(--st-dead); }
    .prod:disabled { cursor: default; }
    .a-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.78rem; margin-bottom: 4px; }
    .a-name { font-weight: 800; }
    .a-state { color: var(--text-dim); font-size: 0.7rem; font-family: Consolas, monospace; margin-bottom: 6px; min-height: 1.1em; }
    .bar-track { height: 6px; background: var(--w-stage); border-radius: 4px; overflow: hidden; }
    .bar { height: 100%; background: var(--st-act); }
    .bar.blockbar { background: repeating-linear-gradient(45deg, var(--st-wait-bg), var(--st-wait-bg) 6px, #5a4416 6px, #5a4416 12px); }

    .chan { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px; min-height: 130px; }
    .chan.closed { border-color: var(--st-dead); border-style: dashed; }
    .chan-label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 1px; color: var(--st-idle); font-weight: 700; text-align: center; }
    .chan-body { display: flex; gap: 5px; align-items: center; justify-content: center; flex-wrap: wrap; min-height: 44px; }
    .chan-empty { color: var(--st-idle); font-style: italic; font-size: 0.8rem; }
    .item { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; width: 40px; height: 40px; background: var(--w-card); border: 1.5px solid #e6edf3; border-radius: 8px; font-family: Consolas, monospace; line-height: 1.1; }
    .item b { font-size: 0.8rem; color: #e6edf3; }
    .item small { font-size: 0.6rem; color: var(--st-idle); }
    .item.free { border: 1.5px dashed var(--st-idle); background: transparent; opacity: 0.55; }
    .chan-note { font-size: 0.68rem; color: var(--st-idle); text-align: center; }
    .chan-note strong { color: var(--text-dim); }

    .cons-count { margin-top: 6px; font-size: 0.74rem; color: var(--text-dim); }
    .cons-count strong { color: var(--text); font-family: Consolas, monospace; }
    .err-box { background: var(--st-ok-bg); border: 1px solid var(--st-ok); border-radius: 9px; padding: 8px 10px; font-size: 0.74rem; line-height: 1.5; color: var(--text-dim); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
    }
  `,
})
export class MpscDetail implements OnDestroy {
  readonly cap = CAP;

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

  readonly channelClosed = computed(() => this.producers().every((p) => !p.alive));
  readonly freeSlots = computed(() => Array.from({ length: Math.max(0, CAP - this.queue().length) }));
  readonly consCls = computed(() =>
    this.consumerDone() ? 'ok' : !this.running() ? 'idle' : this.processing() ? 'act' : 'want',
  );
  readonly consLabel = computed(() => this.t().cons[this.consCls()]);

  prodCls(p: Producer): string {
    return !p.alive ? 'dead' : p.blocked ? 'want' : this.running() ? 'act' : 'idle';
  }
  prodLabel(p: Producer): string {
    return this.t().prod[this.prodCls(p)];
  }

  private rafId = 0;
  private lastTs = 0;
  private seq = 0;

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

  toggleBounded(): void {
    this.bounded.update((v) => !v);
    const b = this.bounded();
    this.logEv((t) => (b ? t.setBounded : t.setUnbounded));
  }

  dropProducer(id: number): void {
    const ps = this.producers().map((p) => ({ ...p }));
    if (!ps[id].alive) return;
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
      if (this.consumerDone()) this.newRound();
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private newRound(): void {
    this.producers.set(this.fresh());
    this.queue.set([]);
    this.processing.set(null);
    this.consT.set(0);
    this.received.set(0);
    this.consumerDone.set(false);
    this.logEv((t) => t.again);
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;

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
          const item: Item = { n: ++this.seq, from: p.id };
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
        if (q.length > 0) {
          this.processing.set(q[0]);
          this.queue.set(q.slice(1));
          this.consT.set(0);
          this.consDur.set(this.procDur());
        } else if (this.channelClosed()) {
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
  }
}
