import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

const IMG_W = 16;
const IMG_H = 8;
const WG = 4; // @workgroup_size(4, 4)
const WG_X = IMG_W / WG; // dispatch_workgroups(4, 2, 1)
const WG_Y = IMG_H / WG;
const SLOTS = 4; // workgroups que la GPU ejecuta a la vez (unidades de cómputo)
const WG_MS = 700; // lo que tarda un workgroup completo
const CPU_PX_MS = 45; // lo que tarda la CPU por píxel

/** una "imagen" de colores: degradé con una flor al centro */
function color(x: number, y: number): [number, number, number] {
  const dx = x - 7.5;
  const dy = (y - 3.5) * 1.6;
  const d = Math.hypot(dx, dy);
  if (d < 1.6) return [250, 210, 70];
  if (d < 3.6) return [240, 236, 228];
  return [40 + y * 12, 110 + x * 6, 70 + (16 - x) * 5];
}
const gray = (c: [number, number, number]) => Math.round(c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114);

type Mode = 'gpu' | 'cpu';

const ES = {
  ...COMMON_ES,
  title: 'GPU: grid → workgroups → threads',
  caption: 'Un thread por píxel. Click en un píxel para ver sus índices; Ejecutar corre el kernel.',
  run: 'Ejecutar',
  where: 'Dónde corre',
  cpu: 'CPU (1 hilo)',
  picked: 'el thread del píxel elegido',
  pxAria: (x: number, y: number, wx: number, wy: number) => `Píxel (${x}, ${y}), workgroup (${wx}, ${wy})`,
  linear: 'lineal',
  time: 'tiempo',
  runBoth: 'Corré los dos modos para comparar.',
  startGpu: `La GPU lanza los workgroups. Puede ejecutar <strong>${SLOTS} a la vez</strong>; dentro de cada uno, los ${WG * WG} threads corren <strong>en paralelo, en lockstep</strong> (como los lanes de un registro SIMD).`,
  startCpu: 'Un solo hilo de CPU recorre la imagen <strong>píxel por píxel</strong>, como el doble <code>for</code> de <code>base.rs</code>.',
  doneGpu: (s: string) =>
    `Listo en <strong>${s} s</strong>: ${WG_X * WG_Y} workgroups en ${Math.ceil((WG_X * WG_Y) / SLOTS)} tandas. Cada thread hizo el cálculo de <strong>un</strong> píxel. Ojo: en la realidad hay que sumar el costo de <strong>copiar la imagen a la GPU y traerla de vuelta</strong>, que muchas veces domina.`,
  doneCpu: (s: string, total: number) =>
    `Listo en <strong>${s} s</strong>: ${total} píxeles, uno detrás del otro. Cada uno es independiente: es exactamente el tipo de trabajo que se paraleliza sin sincronizar nada.`,
  idle: (f: { lx: number; ly: number; wgx: number; wgy: number; gx: number; gy: number }) =>
    `El programa se divide en un <strong>grid</strong> de ${WG_X}×${WG_Y} <strong>workgroups</strong> independientes (bordes amarillos), cada uno con ${WG}×${WG} <strong>threads</strong>. El píxel elegido lo procesa el thread <strong>local (${f.lx}, ${f.ly})</strong> del workgroup <strong>(${f.wgx}, ${f.wgy})</strong>: su id global es (${f.gx}, ${f.gy}), y con eso sabe <strong>qué píxel le toca</strong>.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'GPU: grid → workgroups → threads',
  caption: 'One thread per pixel. Click a pixel to see its indices; Run launches the kernel.',
  run: 'Run',
  where: 'Where it runs',
  cpu: 'CPU (1 thread)',
  picked: "the chosen pixel's thread",
  pxAria: (x, y, wx, wy) => `Pixel (${x}, ${y}), workgroup (${wx}, ${wy})`,
  linear: 'linear',
  time: 'time',
  runBoth: 'Run both modes to compare.',
  startGpu: `The GPU launches the workgroups. It can run <strong>${SLOTS} at a time</strong>; inside each one, the ${WG * WG} threads run <strong>in parallel, in lockstep</strong> (like the lanes of a SIMD register).`,
  startCpu: 'A single CPU thread walks the image <strong>pixel by pixel</strong>, like the double <code>for</code> in <code>base.rs</code>.',
  doneGpu: (s) =>
    `Done in <strong>${s} s</strong>: ${WG_X * WG_Y} workgroups in ${Math.ceil((WG_X * WG_Y) / SLOTS)} waves. Each thread computed <strong>one</strong> pixel. Careful: in reality you have to add the cost of <strong>copying the image to the GPU and back</strong>, which often dominates.`,
  doneCpu: (s, total) =>
    `Done in <strong>${s} s</strong>: ${total} pixels, one after another. Each one is independent: it's exactly the kind of work that parallelizes without synchronizing anything.`,
  idle: (f) =>
    `The program is split into a <strong>grid</strong> of ${WG_X}×${WG_Y} independent <strong>workgroups</strong> (yellow borders), each with ${WG}×${WG} <strong>threads</strong>. The chosen pixel is processed by thread <strong>local (${f.lx}, ${f.ly})</strong> of workgroup <strong>(${f.wgx}, ${f.wgy})</strong>: its global id is (${f.gx}, ${f.gy}), and that's how it knows <strong>which pixel is its own</strong>.`,
};

type Text = typeof ES;

/**
 * GPU: jerarquía grid → workgroup → thread sobre una imagen chica.
 * Click en un píxel: sus ids como en threadindexing.wgsl. "Ejecutar"
 * corre el kernel de escala de grises en GPU (workgroups enteros en paralelo)
 * o en CPU (un hilo, píxel por píxel) para comparar.
 */
@Component({
  selector: 'app-gpu-detail',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="run()" [disabled]="running()"><app-icon name="play" /> {{ t().run }}</button>
          <div class="seg" role="group" [attr.aria-label]="t().where">
            <button type="button" [class.on]="mode() === 'gpu'" [attr.aria-pressed]="mode() === 'gpu'" (click)="setMode('gpu')">GPU</button>
            <button type="button" [class.on]="mode() === 'cpu'" [attr.aria-pressed]="mode() === 'cpu'" (click)="setMode('cpu')">{{ t().cpu }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="board">
        <div class="imgwrap">
          <div class="img">
            @for (p of cells; track p.i) {
              <button
                class="px"
                [class.wr]="p.x % wg === wg - 1 && p.x < imgW - 1"
                [class.wb]="p.y % wg === wg - 1 && p.y < imgH - 1"
                [class.sel]="sel() === p.i"
                [class.selwg]="wgOf(p.i) === wgOf(sel()) && sel() !== p.i"
                [class.busy]="isBusy(p.i)"
                [style.background]="done()[p.i] ? p.gray : p.color"
                [attr.aria-label]="t().pxAria(p.x, p.y, p.wx, p.wy)"
                [attr.aria-pressed]="sel() === p.i"
                (click)="sel.set(p.i)"
              ></button>
            }
          </div>
          <div class="dispatch">
            grid = <code>dispatch_workgroups({{ wgX }}, {{ wgY }}, 1)</code> ·
            workgroup = <code>&#64;workgroup_size({{ wg }}, {{ wg }})</code> · {{ imgW * imgH }} threads
          </div>
        </div>

        <div class="side">
          <div class="p-title">{{ t().picked }}</div>
          <div class="ids">
            <div class="id"><span>workgroup_id</span><b class="c-wg">({{ info().wgx }}, {{ info().wgy }}, 0)</b></div>
            <div class="id"><span>local_invocation_id</span><b class="c-lo">({{ info().lx }}, {{ info().ly }}, 0)</b></div>
            <div class="id"><span>global_invocation_id</span><b class="c-gl">({{ info().gx }}, {{ info().gy }}, 0)</b></div>
          </div>
          <div class="formula-box">
            <code>global = workgroup_id × {{ wg }} + local</code><br />
            x: {{ info().wgx }}×{{ wg }} + {{ info().lx }} = <b>{{ info().gx }}</b> ·
            y: {{ info().wgy }}×{{ wg }} + {{ info().ly }} = <b>{{ info().gy }}</b>
            <br />
            <code>{{ t().linear }} = x + y × {{ imgW }}</code> = <b>{{ info().lin }}</b>
          </div>
          <div class="p-title t2">{{ t().time }}</div>
          <div class="time">{{ (elapsed() / 1000).toFixed(2) }} s</div>
          <div class="p-note">
            @if (lastGpu() !== null && lastCpu() !== null) {
              GPU <b>{{ (lastGpu()! / 1000).toFixed(2) }} s</b> vs CPU <b>{{ (lastCpu()! / 1000).toFixed(2) }} s</b>
            } @else {
              {{ t().runBoth }}
            }
          </div>
        </div>
      </div>

      <div class="status">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    .board { display: flex; gap: 12px; align-items: stretch; }
    .imgwrap { flex: 1; min-width: 0; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
    .img { display: grid; grid-template-columns: repeat(16, 1fr); width: 100%; max-width: 480px; border: 2px solid #e6edf3; border-radius: 4px; overflow: hidden; }
    .px { aspect-ratio: 1; border: none; padding: 0; cursor: pointer; border-right: 1px solid rgba(0, 0, 0, 0.25); border-bottom: 1px solid rgba(0, 0, 0, 0.25); transition: background 0.35s; position: relative; }
    /* bordes de workgroup en blanco; el workgroup elegido se aclara; ejecutando = azul (activo) */
    .px.wr { border-right: 2px solid #e6edf3; }
    .px.wb { border-bottom: 2px solid #e6edf3; }
    .px.selwg::after { content: ''; position: absolute; inset: 0; background: rgba(230, 237, 243, 0.25); }
    .px.sel { outline: 3px solid #fff; outline-offset: -3px; z-index: 1; }
    .px.busy::after { content: ''; position: absolute; inset: 0; background: rgba(76, 141, 255, 0.6); }
    .dispatch { font-size: 0.72rem; color: var(--text-dim); text-align: center; }

    .side { width: 270px; flex-shrink: 0; display: block; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 10px; padding: 10px 12px; }
    .p-title.t2 { margin-top: 12px; }
    .ids { display: flex; flex-direction: column; gap: 4px; }
    .id { display: flex; justify-content: space-between; gap: 6px; font-size: 0.74rem; font-family: Consolas, monospace; color: var(--text-dim); }
    .id b { font-weight: 800; color: #fff; }
    .formula-box { margin-top: 8px; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 7px; padding: 7px 9px; font-size: 0.7rem; color: var(--text-dim); line-height: 1.7; }
    .formula-box b { color: #fff; }
    .time { font-family: Consolas, monospace; font-size: 1.6rem; font-weight: 800; color: #fff; }
    .p-note b { color: var(--text); font-family: Consolas, monospace; }

    @media (max-width: 720px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
    }
  `,
})
export class GpuDetail implements OnDestroy {
  readonly imgW = IMG_W;
  readonly imgH = IMG_H;
  readonly wg = WG;
  readonly wgX = WG_X;
  readonly wgY = WG_Y;

  readonly cells = Array.from({ length: IMG_W * IMG_H }, (_, i) => {
    const x = i % IMG_W;
    const y = Math.floor(i / IMG_W);
    const c = color(x, y);
    const g = gray(c);
    const wx = Math.floor(x / WG);
    const wy = Math.floor(y / WG);
    return { i, x, y, wx, wy, color: `rgb(${c[0]}, ${c[1]}, ${c[2]})`, gray: `rgb(${g}, ${g}, ${g})` };
  });

  readonly mode = signal<Mode>('gpu');
  readonly sel = signal(5 + 6 * IMG_W); // píxel (5, 6): workgroup (1, 1), local (1, 2)
  readonly done = signal<boolean[]>(new Array(IMG_W * IMG_H).fill(false));
  readonly running = signal(false);
  readonly busyWg = signal<number[]>([]); // workgroups ejecutándose (modo GPU)
  readonly busyPx = signal(-1); // píxel ejecutándose (modo CPU)
  readonly elapsed = signal(0);
  readonly lastGpu = signal<number | null>(null);
  readonly lastCpu = signal<number | null>(null);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  private rafId = 0;
  private lastTs = 0;
  private nextWg = 0;
  private wgT = 0;
  private cpuAcc = 0;

  /** índice lineal del workgroup al que pertenece un píxel */
  wgOf(i: number): number {
    const x = i % IMG_W;
    const y = Math.floor(i / IMG_W);
    return Math.floor(y / WG) * WG_X + Math.floor(x / WG);
  }

  isBusy(i: number): boolean {
    return this.mode() === 'gpu' ? this.busyWg().includes(this.wgOf(i)) : this.busyPx() === i;
  }

  readonly info = computed(() => {
    const i = this.sel();
    const gx = i % IMG_W;
    const gy = Math.floor(i / IMG_W);
    return { gx, gy, wgx: Math.floor(gx / WG), wgy: Math.floor(gy / WG), lx: gx % WG, ly: gy % WG, lin: gx + gy * IMG_W };
  });

  setMode(m: Mode): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    this.reset();
  }

  run(): void {
    this.resetRun();
    this.running.set(true);
    const gpu = this.mode() === 'gpu';
    this.msg.set((t) => (gpu ? t.startGpu : t.startCpu));
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.elapsed.update((e) => e + dt);
    const total = IMG_W * IMG_H;

    if (this.mode() === 'gpu') {
      if (this.busyWg().length === 0) {
        const wave = [];
        for (let k = 0; k < SLOTS && this.nextWg < WG_X * WG_Y; k++) wave.push(this.nextWg++);
        this.busyWg.set(wave);
        this.wgT = 0;
      }
      this.wgT += dt;
      if (this.wgT >= WG_MS) {
        const wave = this.busyWg();
        this.done.update((d) => d.map((v, i) => v || wave.includes(this.wgOf(i))));
        this.busyWg.set([]);
      }
    } else {
      this.cpuAcc += dt;
      while (this.cpuAcc >= CPU_PX_MS) {
        this.cpuAcc -= CPU_PX_MS;
        const next = this.done().indexOf(false);
        if (next < 0) break;
        this.done.update((d) => d.map((v, i) => v || i === next));
        this.busyPx.set(next + 1 < total ? next + 1 : -1);
      }
    }

    if (this.done().every(Boolean)) {
      this.running.set(false);
      this.busyWg.set([]);
      this.busyPx.set(-1);
      const ms = this.elapsed();
      const s = (ms / 1000).toFixed(2);
      const gpu = this.mode() === 'gpu';
      if (gpu) this.lastGpu.set(ms);
      else this.lastCpu.set(ms);
      this.msg.set((t) => (gpu ? t.doneGpu(s) : t.doneCpu(s, total)));
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  private resetRun(): void {
    cancelAnimationFrame(this.rafId);
    this.done.set(new Array(IMG_W * IMG_H).fill(false));
    this.busyWg.set([]);
    this.busyPx.set(-1);
    this.elapsed.set(0);
    this.nextWg = 0;
    this.wgT = 0;
    this.cpuAcc = 0;
  }

  reset(): void {
    this.running.set(false);
    this.resetRun();
    this.msg.set(null);
  }

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : t.idle(this.info());
  });

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
