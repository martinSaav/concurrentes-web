import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface Edge {
  from: string;
  to: string;
}

interface Probe {
  path: string[]; // nodos por los que ya pasó
  idx: number; // tramo actual
  t: number; // 0..1 dentro del tramo
  origin: string;
}

const NODES = ['P1', 'R1', 'P2', 'R2', 'P3', 'R3', 'P4', 'R4'];

const PRESETS: Record<string, Edge[]> = {
  deadlock: [
    { from: 'R1', to: 'P1' },
    { from: 'P1', to: 'R2' },
    { from: 'R2', to: 'P2' },
    { from: 'P2', to: 'R1' },
  ],
  ok: [
    { from: 'R1', to: 'P1' },
    { from: 'P1', to: 'R2' },
    { from: 'R2', to: 'P2' },
    { from: 'R3', to: 'P3' },
  ],
  big: [
    { from: 'R1', to: 'P1' },
    { from: 'P1', to: 'R2' },
    { from: 'R2', to: 'P2' },
    { from: 'P2', to: 'R3' },
    { from: 'R3', to: 'P3' },
    { from: 'P3', to: 'R4' },
    { from: 'R4', to: 'P4' },
    { from: 'P4', to: 'R1' },
  ],
};

const ES = {
  ...COMMON_ES,
  title: 'Grafo de espera: buscar el ciclo',
  caption:
    'Click en un <strong>proceso</strong> y luego en un <strong>recurso</strong> (o al revés) para crear o borrar una arista.',
  sample: 'Grafo de ejemplo',
  presetDeadlock: 'Deadlock clásico',
  presetOk: 'Sin deadlock',
  presetBig: 'Ciclo de 4',
  clear: 'Limpiar',
  legend: 'leyenda',
  legendItems: [
    '<span class="k circle"></span> proceso',
    '<span class="k square"></span> recurso',
    '<span class="k circle wait"></span> proceso <em>bloqueado</em> (espera)',
    '<span class="k circle cyc"></span> en el <em>ciclo</em>: deadlock',
    '<span class="k line wait"></span> P→R: <em>espera</em> el recurso',
    '<span class="k line"></span> R→P: <em>asignado</em> al proceso',
  ],
  edgeChasing: 'edge chasing (distribuido)',
  edgeNote:
    'Nadie ve el grafo completo: cada nodo conoce solo sus aristas. Un proceso bloqueado manda un <strong>probe</strong> al que tiene el recurso, y este lo reenvía. <strong>Si el probe vuelve al que lo lanzó, hay ciclo.</strong>',
  launch: 'Lanzar probe',
  state: 'estado',
  edges: 'aristas',
  blocked: 'procesos bloqueados',
  yes: 'SÍ',
  no: 'no',
  cycle: 'ciclo',
  idle:
    'Un <strong>ciclo</strong> en este grafo es exactamente la <strong>espera circular</strong> de Coffman: cada uno retiene algo que el siguiente necesita. Probá los presets, o armá tu propio grafo.',
  selected: (n: string, proc: boolean) =>
    `Seleccionaste <strong>${n}</strong>. Ahora clickeá ${proc ? 'un recurso (R) para decir que lo espera' : 'un proceso (P) para asignárselo'}.`,
  removed: (a: string, b: string) => `Borrada la arista ${a} → ${b}.`,
  waits: (p: string, r: string) => `<strong>${p} espera ${r}</strong>: se bloquea hasta que se libere.`,
  holds: (p: string, r: string, before?: string) =>
    `<strong>${p} tiene ${r}</strong>: el recurso le está asignado.` +
    (before ? ` Cada recurso es de uno solo, así que ${before} deja de tenerlo.` : ''),
  deadlock: (c: string) =>
    `<strong>Deadlock</strong>: hay un ciclo <code>${c}</code>. Cada uno retiene algo que el siguiente necesita: la <strong>espera circular</strong> de Coffman. Para romperlo hay que abortar a alguien (la "víctima") o quitarle el recurso.`,
  presetCycle: (c: string) =>
    `Ciclo <code>${c}</code>: deadlock. Probá borrar una arista (click en sus dos nodos) para romperlo.`,
  presetNoCycle: 'Sin ciclos: no hay deadlock. Todos los procesos pueden eventualmente avanzar.',
  cleared: 'Grafo vacío. Armá el tuyo: click en un proceso y después en un recurso.',
  nodeAria: (n: string, proc: boolean) => `${n}: ${proc ? 'proceso' : 'recurso'}`,
  nowhere: (o: string) => `El probe de ${o} no tiene a quién seguir: no está esperando a nadie.`,
  launched: (o: string) => `<strong>${o}</strong> lanza un probe siguiendo su cadena de espera…`,
  back: (o: string) =>
    `El probe <strong>volvió a ${o}</strong>, que fue quien lo lanzó → hay un <strong>ciclo</strong>: deadlock confirmado. Así se detecta sin que nadie conozca el grafo completo.`,
  stopped: (n: string, o: string) =>
    `El probe se reenvió por todas las aristas y llegó hasta <strong>${n}</strong>, donde se corta la cadena (nadie más está esperando). Nunca volvió a <strong>${o}</strong> → <strong>no hay ciclo</strong> que pase por ${o}.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Wait-for graph: find the cycle',
  caption:
    'Click a <strong>process</strong> and then a <strong>resource</strong> (or the other way round) to add or remove an edge.',
  sample: 'Sample graph',
  presetDeadlock: 'Classic deadlock',
  presetOk: 'No deadlock',
  presetBig: '4-cycle',
  clear: 'Clear',
  legend: 'legend',
  legendItems: [
    '<span class="k circle"></span> process',
    '<span class="k square"></span> resource',
    '<span class="k circle wait"></span> <em>blocked</em> process (waiting)',
    '<span class="k circle cyc"></span> in the <em>cycle</em>: deadlock',
    '<span class="k line wait"></span> P→R: <em>waits for</em> the resource',
    '<span class="k line"></span> R→P: <em>assigned</em> to the process',
  ],
  edgeChasing: 'edge chasing (distributed)',
  edgeNote:
    'Nobody sees the whole graph: each node only knows its own edges. A blocked process sends a <strong>probe</strong> to whoever holds the resource, and that one forwards it. <strong>If the probe comes back to the one that sent it, there is a cycle.</strong>',
  launch: 'Send probe',
  state: 'state',
  edges: 'edges',
  blocked: 'blocked processes',
  yes: 'YES',
  no: 'no',
  cycle: 'cycle',
  idle:
    "A <strong>cycle</strong> in this graph is exactly Coffman's <strong>circular wait</strong>: each one holds something the next one needs. Try the presets, or build your own graph.",
  selected: (n, proc) =>
    `You selected <strong>${n}</strong>. Now click ${proc ? 'a resource (R) to say it waits for it' : 'a process (P) to assign it'}.`,
  removed: (a, b) => `Removed the edge ${a} → ${b}.`,
  waits: (p, r) => `<strong>${p} waits for ${r}</strong>: it blocks until it is released.`,
  holds: (p, r, before) =>
    `<strong>${p} holds ${r}</strong>: the resource is assigned to it.` +
    (before ? ` Each resource has a single owner, so ${before} no longer holds it.` : ''),
  deadlock: (c) =>
    `<strong>Deadlock</strong>: there is a cycle <code>${c}</code>. Each one holds something the next one needs: Coffman's <strong>circular wait</strong>. To break it you have to abort someone (the "victim") or take the resource away.`,
  presetCycle: (c) =>
    `Cycle <code>${c}</code>: deadlock. Try removing an edge (click its two nodes) to break it.`,
  presetNoCycle: 'No cycles: no deadlock. Every process can eventually make progress.',
  cleared: 'Empty graph. Build your own: click a process and then a resource.',
  nodeAria: (n, proc) => `${n}: ${proc ? 'process' : 'resource'}`,
  nowhere: (o) => `${o}'s probe has nobody to follow: it isn't waiting for anyone.`,
  launched: (o) => `<strong>${o}</strong> sends a probe along its wait chain…`,
  back: (o) =>
    `The probe <strong>came back to ${o}</strong>, the one that sent it → there is a <strong>cycle</strong>: deadlock confirmed. That's how it is detected without anyone knowing the whole graph.`,
  stopped: (n, o) =>
    `The probe was forwarded along every edge and got as far as <strong>${n}</strong>, where the chain stops (nobody else is waiting). It never came back to <strong>${o}</strong> → <strong>no cycle</strong> goes through ${o}.`,
};

type Text = typeof ES;

/**
 * Grafo de espera de recursos: P→R significa "el proceso espera ese recurso",
 * R→P significa "el recurso está asignado a ese proceso". Un CICLO = deadlock.
 * Incluye el edge chasing distribuido (probes que recorren la cadena).
 */
@Component({
  selector: 'app-waitgraph-detail',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="t().caption"></div>
        </div>
        <div class="controls">
          <div class="seg" role="group" [attr.aria-label]="t().sample">
            <button type="button" [class.on]="presetId() === 'deadlock'" (click)="preset('deadlock')">{{ t().presetDeadlock }}</button>
            <button type="button" [class.on]="presetId() === 'ok'" (click)="preset('ok')">{{ t().presetOk }}</button>
            <button type="button" [class.on]="presetId() === 'big'" (click)="preset('big')">{{ t().presetBig }}</button>
          </div>
          <button type="button" class="btn" (click)="clear()"><app-icon name="reset" /> {{ t().clear }}</button>
        </div>
      </div>

      <div class="board">
        <div class="stage" [class.dead]="cycle().length > 0">
          <svg viewBox="0 0 100 100">
            <defs>
              <marker id="warrow" viewBox="0 0 8 8" markerWidth="4" markerHeight="4" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="#8b97a6" />
              </marker>
              <marker id="wcyc" viewBox="0 0 8 8" markerWidth="4" markerHeight="4" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="#ef5350" />
              </marker>
            </defs>

            <!-- aristas -->
            @for (e of edges(); track e.from + e.to) {
              <line
                [attr.x1]="ex(e, true)" [attr.y1]="ey(e, true)"
                [attr.x2]="ex(e, false)" [attr.y2]="ey(e, false)"
                class="edge" [class.incyc]="inCycle(e)" [class.wait]="isProc(e.from)"
                [attr.marker-end]="inCycle(e) ? 'url(#wcyc)' : 'url(#warrow)'"
              />
            }

            <!-- probe en vuelo -->
            @if (probe(); as p) {
              <circle [attr.cx]="probeX(p)" [attr.cy]="probeY(p)" r="2.2" fill="#4c8dff" stroke="#121820" stroke-width="0.6" />
              <text [attr.x]="probeX(p)" [attr.y]="probeY(p) - 3.4" text-anchor="middle"
                    font-size="3" fill="#9cc0ff" font-weight="700" class="halo">probe</text>
            }

            <!-- nodos -->
            @for (n of nodes; track n; let i = $index) {
              <g class="node" role="button" tabindex="0" [attr.aria-label]="t().nodeAria(n, isProc(n))"
                 [attr.aria-pressed]="selected() === n"
                 (click)="clickNode(n)" (keydown.enter)="clickNode(n)"
                 (keydown.space)="clickNode(n); $event.preventDefault()">
                @if (isProc(n)) {
                  <circle [attr.cx]="nx(i)" [attr.cy]="ny(i)" r="6.5"
                          [attr.fill]="fill(n)" [attr.stroke]="stroke(n)" [attr.stroke-width]="selected() === n ? 1.2 : 0.7"
                          [attr.stroke-dasharray]="dash(n)" />
                } @else {
                  <rect [attr.x]="nx(i) - 5.6" [attr.y]="ny(i) - 5.6" width="11.2" height="11.2" rx="1.4"
                        [attr.fill]="fill(n)" [attr.stroke]="stroke(n)" [attr.stroke-width]="selected() === n ? 1.2 : 0.7" />
                }
                <text [attr.x]="nx(i)" [attr.y]="ny(i) + 1.5" text-anchor="middle" class="nl">{{ n }}</text>
              </g>
            }
          </svg>
        </div>

        <div class="side">
          <div class="panel">
            <div class="p-title">{{ t().legend }}</div>
            @for (item of t().legendItems; track $index) {
              <div class="lg" [innerHTML]="item"></div>
            }
          </div>

          <div class="panel">
            <div class="p-title">{{ t().edgeChasing }}</div>
            <div class="p-note" [innerHTML]="t().edgeNote"></div>
            <button type="button" class="btn primary probe" (click)="launchProbe()" [disabled]="running() || blockedProcs().length === 0">
              <app-icon name="play" /> {{ t().launch }}
            </button>
          </div>

          <div class="panel">
            <div class="p-title">{{ t().state }}</div>
            <div class="cmp"><span>{{ t().edges }}</span><strong>{{ edges().length }}</strong></div>
            <div class="cmp"><span>{{ t().blocked }}</span><strong>{{ blockedProcs().length }}</strong></div>
            <div class="cmp">
              <span>deadlock</span>
              <strong [class.bad-t]="cycle().length > 0" [class.ok-t]="cycle().length === 0">
                {{ cycle().length > 0 ? t().yes : t().no }}
              </strong>
            </div>
          </div>
        </div>
      </div>

      @if (cycle().length > 0) {
        <div class="alert"><span class="chip dead">DEADLOCK</span> {{ t().cycle }}: {{ cycleLabel() }}</div>
      }

      <div class="status" [class.idle]="!msg()">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    .probe { width: 100%; margin-top: 8px; }

    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; justify-content: center; transition: border-color 0.3s; }
    .stage.dead { border-color: var(--st-dead); }
    .stage svg { display: block; width: 100%; max-width: 400px; height: auto; margin: 0 auto; }
    .node { cursor: pointer; }
    .node:focus-visible > :first-child { stroke: #fff; stroke-width: 1.2; }
    .nl { fill: #e6e9f0; font-size: 3.4px; font-weight: 800; font-family: Consolas, monospace; }
    .halo { paint-order: stroke; stroke: #121820; stroke-width: 0.8px; }
    .edge { stroke: var(--st-idle); stroke-width: 0.45; }
    .edge.wait { stroke-dasharray: 1.6 1.2; }
    .edge.incyc { stroke: var(--st-dead); stroke-width: 0.75; }
    .alert { justify-content: center; margin-top: 12px; font-family: Consolas, monospace; }

    .side { width: 236px; flex-shrink: 0; gap: 8px; }
    .lg { display: flex; align-items: center; gap: 8px; font-size: 0.72rem; color: var(--text-dim); margin-bottom: 4px; }
    .lg em { color: var(--text); font-style: normal; }
    .k { display: inline-block; flex-shrink: 0; }
    .k.circle { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--st-idle); background: var(--w-card); }
    .k.circle.wait { border: 1.5px dashed var(--st-wait); background: var(--st-wait-bg); }
    .k.circle.cyc { border-color: var(--st-dead); background: var(--st-dead-bg); }
    .k.square { width: 12px; height: 12px; border-radius: 2px; border: 1.5px solid var(--st-idle); background: var(--w-card); }
    .k.line { width: 16px; height: 0; border-top: 2px solid var(--st-idle); }
    .k.line.wait { border-top-style: dashed; }
    .cmp { display: flex; justify-content: space-between; font-size: 0.76rem; color: var(--text-dim); padding: 2px 0; }
    .cmp strong { font-family: Consolas, monospace; color: var(--text); }
    .bad-t { color: var(--st-dead-fg) !important; }
    .ok-t { color: var(--st-ok-fg) !important; }

    @media (max-width: 720px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
    }
  `,
})
export class WaitgraphDetail implements OnDestroy {
  readonly nodes = NODES;

  readonly edges = signal<Edge[]>(PRESETS['deadlock']);
  readonly selected = signal<string | null>(null);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : t.idle;
  });
  readonly probe = signal<Probe | null>(null);
  readonly running = signal(false);
  /** preset cargado (se apaga en cuanto editás el grafo) */
  readonly presetId = signal<string | null>('deadlock');

  isProc(id: string): boolean {
    return id.startsWith('P');
  }

  /** procesos que están esperando algún recurso */
  readonly blockedProcs = computed(() =>
    this.nodes.filter((n) => this.isProc(n) && this.edges().some((e) => e.from === n)),
  );

  /** ciclo detectado (lista de nodos), vacío si no hay */
  readonly cycle = computed<string[]>(() => {
    const adj = new Map<string, string[]>();
    for (const e of this.edges()) {
      if (!adj.has(e.from)) adj.set(e.from, []);
      adj.get(e.from)!.push(e.to);
    }
    const state = new Map<string, number>(); // 0 = sin visitar, 1 = en curso, 2 = listo
    const stack: string[] = [];
    let found: string[] = [];

    const dfs = (u: string): boolean => {
      state.set(u, 1);
      stack.push(u);
      for (const v of adj.get(u) ?? []) {
        const st = state.get(v) ?? 0;
        if (st === 1) {
          // ciclo: desde v hasta el tope del stack
          const i = stack.indexOf(v);
          found = stack.slice(i);
          return true;
        }
        if (st === 0 && dfs(v)) return true;
      }
      stack.pop();
      state.set(u, 2);
      return false;
    };

    for (const n of this.nodes) {
      if ((state.get(n) ?? 0) === 0 && dfs(n)) break;
    }
    return found;
  });

  readonly cycleLabel = computed(() => {
    const c = this.cycle();
    return c.length ? [...c, c[0]].join(' → ') : '';
  });

  inCycle(e: Edge): boolean {
    const c = this.cycle();
    if (c.length === 0) return false;
    for (let i = 0; i < c.length; i++) {
      const a = c[i];
      const b = c[(i + 1) % c.length];
      if (e.from === a && e.to === b) return true;
    }
    return false;
  }

  /* --- geometría: los 8 nodos en círculo, alternando P y R --- */
  nx(i: number): number {
    return 50 + 34 * Math.cos((i * 2 * Math.PI) / NODES.length - Math.PI / 2);
  }
  ny(i: number): number {
    return 50 + 34 * Math.sin((i * 2 * Math.PI) / NODES.length - Math.PI / 2);
  }
  private pos(id: string): { x: number; y: number } {
    const i = NODES.indexOf(id);
    return { x: this.nx(i), y: this.ny(i) };
  }
  ex(e: Edge, start: boolean): number {
    const f = this.pos(e.from);
    const t = this.pos(e.to);
    const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
    const r = 7.6;
    return start ? f.x + ((t.x - f.x) / d) * r : t.x - ((t.x - f.x) / d) * r;
  }
  ey(e: Edge, start: boolean): number {
    const f = this.pos(e.from);
    const t = this.pos(e.to);
    const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
    const r = 7.6;
    return start ? f.y + ((t.y - f.y) / d) * r : t.y - ((t.y - f.y) / d) * r;
  }

  /* color = estado: en el ciclo (rojo), proceso bloqueado esperando (ámbar), libre (gris);
     el nodo seleccionado se marca con borde blanco grueso */
  fill(n: string): string {
    if (this.cycle().includes(n)) return '#2a1518';
    if (this.blockedProcs().includes(n)) return '#241c0c';
    return '#161c24';
  }
  stroke(n: string): string {
    if (this.selected() === n) return '#e6edf3';
    if (this.cycle().includes(n)) return '#ef5350';
    if (this.blockedProcs().includes(n)) return '#e0a43a';
    return '#8b97a6';
  }
  dash(n: string): string | null {
    return this.blockedProcs().includes(n) && !this.cycle().includes(n) && this.selected() !== n ? '1.6 1' : null;
  }

  clickNode(n: string): void {
    const sel = this.selected();
    if (sel === n) {
      this.selected.set(null);
      this.msg.set(null);
      return;
    }
    if (sel === null || this.isProc(sel) === this.isProc(n)) {
      // el primer nodo, u otro del mismo tipo: queda seleccionado este
      this.selected.set(n);
      const proc = this.isProc(n);
      this.msg.set((t) => t.selected(n, proc));
      return;
    }
    // crear o borrar la arista sel → n; un probe en viaje sigue el grafo de antes, así que se corta
    this.stopProbe();
    const exists = this.edges().some((e) => e.from === sel && e.to === n);
    this.presetId.set(null);
    if (exists) {
      this.edges.update((es) => es.filter((e) => !(e.from === sel && e.to === n)));
      this.msg.set((t) => t.removed(sel, n));
    } else {
      const proc = this.isProc(sel);
      // con más de un dueño por recurso, un ciclo no alcanza para que haya deadlock
      const before = proc ? undefined : this.edges().find((e) => e.from === sel)?.to;
      this.edges.update((es) => [...es.filter((e) => proc || e.from !== sel), { from: sel, to: n }]);
      this.msg.set((t) => (proc ? t.waits(sel, n) : t.holds(n, sel, before)));
    }
    this.selected.set(null);
    this.checkCycle();
  }

  private checkCycle(): void {
    const c = this.cycle();
    if (c.length > 0) {
      const label = [...c, c[0]].join(' → ');
      this.msg.set((t) => t.deadlock(label));
    }
  }

  preset(k: string): void {
    this.stopProbe();
    this.presetId.set(k);
    this.edges.set([...PRESETS[k]]);
    this.selected.set(null);
    const c = this.cycle();
    const label = c.length > 0 ? [...c, c[0]].join(' → ') : null;
    this.msg.set((t) => (label ? t.presetCycle(label) : t.presetNoCycle));
  }

  clear(): void {
    this.stopProbe();
    this.presetId.set(null);
    this.edges.set([]);
    this.selected.set(null);
    this.msg.set((t) => t.cleared);
  }

  /* --- edge chasing --- */
  private rafId = 0;
  private lastTs = 0;

  private fadeTimer: ReturnType<typeof setTimeout> | undefined;

  launchProbe(): void {
    if (this.running()) return;
    clearTimeout(this.fadeTimer);
    // si hay un ciclo, lo lanza un proceso que está en él: solo a ese le vuelve su probe
    const origin = this.cycle().find((n) => this.isProc(n)) ?? this.blockedProcs()[0];
    if (!origin) return;
    const path = this.probePath(origin);
    if (path.length < 2) {
      this.msg.set((t) => t.nowhere(origin));
      return;
    }
    this.probe.set({ path, idx: 0, t: 0, origin });
    this.running.set(true);
    this.lastTs = performance.now();
    this.msg.set((t) => t.launched(origin));
    this.rafId = requestAnimationFrame(this.tick);
  }

  /**
   * El probe se reenvía por TODAS las aristas salientes. Para animarlo se elige una rama:
   * la que vuelve al origen si existe; si no, la más larga (termina donde nadie espera).
   */
  private probePath(origin: string): string[] {
    const edges = this.edges();
    let longest: string[] = [origin];
    const dfs = (path: string[]): string[] | null => {
      if (path.length > longest.length) longest = path;
      const cur = path[path.length - 1];
      for (const e of edges) {
        if (e.from !== cur) continue;
        if (e.to === origin) return [...path, origin];
        if (path.includes(e.to)) continue;
        const found = dfs([...path, e.to]);
        if (found) return found;
      }
      return null;
    };
    return dfs([origin]) ?? longest;
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    const p = this.probe();
    if (!p) {
      this.running.set(false);
      return;
    }
    const nt = p.t + dt / 700;
    if (nt >= 1) {
      const nextIdx = p.idx + 1;
      const arrived = p.path[nextIdx];
      if (nextIdx >= p.path.length - 1) {
        // fin del recorrido
        this.probe.set({ ...p, idx: nextIdx - 1, t: 1 });
        this.running.set(false);
        if (arrived === p.origin) {
          const o = p.origin;
          this.msg.set((t) => t.back(o));
        } else {
          const o = p.origin;
          this.msg.set((t) => t.stopped(arrived, o));
        }
        this.fadeTimer = setTimeout(() => this.probe.set(null), 1200);
        return;
      }
      this.probe.set({ ...p, idx: nextIdx, t: 0 });
    } else {
      this.probe.set({ ...p, t: nt });
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  probeX(p: Probe): number {
    const a = this.pos(p.path[p.idx]);
    const b = this.pos(p.path[Math.min(p.idx + 1, p.path.length - 1)]);
    return a.x + (b.x - a.x) * p.t;
  }
  probeY(p: Probe): number {
    const a = this.pos(p.path[p.idx]);
    const b = this.pos(p.path[Math.min(p.idx + 1, p.path.length - 1)]);
    return a.y + (b.y - a.y) * p.t;
  }

  private stopProbe(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.fadeTimer);
    this.probe.set(null);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.fadeTimer);
  }
}
