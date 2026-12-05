import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

interface PollStep {
  cl: number | null; // línea resaltada del código
  state: number; // índice del estado de la máquina
  exec: 'poll' | 'sleep' | 'wake' | 'idle' | 'done'; // qué hace block_on
  polls: number;
}

const CODE = [
  'async fn cheapo_request(host, port, path)',
  '  let mut socket =',
  '    TcpStream::connect((host, port)).await?;',
  '  socket.write_all(request).await?;',
  '  let mut response = String::new();',
  '  socket.read_to_string(&mut response).await?;',
  '  Ok(response)',
];

const STEPS: PollStep[] = [
  {
    cl: 0, state: 0, exec: 'idle', polls: 0,
  },
  {
    cl: 2, state: 1, exec: 'poll', polls: 1,
  },
  {
    cl: null, state: 1, exec: 'sleep', polls: 1,
  },
  {
    cl: null, state: 1, exec: 'wake', polls: 1,
  },
  {
    cl: 3, state: 2, exec: 'poll', polls: 2,
  },
  {
    cl: 5, state: 3, exec: 'poll', polls: 3,
  },
  {
    cl: 6, state: 4, exec: 'poll', polls: 4,
  },
  {
    cl: null, state: 4, exec: 'done', polls: 4,
  },
];

const ES = {
  title: 'poll() por adentro: la vida de cheapo_request',
  caption: 'Una async fn compila a una máquina de estados que se avanza a golpes de poll.',
  written: 'async fn (lo que escribís)',
  future: 'el FUTURE (struct generado al compilar)',
  keeps: 'guarda:',
  executor: 'block_on (el executor)',
  states: ['Inicio', 'esperando connect', 'esperando write', 'esperando read', 'Ready'],
  /** qué guarda el future en cada paso */
  vars: [
    ['host', 'port', 'path'],
    ['host', 'port', 'path', 'socket (a medias)'],
    ['host', 'port', 'path', 'socket (a medias)'],
    ['host', 'port', 'path', 'socket (a medias)'],
    ['socket (listo)', 'request'],
    ['socket (listo)', 'response (vacía)'],
    ['response (completa)'],
    ['response (completa)'],
  ],
  exIdle: 'esperando que le den un future',
  exPoll: (n: number) => `poll() #${n} → avanza la máquina`,
  exSleep: 'durmiendo — esperando al waker',
  exWake: 'waker: "¡puede haber progreso!"',
  exDone: 'Ready → devuelve el valor a main',
  polls: 'polls:',
  noBlocks: 'bloqueos dentro de poll:',
  woken: 'DESPERTADO',
  sleeping: 'DURMIENDO',
  idle: 'INACTIVO',
  intro: 'Tocá Reproducir. Es el <code>cheapo_request</code> de la teórica: un GET HTTP con tres awaits (connect, write, read).',
  outro:
    '<strong>Las preguntas clave:</strong> ¿qué pasa al invocar una async fn? Nada: retorna un future perezoso. ¿Quién la ejecuta? El executor, a golpes de poll. ¿Poll bloquea? JAMÁS: retorna Ready o Pending. ¿Cómo "continúa" tras un await? El future es una máquina de estados que guarda el punto y las variables. ¿Y quién avisa que hay progreso? El waker del Context.',
  steps: [
    'main llama <code>cheapo_request(…)</code> y la función retorna <strong>INMEDIATAMENTE</strong> — sin ejecutar ni una línea del cuerpo. Lo que devuelve es un <strong>Future</strong>: un struct (generado por el compilador) que guarda los argumentos y en qué estado va. Las futures son <strong>perezosas</strong>.',
    '<code>block_on</code> hace <strong>poll #1</strong>: recién AHORA corre el cuerpo, hasta el <strong>primer await</strong>. El connect lanza la syscall pero la red no respondió todavía → el await devuelve <strong>Pending</strong>, y toda la función devuelve Pending. El future guardó su estado: "esperando connect" + variables locales.',
    '<code>poll()</code> <strong>NUNCA bloquea</strong>: retorna Pending y listo. block_on se va a <strong>dormir</strong> — no hay busy-waiting: registró un <strong>waker</strong> en el Context y el SO lo despierta cuando la syscall esté lista.',
    'La red terminó el handshake: el <strong>waker</strong> despierta a block_on. Ojo: despertar no significa "el valor ya está" — significa "vale la pena pollear de nuevo". Se pollea solo cuando puede haber progreso.',
    '<strong>Poll #2</strong>: la ejecución <strong>CONTINÚA desde el await del connect</strong> — no desde el principio. El socket está listo, sigue hasta el await de <code>write_all</code> → Pending otra vez. Cada poll <strong>avanza todo lo que puede</strong>.',
    'El write terminó → <strong>poll #3</strong> continúa, crea <code>response</code> y llega al await de <code>read_to_string</code> → Pending. Fijate que las variables locales viven <strong>adentro del future</strong>, no en el stack: por eso puede "pausarse" y retomarse.',
    'Llegó la respuesta → <strong>poll #4</strong> corre hasta el final y retorna <strong>Poll::Ready(Ok(response))</strong>. El modelo <strong>piñata</strong> de la teórica: al future le pegás con poll hasta que cae el valor.',
    '<code>block_on</code> devuelve el valor a main. Total: <strong>4 polls, cero bloqueos dentro de poll</strong>. En la versión sincrónica, el hilo se pasaba TODO ese tiempo bloqueado en syscalls sin poder hacer otra cosa.',
  ],
};

const EN: typeof ES = {
  title: "poll() from the inside: the life of cheapo_request",
  caption: 'An async fn compiles to a state machine that is advanced one poll at a time.',
  written: 'async fn (what you write)',
  future: 'the FUTURE (struct generated at compile time)',
  keeps: 'holds:',
  executor: 'block_on (the executor)',
  states: ['Start', 'waiting for connect', 'waiting for write', 'waiting for read', 'Ready'],
  vars: [
    ['host', 'port', 'path'],
    ['host', 'port', 'path', 'socket (half-done)'],
    ['host', 'port', 'path', 'socket (half-done)'],
    ['host', 'port', 'path', 'socket (half-done)'],
    ['socket (ready)', 'request'],
    ['socket (ready)', 'response (empty)'],
    ['response (complete)'],
    ['response (complete)'],
  ],
  exIdle: 'waiting to be given a future',
  exPoll: (n) => `poll() #${n} → advances the machine`,
  exSleep: 'sleeping — waiting for the waker',
  exWake: 'waker: "there may be progress!"',
  exDone: 'Ready → returns the value to main',
  polls: 'polls:',
  noBlocks: 'blocking inside poll:',
  woken: 'WOKEN UP',
  sleeping: 'SLEEPING',
  idle: 'IDLE',
  intro: "Press Play. It's the lecture's <code>cheapo_request</code>: an HTTP GET with three awaits (connect, write, read).",
  outro:
    '<strong>The key questions:</strong> what happens when you call an async fn? Nothing: it returns a lazy future. Who runs it? The executor, one poll at a time. Does poll block? NEVER: it returns Ready or Pending. How does it "continue" after an await? The future is a state machine that stores the point and the variables. And who says there is progress? The Context\'s waker.',
  steps: [
    'main calls <code>cheapo_request(…)</code> and the function returns <strong>IMMEDIATELY</strong> — without running a single line of the body. What it returns is a <strong>Future</strong>: a struct (generated by the compiler) that holds the arguments and which state it is in. Futures are <strong>lazy</strong>.',
    "<code>block_on</code> does <strong>poll #1</strong>: only NOW does the body run, up to the <strong>first await</strong>. The connect fires the syscall but the network hasn't answered yet → the await returns <strong>Pending</strong>, and the whole function returns Pending. The future saved its state: \"waiting for connect\" + local variables.",
    '<code>poll()</code> <strong>NEVER blocks</strong>: it returns Pending and that\'s it. block_on goes to <strong>sleep</strong> — no busy-waiting: it registered a <strong>waker</strong> in the Context and the OS wakes it when the syscall is ready.',
    "The network finished the handshake: the <strong>waker</strong> wakes block_on up. Careful: waking up doesn't mean \"the value is here\" — it means \"it's worth polling again\". It only polls when there may be progress.",
    '<strong>Poll #2</strong>: execution <strong>CONTINUES from the connect\'s await</strong> — not from the start. The socket is ready, it carries on to the <code>write_all</code> await → Pending again. Each poll <strong>advances as far as it can</strong>.',
    'The write finished → <strong>poll #3</strong> continues, creates <code>response</code> and reaches the <code>read_to_string</code> await → Pending. Notice that the local variables live <strong>inside the future</strong>, not on the stack: that is why it can "pause" and resume.',
    "The response arrived → <strong>poll #4</strong> runs to the end and returns <strong>Poll::Ready(Ok(response))</strong>. The lecture's <strong>piñata</strong> model: you hit the future with poll until the value falls out.",
    '<code>block_on</code> returns the value to main. Total: <strong>4 polls, zero blocking inside poll</strong>. In the synchronous version, the thread spent ALL that time blocked in syscalls, unable to do anything else.',
  ],
};

/**
 * El ciclo de poll paso a paso sobre cheapo_request (el ejemplo de la teórica):
 * async fn como máquina de estados, Pending/Ready, waker, y el modelo piñata.
 */
@Component({
  selector: 'app-poll-detail',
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

      <div class="board">
        <!-- código -->
        <div class="codepanel">
          <div class="cp-head">{{ t().written }}</div>
          @for (line of code; track $index; let i = $index) {
            <div class="cline" [class.hl]="cur()?.cl === i">{{ line }}</div>
          }
          <div class="mainline">main → <code>block_on(cheapo_request("example.com", 80, "/"))</code></div>
        </div>

        <!-- future + executor -->
        <div class="mid">
          <div class="fut">
            <div class="b-label">{{ t().future }}</div>
            <div class="machine">
              @for (s of t().states; track $index; let i = $index) {
                <div class="st" [class.now]="cur()?.state === i" [class.ready]="cur()?.state === i && i === t().states.length - 1" [class.past]="(cur()?.state ?? -1) > i">
                  {{ s }}
                </div>
                @if (i < t().states.length - 1) { <span class="st-arrow">→</span> }
              }
            </div>
            <div class="vars">
              <span class="vars-label">{{ t().keeps }}</span>
              @for (v of vars(); track $index) {
                <span class="var">{{ v }}</span>
              }
            </div>
          </div>

          <div class="exec" [attr.data-st]="execCls()">
            <div class="ex-head">
              <span class="b-label">{{ t().executor }}</span>
              <span [class]="'chip ' + execCls()">{{ execLabel() }}</span>
            </div>
            <div class="ex-state">
              @switch (cur()?.exec) {
                @case ('idle') { {{ t().exIdle }} }
                @case ('poll') { {{ t().exPoll(cur()?.polls ?? 0) }} }
                @case ('sleep') { {{ t().exSleep }} }
                @case ('wake') { {{ t().exWake }} }
                @case ('done') { {{ t().exDone }} }
                @default { — }
              }
            </div>
            <div class="pollcount">{{ t().polls }} <strong>{{ cur()?.polls ?? 0 }}</strong> · {{ t().noBlocks }} <strong>0</strong></div>
          </div>
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: 1.15fr 1fr; gap: 12px; align-items: start; }
    .board > * { min-width: 0; } /* sin esto el código largo ensancha la columna del grid */
    .codepanel { background: var(--w-stage); border: 1px solid var(--border); border-radius: 10px; padding: 10px; }
    .cp-head { font-size: 0.66rem; text-transform: uppercase; letter-spacing: 1px; color: var(--st-idle); font-weight: 700; margin-bottom: 8px; }
    .cline { font-family: Consolas, monospace; font-size: 0.72rem; padding: 3px 8px; border-radius: 5px; color: #8b95b5; white-space: pre; overflow-x: auto; }
    .cline.hl { background: var(--st-act-bg); color: #fff; box-shadow: inset 3px 0 0 var(--st-act); }
    .mainline { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--border); font-size: 0.7rem; color: var(--text-dim); }

    .mid { display: flex; flex-direction: column; gap: 10px; }
    .fut { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; }
    .b-label { font-size: 0.64rem; text-transform: uppercase; letter-spacing: 1px; color: var(--st-idle); font-weight: 700; margin-bottom: 7px; }
    .machine { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .st { font-size: 0.66rem; font-weight: 700; border: 1px solid var(--st-idle-line); color: var(--text-dim); border-radius: 7px; padding: 3px 8px; background: var(--w-card); transition: all 0.25s; }
    .st.now { border-color: var(--st-act); color: var(--st-act-fg); background: var(--st-act-bg); }
    .st.now.ready { border-color: var(--st-ok); color: var(--st-ok-fg); background: var(--st-ok-bg); }
    .st.past { color: var(--st-idle); opacity: 0.55; text-decoration: line-through; }
    .st-arrow { color: var(--st-idle); font-size: 0.7rem; }
    .vars { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; margin-top: 9px; }
    .vars-label { font-size: 0.64rem; color: var(--st-idle); }
    .var { font-family: Consolas, monospace; font-size: 0.64rem; color: #e6edf3; background: var(--w-stage); border: 1px solid var(--st-idle-line); border-radius: 5px; padding: 1px 7px; }

    .exec { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; transition: border-color 0.25s; }
    .exec[data-st='act'] { border-color: var(--st-act); }
    .exec[data-st='want'] { border-color: var(--st-wait); border-style: dashed; }
    .exec[data-st='ok'] { border-color: var(--st-ok); }
    .ex-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 7px; }
    .ex-head .b-label { margin-bottom: 0; }
    .ex-state { font-size: 0.85rem; font-weight: 700; color: var(--text); min-height: 24px; }
    .pollcount { margin-top: 6px; font-size: 0.7rem; color: var(--text-dim); }
    .pollcount strong { color: var(--text); font-family: Consolas, monospace; }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
    }
  `,
})
export class PollDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly code = CODE;
  readonly t = injectText(ES, EN);

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 600;
  }
  protected override stepDwell(_i: number): number {
    return 4200;
  }

  readonly cur = computed(() => {
    const i = this.index();
    if (i < 0) return null;
    if (this.finished()) return STEPS[STEPS.length - 1];
    return STEPS[i];
  });

  /** qué guarda el future en el paso mostrado */
  readonly vars = computed(() => {
    const i = this.index();
    if (i < 0) return [];
    return this.t().vars[this.finished() ? STEPS.length - 1 : i];
  });

  readonly execCls = computed(() => {
    switch (this.cur()?.exec) {
      case 'poll':
      case 'wake':
        return 'act';
      case 'sleep':
        return 'want';
      case 'done':
        return 'ok';
      default:
        return 'idle';
    }
  });
  readonly execLabel = computed(() => {
    switch (this.cur()?.exec) {
      case 'poll':
        return 'POLL #' + this.cur()!.polls;
      case 'wake':
        return this.t().woken;
      case 'sleep':
        return this.t().sleeping;
      case 'done':
        return 'READY';
      default:
        return this.t().idle;
    }
  });

  readonly statusMsg = computed(() => {
    const t = this.t();
    if (this.finished()) return t.outro;
    const i = this.index();
    return i < 0 ? t.intro : t.steps[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
