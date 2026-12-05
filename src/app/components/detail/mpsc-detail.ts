import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';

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
          <div class="title">Canal mpsc: múltiples productores, un consumidor</div>
          <div class="caption">
            Cada productor manda 6 mensajes y dropea su Sender. Click en uno para <strong>dropearlo</strong> antes. ¿Qué pasa cuando caen los tres?
          </div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> Pausa } @else { <app-icon name="play" /> Reproducir }
          </button>
          <div class="seg" role="group" aria-label="Tipo de canal">
            <button type="button" [class.on]="!bounded()" [attr.aria-pressed]="!bounded()" (click)="bounded() && toggleBounded()">channel()</button>
            <button type="button" [class.on]="bounded()" [attr.aria-pressed]="bounded()" (click)="!bounded() && toggleBounded()">sync_channel({{ cap }})</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> Reiniciar</button>
        </div>
      </div>

      <div class="sliders">
        <label>
          velocidad productores
          <input type="range" min="1" max="10" [value]="prodSpeed()" (input)="setProdSpeed($event)" />
        </label>
        <label>
          velocidad consumidor
          <input type="range" min="1" max="10" [value]="consSpeed()" (input)="setConsSpeed($event)" />
        </label>
      </div>

      <div class="board">
        <!-- productores -->
        <div class="col">
          @for (p of producers(); track p.id) {
            <button type="button" class="agent prod" [attr.data-st]="prodCls(p)" [disabled]="!p.alive"
                    [attr.aria-label]="'Dropear el Sender de P' + (p.id + 1)" (click)="dropProducer(p.id)">
              <div class="a-head">
                <span class="a-name">P{{ p.id + 1 }}</span>
                <span [class]="'chip ' + prodCls(p)">{{ prodLabel(p) }}</span>
              </div>
              <div class="a-state">
                @if (!p.alive) { Sender dropeado } @else if (p.blocked) { send() bloqueado: canal lleno } @else { tx.send(…) · enviados {{ p.sent }} }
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
            canal {{ bounded() ? '· cap ' + cap : '(sin límite)' }} · en cola: {{ queue().length }}
          </div>
          <div class="chan-body">
            @if (queue().length === 0) {
              @if (channelClosed()) { <span class="chip dead">CERRADO</span> } @else if (!bounded()) { <span class="chan-empty">vacío</span> }
            }
            @for (it of queue(); track it.n) {
              <span class="item"><b>m{{ it.n }}</b><small>P{{ it.from + 1 }}</small></span>
            }
            @if (bounded()) {
              @for (s of freeSlots(); track $index) { <span class="item free"></span> }
            }
          </div>
          <div class="chan-note">
            los mensajes <strong>se mueven</strong> (ownership): el productor ya no los puede tocar
          </div>
        </div>

        <!-- consumidor -->
        <div class="col">
          <div class="agent" [attr.data-st]="consCls()">
            <div class="a-head">
              <span class="a-name">Consumidor</span>
              <span [class]="'chip ' + consCls()">{{ consLabel() }}</span>
            </div>
            <div class="a-state">
              @if (consumerDone()) { recv() devolvió Err } @else if (processing(); as it) { procesando m{{ it.n }} (de P{{ it.from + 1 }}) } @else { rx.recv() bloqueado: canal vacío }
            </div>
            <div class="bar-track">
              @if (processing()) {
                <div class="bar" [style.width.%]="(consT() / consDur()) * 100"></div>
              }
            </div>
            <div class="cons-count">recibidos: <strong>{{ received() }}</strong></div>
          </div>
          @if (consumerDone()) {
            <div class="err-box">
              <code>rx.recv()</code> → <code>Err(RecvError)</code><br />
              <span>todos los Senders fueron dropeados y el canal se vació: así se detecta el FIN sin ningún flag compartido.</span>
            </div>
          }
        </div>
      </div>

      <app-event-log [entries]="events()" [done]="consumerDone()">
        <span empty>
          Tocá Reproducir. El <code>Sender</code> se clona (P1, P2, P3); el <code>Receiver</code> es único —
          por eso "mpsc". Después probá dropear productores de a uno.
        </span>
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
  readonly events = signal<string[]>([]);

  readonly channelClosed = computed(() => this.producers().every((p) => !p.alive));
  readonly freeSlots = computed(() => Array.from({ length: Math.max(0, CAP - this.queue().length) }));
  readonly consCls = computed(() =>
    this.consumerDone() ? 'ok' : !this.running() ? 'idle' : this.processing() ? 'act' : 'want',
  );
  readonly consLabel = computed(() =>
    this.consumerDone() ? 'TERMINÓ' : !this.running() ? 'EN PAUSA' : this.processing() ? 'PROCESANDO' : 'ESPERANDO',
  );

  prodCls(p: Producer): string {
    return !p.alive ? 'dead' : p.blocked ? 'want' : this.running() ? 'act' : 'idle';
  }
  prodLabel(p: Producer): string {
    return !p.alive ? 'DROPEADO' : p.blocked ? 'BLOQUEADO' : this.running() ? 'PRODUCIENDO' : 'EN PAUSA';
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
    this.logEv(
      this.bounded()
        ? `Canal acotado <code>sync_channel(${CAP})</code>: si está lleno, <code>send()</code> BLOQUEA al productor (backpressure).`
        : 'Canal sin límite: send() nunca bloquea… y la cola puede crecer sin control si el consumidor no da abasto.',
    );
  }

  dropProducer(id: number): void {
    const ps = this.producers().map((p) => ({ ...p }));
    if (!ps[id].alive) return;
    ps[id].alive = false;
    this.producers.set(ps);
    const left = ps.filter((p) => p.alive).length;
    this.logEv(
      left > 0
        ? `P${id + 1} dropea su <code>Sender</code>. Quedan ${left} — el canal sigue abierto.`
        : `P${id + 1} era el último: <strong>no quedan Senders</strong>. El consumidor va a drenar la cola y recv() devolverá Err.`,
    );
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
    this.logEv(`Otra ronda: tres Senders nuevos, ${QUOTA} mensajes cada uno.`);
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
            this.logEv(`P${p.id + 1} quiere mandar pero el canal está lleno → <code>send()</code> lo bloquea.`);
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
            this.logEv(
              left > 0
                ? `P${p.id + 1} mandó sus ${QUOTA} mensajes y su <code>Sender</code> se dropea. Quedan ${left}.`
                : `P${p.id + 1} mandó sus ${QUOTA} mensajes y era el último <code>Sender</code>: el canal se cierra.`,
            );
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
          this.logEv(
            `<code>rx.recv()</code> devolvió <code>Err</code>: canal cerrado y vacío. El consumidor procesó <strong>${this.received()}</strong> mensajes y termina limpiamente.`,
          );
          this.logEv(
            '<span class="evlog-end"><strong>Se pausó solo</strong>: el canal quedó cerrado y vacío. Reproducir arranca otra ronda.</span>',
          );
          return;
        }
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(html: string): void {
    this.events.update((e) => [...e.slice(-199), html]);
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
    this.events.set([]);
    this.seq = 0;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
