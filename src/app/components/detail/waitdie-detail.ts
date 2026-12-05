import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

type Algo = 'wait-die' | 'wound-wait';
type Who = 'old' | 'young'; // quién pide el recurso que tiene el otro

const TS = { old: 5, young: 10 };

const ES = {
  title: 'Wait-die vs wound-wait: ¿quién espera y quién aborta?',
  caption: 'Dos transacciones, un recurso. El timestamp decide; la que aborta es siempre la más joven.',
  algorithm: 'algoritmo',
  algorithmLabel: 'Algoritmo',
  whoAsks: 'quién pide',
  whoAsksLabel: 'Quién pide el recurso',
  oldAsks: 'la vieja pide',
  youngAsks: 'la joven pide',
  txOld: 'T vieja',
  txYoung: 'T joven',
  byOld: '← de la vieja',
  byYoung: 'de la joven →',
  free: 'libre',
  asks: 'pide',
  combos: 'las 4 combinaciones',
  waits: 'espera',
  youngDies: 'la joven muere',
  woundsYoung: 'hiere a la joven',
  note: `En los dos, las esperas van <strong>en un solo sentido</strong> (wait-die: solo viejo espera a joven;
    wound-wait: solo joven espera a viejo) → <strong>no puede cerrarse un ciclo</strong>.`,
  labels: {
    tiene: 'TIENE R',
    pide: 'PIDE R',
    espera: 'WAIT · ESPERA',
    muere: 'DIE · ABORTA',
    herida: 'WOUNDED · ABORTA',
    obtiene: 'OBTIENE R',
    idle: 'SIN R',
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
    `La joven se <strong>reinicia más tarde con su MISMO timestamp</strong> (${a}). Con el tiempo pasa a ser la más vieja del sistema y deja de morir: no hay starvation.`,
  wound: (a: number, b: number) =>
    `<strong>Wound-wait</strong>: el que pide es <strong>más viejo</strong> (${a} &lt; ${b}) → <strong>WOUND</strong>: "hiere" a la joven, que <strong>aborta</strong> y suelta R.`,
  keeps: (me: string) => `${me} se queda con R y sigue. La joven se reinicia después, conservando su timestamp.`,
  intro: 'Elegí el algoritmo y quién pide el recurso, y tocá Reproducir. Probá las 4 combinaciones.',
  outro:
    'En los dos algoritmos <strong>la que aborta es siempre la más joven</strong>: la vieja estadísticamente lleva más trabajo hecho, y abortarla saldría más caro. La diferencia es <strong>quién toma la iniciativa</strong>: en wait-die la joven "se muere sola" al pedir; en wound-wait la vieja "la hiere" para quitarle el recurso.',
};

const EN: typeof ES = {
  title: 'Wait-die vs wound-wait: who waits and who aborts?',
  caption: 'Two transactions, one resource. The timestamp decides; the one that aborts is always the younger one.',
  algorithm: 'algorithm',
  algorithmLabel: 'Algorithm',
  whoAsks: 'who asks',
  whoAsksLabel: 'Who requests the resource',
  oldAsks: 'the old one asks',
  youngAsks: 'the young one asks',
  txOld: 'T old',
  txYoung: 'T young',
  byOld: "← the old one's",
  byYoung: "the young one's →",
  free: 'free',
  asks: 'asks',
  combos: 'the 4 combinations',
  waits: 'waits',
  youngDies: 'the young one dies',
  woundsYoung: 'wounds the young one',
  note: `In both, waits go <strong>in a single direction</strong> (wait-die: only old waits for young;
    wound-wait: only young waits for old) → <strong>a cycle can't close</strong>.`,
  labels: {
    tiene: 'HOLDS R',
    pide: 'ASKS FOR R',
    espera: 'WAIT',
    muere: 'DIE · ABORTS',
    herida: 'WOUNDED · ABORTS',
    obtiene: 'GETS R',
    idle: 'NO R',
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
    `The young one <strong>restarts later with its SAME timestamp</strong> (${a}). Over time it becomes the oldest in the system and stops dying: no starvation.`,
  wound: (a, b) =>
    `<strong>Wound-wait</strong>: the requester is <strong>older</strong> (${a} &lt; ${b}) → <strong>WOUND</strong>: it "wounds" the young one, which <strong>aborts</strong> and releases R.`,
  keeps: (me) => `${me} keeps R and carries on. The young one restarts later, keeping its timestamp.`,
  intro: 'Choose the algorithm and who requests the resource, and press Play. Try all 4 combinations.',
  outro:
    'In both algorithms <strong>the one that aborts is always the younger one</strong>: the old one has statistically done more work, and aborting it would cost more. The difference is <strong>who takes the initiative</strong>: in wait-die the young one "dies on its own" when it asks; in wound-wait the old one "wounds" it to take the resource.',
};

type Text = typeof ES;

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

function phases(algo: Algo, who: Who, t: Text): Phase[] {
  const other: Who = who === 'old' ? 'young' : 'old';
  const name = t.name;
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
    t.holds(name(other)));
  const p1 = base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, true,
    t.wants(name(who), TS[who], TS[other]));

  const res = outcome(algo, who);
  let p2: Phase;
  let p3: Phase | null = null;
  if (res === 'wait') {
    p2 = base(st('old', 'espera', 'tiene'), st('young', 'espera', 'tiene'), other, true,
      algo === 'wait-die' ? t.waitDieWait(TS[who], TS[other]) : t.woundWaitWait(TS[who], TS[other]));
    p3 = base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false,
      t.gets(name(other), name(who)));
  } else if (res === 'die') {
    p2 = base(st('old', 'muere', 'tiene'), st('young', 'muere', 'tiene'), other, false,
      t.die(TS[who], TS[other]));
    p3 = base(st('old', 'pide', 'tiene'), st('young', 'pide', 'tiene'), other, false,
      t.restart(TS[who]));
  } else {
    p2 = base(st('old', 'pide', 'herida'), st('young', 'pide', 'herida'), other, true,
      t.wound(TS[who], TS[other]));
    p3 = base(st('old', 'obtiene', 'idle'), st('young', 'obtiene', 'idle'), who, false,
      t.keeps(name(who)));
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
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
        </div>
      </div>

      <div class="pickers">
        <div class="pick">
          <span class="pk">{{ t().algorithm }}</span>
          <div class="seg" role="group" [attr.aria-label]="t().algorithmLabel">
            <button type="button" [class.on]="algo() === 'wait-die'" (click)="set('wait-die', who())">wait-die</button>
            <button type="button" [class.on]="algo() === 'wound-wait'" (click)="set('wound-wait', who())">wound-wait</button>
          </div>
        </div>
        <div class="pick">
          <span class="pk">{{ t().whoAsks }}</span>
          <div class="seg" role="group" [attr.aria-label]="t().whoAsksLabel">
            <button type="button" [class.on]="who() === 'old'" (click)="set(algo(), 'old')">{{ t().oldAsks }}</button>
            <button type="button" [class.on]="who() === 'young'" (click)="set(algo(), 'young')">{{ t().youngAsks }}</button>
          </div>
        </div>
      </div>

      <div class="board">
        <div class="stage">
          <div class="tx old" [class]="'tx old s-' + cur().old">
            <div class="tx-name">{{ t().txOld }}</div>
            <div class="tx-ts">ts = {{ ts.old }}</div>
            <span [class]="'chip ' + chip(cur().old)">{{ label(cur().old) }}</span>
          </div>

          <div class="res" [class.held]="cur().holder !== null">
            <div class="res-name">R</div>
            <div class="res-by">
              @if (cur().holder === 'old') { {{ t().byOld }} }
              @else if (cur().holder === 'young') { {{ t().byYoung }} }
              @else { {{ t().free }} }
            </div>
            @if (cur().arrow) {
              <div class="req" [class.from-old]="who() === 'old'" [class.from-young]="who() === 'young'">{{ t().asks }}</div>
            }
          </div>

          <div class="tx young" [class]="'tx young s-' + cur().young">
            <div class="tx-name">{{ t().txYoung }}</div>
            <div class="tx-ts">ts = {{ ts.young }}</div>
            <span [class]="'chip ' + chip(cur().young)">{{ label(cur().young) }}</span>
          </div>
        </div>

        <div class="side">
          <div class="p-title">{{ t().combos }}</div>
          <table class="mx">
            <tr><th></th><th>{{ t().oldAsks }}</th><th>{{ t().youngAsks }}</th></tr>
            <tr [class.row-on]="algo() === 'wait-die'">
              <td>wait-die</td>
              <td [class.on]="isCell('wait-die', 'old')"><span class="w">{{ t().waits }}</span></td>
              <td [class.on]="isCell('wait-die', 'young')"><span class="d">{{ t().youngDies }}</span></td>
            </tr>
            <tr [class.row-on]="algo() === 'wound-wait'">
              <td>wound-wait</td>
              <td [class.on]="isCell('wound-wait', 'old')"><span class="d">{{ t().woundsYoung }}</span></td>
              <td [class.on]="isCell('wound-wait', 'young')"><span class="w">{{ t().waits }}</span></td>
            </tr>
          </table>
          <div class="p-note" [innerHTML]="t().note"></div>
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
  readonly t = injectText(ES, EN);

  readonly steps = computed(() => phases(this.algo(), this.who(), this.t()));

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
    return this.t().labels[s];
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
  }
}
