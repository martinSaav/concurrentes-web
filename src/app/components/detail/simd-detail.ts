import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

/** 8 píxeles RGB de muestra (como los de totk.jpg del repo) */
const PIXELS: [number, number, number][] = [
  [214, 180, 72],
  [96, 158, 66],
  [240, 236, 228],
  [62, 110, 190],
  [190, 70, 60],
  [140, 120, 210],
  [30, 60, 40],
  [250, 210, 120],
];
const W = [0.299, 0.587, 0.114, 0];

const gray = (p: [number, number, number]) => Math.round(p[0] * W[0] + p[1] * W[1] + p[2] * W[2]);

interface Step {
  /** qué se muestra en los registros: 0 nada, 1 cargado, 2 multiplicado, 3 reducido */
  stage: number;
  /** cuántos píxeles de salida ya están calculados */
  done: number;
  /** instrucciones acumuladas hasta este paso */
  instr: number;
  /** en escalar: qué lane se está procesando (-1 ninguno) */
  lane: number;
}

const SIMD_STEPS: Step[] = [
  { stage: 0, done: 0, instr: 0, lane: -1 },
  { stage: 1, done: 0, instr: 1, lane: -1 },
  { stage: 2, done: 0, instr: 2, lane: -1 },
  { stage: 3, done: 1, instr: 4, lane: -1 },
  { stage: 3, done: 8, instr: 32, lane: -1 },
];

const SCALAR_STEPS: Step[] = [
  { stage: 0, done: 0, instr: 0, lane: -1 },
  { stage: 1, done: 0, instr: 2, lane: 0 },
  { stage: 1, done: 0, instr: 4, lane: 1 },
  { stage: 1, done: 0, instr: 6, lane: 2 },
  { stage: 3, done: 1, instr: 8, lane: -1 },
  { stage: 3, done: 8, instr: 64, lane: -1 },
];

const ES = {
  title: 'SIMD: una instrucción, varios datos',
  caption: 'Escala de grises como en <code>simd.rs</code>: el mismo cómputo sobre los 4 canales de un píxel a la vez.',
  mode: 'Modo',
  scalar: 'Escalar',
  input: 'entrada',
  output: 'salida',
  v0: 'v0 (píxel)',
  values: 'valores',
  mulSimd: '× (vertical, lane por lane)',
  mulScalar: '× (de a uno)',
  v1: 'v1 (pesos)',
  weights: 'pesos',
  v2: 'v2 (productos)',
  products: 'productos',
  sumSimd: 'Σ (horizontal: reduce a un escalar)',
  sumScalar: '+ + (dos sumas)',
  gray: 'gris',
  instructions: 'instrucciones',
  forPixels: (n: number) => `para <strong>${n}</strong> de 8 píxeles`,
  scalarLow: 'escalar',
  intro: 'Tocá Reproducir. Mirá primero la versión <strong>escalar</strong> y después la <strong>SIMD</strong>: el resultado es idéntico, cambia cuántas instrucciones hacen falta.',
  simdSteps: [
    'Queremos pasar una imagen a <strong>escala de grises</strong>: para cada píxel, <span class="formula">gris = 0.299·R + 0.587·G + 0.114·B</span>. Es el ejemplo de la práctica, y es ideal para vectorizar: el mismo cómputo simple sobre millones de datos independientes.',
    '<code>vld1q_f32</code>: se <strong>carga el píxel en un registro vectorial</strong> de 128 bits, dividido en <strong>4 lanes</strong> de un float de 32 bits cada uno: R, G, B y A. El registro de pesos ya está cargado de antes.',
    '<code>vmulq_f32</code>: <strong>una sola instrucción multiplica los 4 lanes a la vez</strong>, cada uno contra su peso. Es una operación <strong>vertical</strong>: entre dos registros, lane por lane (R con 0.299, G con 0.587…).',
    '<code>vaddvq_f32</code>: una operación <strong>horizontal</strong> que reduce el vector a un escalar sumando sus lanes. Las horizontales son <strong>más lentas</strong> que las verticales: esta se escribe como una sola, pero para floats compila a <strong>dos instrucciones</strong> (<code>faddp</code>, que suma de a pares).',
    'Así para cada píxel: <strong>4 instrucciones por píxel</strong> (cargar, multiplicar y dos para reducir) contra las 8 de la versión escalar. El código del repo va más lejos: carga <strong>8 píxeles por iteración</strong> con <code>vld1q_f32_x4</code> y escribe los 8 resultados juntos con <code>vst1_u8</code>.',
  ],
  scalarSteps: [
    'Queremos pasar una imagen a <strong>escala de grises</strong>: para cada píxel, <span class="formula">gris = 0.299·R + 0.587·G + 0.114·B</span>. En la versión <strong>escalar</strong> (<code>base.rs</code>), la CPU opera <strong>un número por instrucción</strong>, en registros comunes.',
    '<strong>R × 0.299</strong>: cargar R y multiplicarlo, <strong>dos instrucciones</strong> para un solo valor.',
    '<strong>G × 0.587</strong>: otras dos.',
    '<strong>B × 0.114</strong>: dos más.',
    'Y <strong>dos sumas</strong> para juntar los productos: <strong>8 instrucciones por píxel</strong>, procesando un valor por vez.',
    'Para 8 píxeles, <strong>64 instrucciones</strong>. La SIMD hace el mismo trabajo con la mitad, y con registros de 512 bits (AVX-512) entran 16 floats por instrucción.',
  ],
};

const EN: typeof ES = {
  title: 'SIMD: one instruction, many data',
  caption: 'Grayscale as in <code>simd.rs</code>: the same computation over the 4 channels of a pixel at once.',
  mode: 'Mode',
  scalar: 'Scalar',
  input: 'input',
  output: 'output',
  v0: 'v0 (pixel)',
  values: 'values',
  mulSimd: '× (vertical, lane by lane)',
  mulScalar: '× (one at a time)',
  v1: 'v1 (weights)',
  weights: 'weights',
  v2: 'v2 (products)',
  products: 'products',
  sumSimd: 'Σ (horizontal: reduces to a scalar)',
  sumScalar: '+ + (two additions)',
  gray: 'gray',
  instructions: 'instructions',
  forPixels: (n) => `for <strong>${n}</strong> of 8 pixels`,
  scalarLow: 'scalar',
  intro: 'Press Play. Watch the <strong>scalar</strong> version first and then the <strong>SIMD</strong> one: the result is identical, what changes is how many instructions it takes.',
  simdSteps: [
    "We want to turn an image <strong>grayscale</strong>: for each pixel, <span class=\"formula\">gray = 0.299·R + 0.587·G + 0.114·B</span>. It's the lab's example, and it's ideal for vectorizing: the same simple computation over millions of independent data items.",
    '<code>vld1q_f32</code>: the <strong>pixel is loaded into a vector register</strong> of 128 bits, split into <strong>4 lanes</strong> of one 32-bit float each: R, G, B and A. The weights register was already loaded beforehand.',
    '<code>vmulq_f32</code>: <strong>a single instruction multiplies all 4 lanes at once</strong>, each against its weight. It is a <strong>vertical</strong> operation: between two registers, lane by lane (R with 0.299, G with 0.587…).',
    '<code>vaddvq_f32</code>: a <strong>horizontal</strong> operation that reduces the vector to a scalar by adding its lanes. Horizontal ones are <strong>slower</strong> than vertical ones: this one is written as a single call, but for floats it compiles to <strong>two instructions</strong> (<code>faddp</code>, which adds in pairs).',
    "The same for every pixel: <strong>4 instructions per pixel</strong> (load, multiply and two to reduce) versus the scalar version's 8. The repo's code goes further: it loads <strong>8 pixels per iteration</strong> with <code>vld1q_f32_x4</code> and writes the 8 results together with <code>vst1_u8</code>.",
  ],
  scalarSteps: [
    'We want to turn an image <strong>grayscale</strong>: for each pixel, <span class="formula">gray = 0.299·R + 0.587·G + 0.114·B</span>. In the <strong>scalar</strong> version (<code>base.rs</code>), the CPU works on <strong>one number per instruction</strong>, in ordinary registers.',
    '<strong>R × 0.299</strong>: loading R and multiplying it, <strong>two instructions</strong> for a single value.',
    '<strong>G × 0.587</strong>: another two.',
    '<strong>B × 0.114</strong>: two more.',
    'And <strong>two additions</strong> to combine the products: <strong>8 instructions per pixel</strong>, processing one value at a time.',
    'For 8 pixels, <strong>64 instructions</strong>. SIMD does the same work with half, and with 512-bit registers (AVX-512) 16 floats fit in one instruction.',
  ],
};

/**
 * Vectorización SIMD sobre el ejemplo de la práctica (escala de grises):
 * registro de 4 lanes, multiplicación vertical y reducción horizontal,
 * contra la versión escalar que opera de a un valor.
 */
@Component({
  selector: 'app-simd-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="t().caption"></div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
          <div class="seg" role="group" [attr.aria-label]="t().mode">
            <button type="button" [class.on]="!simd()" [attr.aria-pressed]="!simd()" (click)="setSimd(false)">{{ t().scalar }}</button>
            <button type="button" [class.on]="simd()" [attr.aria-pressed]="simd()" (click)="setSimd(true)">SIMD</button>
          </div>
        </div>
      </div>

      <div class="board">
        <!-- imagen de entrada / salida -->
        <div class="imgs">
          <div class="img-row">
            <span class="il">{{ t().input }}</span>
            @for (p of pixels; track $index; let i = $index) {
              <span class="px" [class.cur]="i === 0 && cur().stage > 0 && cur().done < 8" [style.background]="rgb(p)"></span>
            }
          </div>
          <div class="img-row">
            <span class="il">{{ t().output }}</span>
            @for (p of pixels; track $index; let i = $index) {
              <span class="px out" [style.background]="i < cur().done ? grayCss(p) : null"></span>
            }
          </div>
        </div>

        <!-- registros -->
        <div class="regs">
          <div class="reg-row">
            <span class="rl">{{ simd() ? t().v0 : t().values }}</span>
            @for (v of lanesIn(); track $index; let i = $index) {
              <span class="lane" [class.on]="cur().stage >= 1" [class.hot]="!simd() && cur().lane === i"
                    [class.dim]="!simd() && cur().stage >= 1 && cur().lane !== i && cur().lane !== -1">{{ cur().stage >= 1 ? v : '·' }}</span>
            }
            @if (simd()) { <span class="bits">128 bits = 4 × f32</span> }
          </div>
          <div class="op">{{ simd() ? t().mulSimd : t().mulScalar }}</div>
          <div class="reg-row">
            <span class="rl">{{ simd() ? t().v1 : t().weights }}</span>
            @for (w of weights; track $index; let i = $index) {
              <span class="lane w" [class.on]="true" [class.hot]="!simd() && cur().lane === i">{{ w }}</span>
            }
          </div>
          <div class="op">=</div>
          <div class="reg-row">
            <span class="rl">{{ simd() ? t().v2 : t().products }}</span>
            @for (v of products(); track $index; let i = $index) {
              <span class="lane prod" [class.on]="showProd(i)">{{ showProd(i) ? v : '·' }}</span>
            }
          </div>
          <div class="op">{{ simd() ? t().sumSimd : t().sumScalar }}</div>
          <div class="reg-row">
            <span class="rl">{{ t().gray }}</span>
            <span class="lane result" [class.on]="cur().stage >= 3">{{ cur().stage >= 3 ? g0 : '·' }}</span>
          </div>
        </div>

        <!-- contador -->
        <div class="side">
          <div class="p-title">{{ t().instructions }}</div>
          <div class="big">{{ cur().instr }}</div>
          <div class="p-note" [innerHTML]="t().forPixels(cur().done)"></div>
          <div class="cmp">
            <div class="cmp-row"><span>{{ t().scalarLow }}</span><span class="bar"><span class="fill sc" style="width: 100%"></span></span><b>64</b></div>
            <div class="cmp-row"><span>SIMD</span><span class="bar"><span class="fill sd" style="width: 50%"></span></span><b>32</b></div>
          </div>
        </div>
      </div>

      <app-step-footer [anim]="this" [total]="steps().length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: auto 1fr 170px; gap: 12px; align-items: stretch; }
    .board > * { min-width: 0; }
    .imgs { background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
    .img-row { display: flex; align-items: center; gap: 4px; }
    .il { font-size: 0.64rem; color: var(--st-idle); width: 46px; text-transform: uppercase; letter-spacing: 1px; }
    .px { width: 20px; height: 20px; border-radius: 3px; border: 1px solid var(--w-stage); }
    .px.cur { outline: 2px solid var(--st-act); outline-offset: 1px; }
    .px.out { background: var(--w-card); border: 1px dashed var(--st-idle-line); transition: background 0.3s; }

    .regs { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 4px; }
    .reg-row { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .rl { font-size: 0.66rem; color: var(--text-dim); width: 96px; font-family: Consolas, monospace; }
    .lane { min-width: 56px; text-align: center; padding: 5px 4px; background: var(--w-stage); border: 1px solid var(--st-idle-line); border-radius: 4px; font-family: Consolas, monospace; font-size: 0.74rem; color: var(--st-idle); transition: all 0.3s; }
    .lane.on { color: var(--text); border-color: #5a6675; background: var(--w-card); }
    .lane.result.on { border-color: var(--st-ok); background: var(--st-ok-bg); color: var(--st-ok-fg); font-weight: 800; }
    .lane.hot { background: var(--st-act-bg); border-color: var(--st-act); color: #fff; }
    .lane.dim { opacity: 0.35; }
    .bits { font-size: 0.6rem; color: var(--st-idle); margin-left: 4px; }
    .op { font-size: 0.66rem; color: var(--text-dim); padding-left: 100px; }

    .side { display: block; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; }
    .p-title { margin-bottom: 2px; }
    .big { font-family: Consolas, monospace; font-size: 2rem; font-weight: 800; color: #fff; line-height: 1.2; }
    .cmp { margin-top: 10px; display: flex; flex-direction: column; gap: 5px; }
    .cmp-row { display: grid; grid-template-columns: 44px 1fr 22px; gap: 6px; align-items: center; font-size: 0.66rem; color: var(--text-dim); }
    .cmp-row b { font-family: Consolas, monospace; color: var(--text); text-align: right; }
    .bar { height: 7px; background: var(--w-stage); border-radius: 4px; overflow: hidden; display: block; }
    .fill { display: block; height: 100%; }
    .fill.sc { background: var(--st-idle); }
    .fill.sd { background: var(--st-act); }

    @media (max-width: 900px) {
      .board { grid-template-columns: 1fr; }
      .op { padding-left: 0; }
    }
  `,
})
export class SimdDetail extends SteppedAnim implements OnDestroy {
  readonly pixels = PIXELS;
  readonly weights = W.map((w) => w.toFixed(3));
  readonly g0 = gray(PIXELS[0]);

  readonly simd = signal(false); // el texto propone ver primero la escalar
  readonly t = injectText(ES, EN);
  readonly steps = computed(() => (this.simd() ? SIMD_STEPS : SCALAR_STEPS));

  protected stepCount(): number {
    return this.steps().length;
  }
  protected override stepTravel(_i: number): number {
    return 450;
  }
  protected override stepDwell(_i: number): number {
    return 4000;
  }

  readonly cur = computed<Step>(() => {
    const s = this.steps();
    if (this.finished()) return s[s.length - 1];
    return s[Math.max(this.index(), 0)];
  });

  /** los 4 lanes del píxel 0: R, G, B y A (A = 255, su peso es 0) */
  readonly lanesIn = computed(() => [...PIXELS[0], 255].map((v) => v.toFixed(0)));
  readonly products = computed(() => [...PIXELS[0], 255].map((v, i) => (v * W[i]).toFixed(1)));

  /** en SIMD los 4 productos aparecen juntos; en escalar, de a uno */
  showProd(i: number): boolean {
    const c = this.cur();
    if (this.simd()) return c.stage >= 2;
    if (c.stage >= 3) return i < 3;
    return c.lane >= i && i < 3;
  }

  setSimd(v: boolean): void {
    if (this.simd() === v) return;
    this.simd.set(v);
    this.reset();
  }

  rgb(p: [number, number, number]): string {
    return `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
  }
  grayCss(p: [number, number, number]): string {
    const g = gray(p);
    return `rgb(${g}, ${g}, ${g})`;
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    const msgs = this.simd() ? t.simdSteps : t.scalarSteps;
    if (this.finished()) return msgs[msgs.length - 1];
    const i = this.index();
    return i < 0 ? t.intro : msgs[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
