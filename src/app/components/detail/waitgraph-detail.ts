import { ChangeDetectionStrategy, Component, OnDestroy, computed, signal } from '@angular/core';
import { Icon } from '../kit/icon';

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
          <div class="title">Grafo de espera: buscar el ciclo</div>
          <div class="caption">
            Click en un <strong>proceso</strong> y luego en un <strong>recurso</strong> (o al revés) para crear o borrar una arista.
          </div>
        </div>
        <div class="controls">
          <div class="seg" role="group" aria-label="Grafo de ejemplo">
            <button type="button" [class.on]="presetId() === 'deadlock'" (click)="preset('deadlock')">Deadlock clásico</button>
            <button type="button" [class.on]="presetId() === 'ok'" (click)="preset('ok')">Sin deadlock</button>
            <button type="button" [class.on]="presetId() === 'big'" (click)="preset('big')">Ciclo de 4</button>
          </div>
          <button type="button" class="btn" (click)="clear()"><app-icon name="reset" /> Limpiar</button>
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
              <g class="node" (click)="clickNode(n)">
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
            <div class="p-title">leyenda</div>
            <div class="lg"><span class="k circle"></span> proceso</div>
            <div class="lg"><span class="k square"></span> recurso</div>
            <div class="lg"><span class="k circle wait"></span> proceso <em>bloqueado</em> (espera)</div>
            <div class="lg"><span class="k circle cyc"></span> en el <em>ciclo</em>: deadlock</div>
            <div class="lg"><span class="k line wait"></span> P→R: <em>espera</em> el recurso</div>
            <div class="lg"><span class="k line"></span> R→P: <em>asignado</em> al proceso</div>
          </div>

          <div class="panel">
            <div class="p-title">edge chasing (distribuido)</div>
            <div class="p-note">
              Nadie ve el grafo completo: cada nodo conoce solo sus aristas. Un proceso
              bloqueado manda un <strong>probe</strong> al que tiene el recurso, y este lo
              reenvía. <strong>Si el probe vuelve al que lo lanzó, hay ciclo.</strong>
            </div>
            <button type="button" class="btn primary probe" (click)="launchProbe()" [disabled]="running() || blockedProcs().length === 0">
              <app-icon name="play" /> Lanzar probe
            </button>
          </div>

          <div class="panel">
            <div class="p-title">estado</div>
            <div class="cmp"><span>aristas</span><strong>{{ edges().length }}</strong></div>
            <div class="cmp"><span>procesos bloqueados</span><strong>{{ blockedProcs().length }}</strong></div>
            <div class="cmp">
              <span>deadlock</span>
              <strong [class.bad-t]="cycle().length > 0" [class.ok-t]="cycle().length === 0">
                {{ cycle().length > 0 ? 'SÍ' : 'no' }}
              </strong>
            </div>
          </div>
        </div>
      </div>

      @if (cycle().length > 0) {
        <div class="alert"><span class="chip dead">DEADLOCK</span> ciclo: {{ cycleLabel() }}</div>
      }

      <div class="status" [class.idle]="!msg()">
        @if (msg(); as m) {
          <span [innerHTML]="m"></span>
        } @else {
          Un <strong>ciclo</strong> en este grafo es exactamente la <strong>espera circular</strong> de
          Coffman: cada uno retiene algo que el siguiente necesita. Probá los presets, o armá tu propio grafo.
        }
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
  readonly msg = signal<string | null>(null);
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
    if (sel === null) {
      this.selected.set(n);
      this.msg.set(
        `Seleccionaste <strong>${n}</strong>. Ahora clickeá ${this.isProc(n) ? 'un recurso (R) para decir que lo espera' : 'un proceso (P) para asignárselo'}.`,
      );
      return;
    }
    if (sel === n) {
      this.selected.set(null);
      this.msg.set(null);
      return;
    }
    if (this.isProc(sel) === this.isProc(n)) {
      // mismo tipo: cambio de selección
      this.selected.set(n);
      return;
    }
    // crear o borrar la arista sel → n
    const exists = this.edges().some((e) => e.from === sel && e.to === n);
    this.presetId.set(null);
    if (exists) {
      this.edges.update((es) => es.filter((e) => !(e.from === sel && e.to === n)));
      this.msg.set(`Borrada la arista ${sel} → ${n}.`);
    } else {
      this.edges.update((es) => [...es, { from: sel, to: n }]);
      this.msg.set(
        this.isProc(sel)
          ? `<strong>${sel} espera ${n}</strong>: se bloquea hasta que se libere.`
          : `<strong>${n} tiene ${sel}</strong>: el recurso le está asignado.`,
      );
    }
    this.selected.set(null);
    this.checkCycle();
  }

  private checkCycle(): void {
    const c = this.cycle();
    if (c.length > 0) {
      this.msg.set(
        `<strong>Deadlock</strong>: hay un ciclo <code>${[...c, c[0]].join(' → ')}</code>. Cada uno retiene algo que el siguiente necesita — la <strong>espera circular</strong> de Coffman. Para romperlo hay que abortar a alguien (la "víctima") o quitarle el recurso.`,
      );
    }
  }

  preset(k: string): void {
    this.stopProbe();
    this.presetId.set(k);
    this.edges.set([...PRESETS[k]]);
    this.selected.set(null);
    const c = this.cycle();
    this.msg.set(
      c.length > 0
        ? `Ciclo <code>${[...c, c[0]].join(' → ')}</code>: deadlock. Probá borrar una arista (click en sus dos nodos) para romperlo.`
        : 'Sin ciclos: no hay deadlock. Todos los procesos pueden eventualmente avanzar.',
    );
  }

  clear(): void {
    this.stopProbe();
    this.presetId.set(null);
    this.edges.set([]);
    this.selected.set(null);
    this.msg.set('Grafo vacío. Armá el tuyo: click en un proceso y después en un recurso.');
  }

  /* --- edge chasing --- */
  private rafId = 0;
  private lastTs = 0;

  launchProbe(): void {
    const origin = this.blockedProcs()[0];
    if (!origin) return;
    // el probe sigue la cadena de espera mientras pueda
    const path: string[] = [origin];
    let cur = origin;
    for (let k = 0; k < 12; k++) {
      const next = this.edges().find((e) => e.from === cur)?.to;
      if (!next) break;
      path.push(next);
      if (next === origin) break;
      cur = next;
    }
    if (path.length < 2) {
      this.msg.set(`El probe de ${origin} no tiene a quién seguir: no está esperando a nadie.`);
      return;
    }
    this.probe.set({ path, idx: 0, t: 0, origin });
    this.running.set(true);
    this.lastTs = performance.now();
    this.msg.set(`<strong>${origin}</strong> lanza un probe siguiendo su cadena de espera…`);
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    const p = this.probe();
    if (!p) return;
    const nt = p.t + dt / 700;
    if (nt >= 1) {
      const nextIdx = p.idx + 1;
      const arrived = p.path[nextIdx];
      if (nextIdx >= p.path.length - 1) {
        // fin del recorrido
        this.probe.set({ ...p, idx: nextIdx - 1, t: 1 });
        this.running.set(false);
        if (arrived === p.origin) {
          this.msg.set(
            `El probe <strong>volvió a ${p.origin}</strong>, que fue quien lo lanzó → hay un <strong>ciclo</strong>: deadlock confirmado. Así se detecta sin que nadie conozca el grafo completo.`,
          );
        } else {
          this.msg.set(
            `El probe llegó a <strong>${arrived}</strong> y ahí se corta la cadena (nadie más está esperando). <strong>No hay ciclo</strong> → no hay deadlock.`,
          );
        }
        setTimeout(() => this.probe.set(null), 1200);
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
    this.probe.set(null);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
