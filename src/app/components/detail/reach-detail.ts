import { ChangeDetectionStrategy, Component, OnInit, computed, input, signal } from '@angular/core';
import { Icon } from '../kit/icon';
import { barReach } from '../kit/net';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

interface RNet {
  id: string;
  name: string;
  desc: string;
  placeIds: string[];
  m0: number[];
  // transición: [consume por lugar, produce por lugar, lugares que inhiben (deben estar vacíos)]
  // y dónde va su etiqueta: a la derecha (default), a la izquierda o abajo, según por dónde pasan los arcos
  trans: { id: string; in: number[]; out: number[]; inh?: number[]; x: number; y: number; lp?: 'l' | 'b' }[];
  places: { x: number; y: number; lp?: 'b' }[]; // lp: etiqueta abajo, si arriba taparía la punta de un arco
  arcs: RArc[];
  /** grafo profundo: va debajo de la red, a todo el ancho */
  stack?: boolean;
}

interface RArc {
  from: number | string; // índice de lugar o id de transición
  to: number | string;
  w?: number;
  inhib?: boolean;
  /** rodea la red: x de los puntos de control, si en línea recta pasaría por detrás de otro nodo */
  around?: number;
}

/** Ejemplo 1 de la teórica: red cíclica, 5 marcados alcanzables, acotada */
const NET_EJ1: RNet = {
  id: 'ej1',
  name: 'Ejemplo 1 (acotada)',
  desc: 'La red cíclica de la teórica: 5 lugares, 5 transiciones. Su grafo de alcance tiene exactamente 5 marcados y siempre se puede volver a M0 (viva y reversible).',
  placeIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
  m0: [1, 0, 0, 0, 0],
  trans: [
    { id: 't1', in: [1, 0, 0, 0, 0], out: [0, 1, 1, 0, 0], x: 50, y: 28 },
    { id: 't2', in: [0, 1, 0, 0, 0], out: [0, 0, 0, 1, 0], x: 28, y: 58 },
    { id: 't3', in: [0, 0, 1, 0, 0], out: [0, 0, 0, 0, 1], x: 72, y: 58 },
    { id: 't4', in: [0, 0, 0, 1, 0], out: [0, 1, 0, 0, 0], x: 10, y: 52 },
    { id: 't5', in: [0, 0, 0, 1, 1], out: [1, 0, 0, 0, 0], x: 50, y: 90, lp: 'b' },
  ],
  places: [
    { x: 50, y: 14 },
    { x: 28, y: 42 },
    { x: 72, y: 42 },
    { x: 28, y: 74, lp: 'b' },
    { x: 72, y: 74, lp: 'b' },
  ],
  arcs: [
    { from: 0, to: 't1' }, { from: 't1', to: 1 }, { from: 't1', to: 2 },
    { from: 1, to: 't2' }, { from: 't2', to: 3 },
    { from: 2, to: 't3' }, { from: 't3', to: 4 },
    { from: 3, to: 't4' }, { from: 't4', to: 1 },
    { from: 3, to: 't5' }, { from: 4, to: 't5' }, { from: 't5', to: 0, around: 110 },
  ],
};

/** Ejemplo 2 de la teórica: p2 crece sin límite → red NO acotada */
const NET_EJ2: RNet = {
  id: 'ej2',
  name: 'Ejemplo 2 (NO acotada)',
  desc: 'El Ejemplo 2 de la teórica: t1 devuelve el token a p1 Y agrega uno a p2, así que p2 puede crecer sin límite. Su grafo de alcance es INFINITO: la red no es acotada.',
  placeIds: ['p1', 'p2', 'p3'],
  m0: [1, 0, 0],
  trans: [
    { id: 't1', in: [1, 0, 0], out: [1, 1, 0], x: 30, y: 22, lp: 'b' },
    { id: 't2', in: [1, 0, 0], out: [0, 0, 1], x: 30, y: 62, lp: 'b' },
    { id: 't3', in: [0, 0, 1], out: [1, 0, 0], x: 70, y: 82 },
    { id: 't4', in: [0, 1, 1], out: [0, 0, 1], x: 70, y: 42 },
  ],
  places: [
    { x: 12, y: 42 },
    { x: 60, y: 12 },
    { x: 60, y: 62 },
  ],
  arcs: [
    { from: 0, to: 't1' }, { from: 't1', to: 0 }, { from: 't1', to: 1 },
    { from: 0, to: 't2' }, { from: 't2', to: 2 },
    { from: 2, to: 't3' }, { from: 't3', to: 0 },
    { from: 1, to: 't4' }, { from: 2, to: 't4' }, { from: 't4', to: 2 },
  ],
};

/** final 3/2/2026: estación de carga. Marcado (esp, lib, carg, cupo, fin) */
const NET_CARGA: RNet = {
  id: 'carga',
  name: 'Estación de carga (final)',
  desc: 'Lugares: esp = vehículos esperando, lib = surtidores libres, carg = cargando, cupo = cargas que quedan antes del mantenimiento, fin = cargas finalizadas. t1 = iniciar carga, t2 = finalizar carga, t3 = mantenimiento (peso 4 desde fin, inhibida por carg).',
  placeIds: ['esp', 'lib', 'carg', 'cupo', 'fin'],
  m0: [3, 2, 0, 4, 0],
  trans: [
    { id: 't1', in: [1, 1, 0, 1, 0], out: [0, 0, 1, 0, 0], x: 30, y: 52, lp: 'l' },
    { id: 't2', in: [0, 0, 1, 0, 0], out: [1, 1, 0, 0, 1], x: 70, y: 52 },
    { id: 't3', in: [0, 0, 0, 0, 4], out: [0, 0, 0, 4, 0], inh: [2], x: 50, y: 88, lp: 'b' },
  ],
  places: [
    { x: 50, y: 12 },
    { x: 50, y: 32 },
    { x: 50, y: 52 },
    { x: 14, y: 82 },
    { x: 86, y: 82 },
  ],
  arcs: [
    { from: 0, to: 't1' }, { from: 1, to: 't1' }, { from: 3, to: 't1' }, { from: 't1', to: 2 },
    { from: 2, to: 't2' }, { from: 't2', to: 0 }, { from: 't2', to: 1 }, { from: 't2', to: 4 },
    { from: 4, to: 't3', w: 4 }, { from: 't3', to: 3, w: 4 }, { from: 2, to: 't3', inhib: true },
  ],
  stack: true,
};

const RNETS = [NET_EJ1, NET_EJ2, NET_CARGA];
const MAX_NODES = 14;

/** habilitada: alcanzan los tokens de cada entrada y los lugares inhibidores están vacíos */
function isEnabled(t: RNet['trans'][number], m: number[]): boolean {
  return t.in.every((need, i) => m[i] >= need) && (t.inh ?? []).every((i) => m[i] === 0);
}
const UNBOUND_LIMIT = 6; // si un lugar pasa este valor, declaramos no acotada

/** textos de una red: nombre, descripción y nombre de cada lugar */
interface NetText {
  name: string;
  desc: string;
  placeIds: string[];
}

const ES = {
  ...COMMON_ES,
  title: 'Grafo de alcance: verificar SIN ejecutar',
  caption: 'Cada nodo es un marcado; cada arista, un disparo. Disparar acá es moverse en el grafo.',
  explore: 'Explorar todo (BFS)',
  /** en castellano, los textos salen de las propias redes */
  nets: Object.fromEntries(RNETS.map((n) => [n.id, { name: n.name, desc: n.desc, placeIds: n.placeIds }])) as Record<string, NetText>,
  theNet: 'la red · marcado',
  graph: (n: number) => `grafo de alcance · ${n} marcado${n === 1 ? '' : 's'}`,
  infinite: '… y sigue creciendo (grafo infinito)',
  idle:
    'Disparar transiciones dibuja el grafo de a un marcado. El BFS lo construye completo: así se verifica <strong>acotación</strong>, <strong>deadlocks</strong> (nodos sin salida) y <strong>reversibilidad</strong> sin correr el programa ni una vez.',
  notEnabled: (tid: string, key: string) => `<strong>${tid}</strong> no está habilitada con el marcado actual (${key}).`,
  fired: (tid: string, from: string, to: string) =>
    `<strong>${tid}</strong>: (${from}) → (${to}). El grafo suma este marcado si es nuevo.`,
  grew: `Un lugar superó los ${UNBOUND_LIMIT} tokens y puede seguir creciendo: la red <strong>NO es acotada</strong>: su grafo de alcance es infinito.`,
  unbounded: (n: number) =>
    `El BFS no termina: hay lugares que crecen sin límite → la red <strong>NO es acotada</strong> y su grafo de alcance es <strong>infinito</strong> (mostramos los primeros ${n}). En el prod-cons esto es un buffer que explota.`,
  bounded: (n: number, d: number) =>
    `Grafo completo: <strong>${n} marcados alcanzables</strong>, <strong>${d} deadlock${d === 1 ? '' : 's'}</strong> (nodos sin salida), acotada (ningún lugar supera ${UNBOUND_LIMIT} tokens). Esto es VERIFICAR: propiedades demostradas para TODAS las ejecuciones posibles.`,
  bfsDone: (n: number) => `BFS terminado: exploró ${n} marcados siguiendo todas las transiciones habilitadas.`,
  bfsCut: (n: number) => `BFS cortado en ${n} marcados: siempre queda alguno nuevo por explorar.`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Reachability graph: verify WITHOUT running',
  caption: 'Each node is a marking; each edge, a firing. Firing here means moving through the graph.',
  explore: 'Explore everything (BFS)',
  nets: {
    ej1: {
      name: 'Example 1 (bounded)',
      desc: 'The cyclic net from the lectures: 5 places, 5 transitions. Its reachability graph has exactly 5 markings and you can always get back to M0 (live and reversible).',
      placeIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
    },
    ej2: {
      name: 'Example 2 (NOT bounded)',
      desc: 'Example 2 from the lectures: t1 returns the token to p1 AND adds one to p2, so p2 can grow without limit. Its reachability graph is INFINITE: the net is not bounded.',
      placeIds: ['p1', 'p2', 'p3'],
    },
    carga: {
      name: 'Charging station (exam)',
      desc: 'Places: wait = vehicles waiting, free = free chargers, chg = charging, quota = charges left before maintenance, done = finished charges. t1 = start charge, t2 = finish charge, t3 = maintenance (weight 4 from done, inhibited by chg).',
      placeIds: ['wait', 'free', 'chg', 'quota', 'done'],
    },
  },
  theNet: 'the net · marking',
  graph: (n) => `reachability graph · ${n} marking${n === 1 ? '' : 's'}`,
  infinite: '… and it keeps growing (infinite graph)',
  idle:
    'Firing transitions draws the graph one marking at a time. BFS builds the whole thing: that is how you verify <strong>boundedness</strong>, <strong>deadlocks</strong> (nodes with no way out) and <strong>reversibility</strong> without running the program even once.',
  notEnabled: (tid, key) => `<strong>${tid}</strong> is not enabled in the current marking (${key}).`,
  fired: (tid, from, to) => `<strong>${tid}</strong>: (${from}) → (${to}). The graph adds this marking if it is new.`,
  grew: `A place went past ${UNBOUND_LIMIT} tokens and can keep growing: the net is <strong>NOT bounded</strong>: its reachability graph is infinite.`,
  unbounded: (n) =>
    `BFS doesn't terminate: some places grow without limit → the net is <strong>NOT bounded</strong> and its reachability graph is <strong>infinite</strong> (showing the first ${n}). In prod-cons, this is a buffer that blows up.`,
  bounded: (n, d) =>
    `Complete graph: <strong>${n} reachable markings</strong>, <strong>${d} deadlock${d === 1 ? '' : 's'}</strong> (nodes with no way out), bounded (no place goes past ${UNBOUND_LIMIT} tokens). This is VERIFYING: properties proven for ALL possible runs.`,
  bfsDone: (n) => `BFS finished: it explored ${n} markings following every enabled transition.`,
  bfsCut: (n) => `BFS cut short at ${n} markings: there is always a new one left to explore.`,
};

type Text = typeof ES;

interface GNode {
  key: string;
  marking: number[];
  depth: number;
  x: number;
  y: number;
}

interface GEdge {
  from: string;
  to: string;
  label: string;
}

/**
 * Grafo de alcance: disparás transiciones en la red (izquierda) y el grafo
 * de marcados alcanzables se construye a la derecha. El botón BFS explora
 * todo y verifica propiedades: acotación, deadlocks, reversibilidad.
 */
@Component({
  selector: 'app-reach-detail',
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
          <button class="btn primary" (click)="explore()"><app-icon name="play" />{{ t().explore }}</button>
          <button class="btn icon" (click)="reset()" [attr.aria-label]="t().reset" [title]="t().reset"><app-icon name="reset" /></button>
        </div>
      </div>

      <div class="seg nets">
        @for (n of nets; track n.id) {
          <button type="button" [class.on]="netId() === n.id" (click)="selectNet(n.id)">{{ text(n.id).name }}</button>
        }
      </div>
      <div class="netdesc">{{ text(net().id).desc }}</div>

      <div class="board" [class.stack]="net().stack">
        <!-- red -->
        <div class="arena">
          <div class="a-label">{{ t().theNet }} ({{ curKey() }})</div>
          <svg viewBox="0 0 100 100">
            <defs>
              <marker id="rarrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="#5c6a8e" />
              </marker>
              <marker id="rinhib" markerWidth="8" markerHeight="8" refX="6.4" refY="3.2" orient="auto">
                <circle cx="3.2" cy="3.2" r="2.4" fill="#171e2e" stroke="#ef9a9a" stroke-width="1" />
              </marker>
            </defs>
            @for (a of net().arcs; track $index) {
              <path [attr.d]="arcPath(a)" class="arc" [class.inh]="a.inhib"
                    [attr.marker-end]="a.inhib ? 'url(#rinhib)' : 'url(#rarrow)'" />
              @if (a.w && a.w > 1) {
                <text [attr.x]="(arcEnd(a, true).x + arcEnd(a, false).x) / 2" [attr.y]="(arcEnd(a, true).y + arcEnd(a, false).y) / 2 - 1.4"
                      font-size="3.6" fill="#c8d0e4" font-weight="800" text-anchor="middle">{{ a.w }}</text>
              }
            }
            @for (p of net().places; track $index; let i = $index) {
              <g>
                <circle [attr.cx]="p.x" [attr.cy]="p.y" r="5.6" fill="#1a2132"
                        [attr.stroke]="marking()[i] > 0 ? '#e6edf3' : '#39445f'" stroke-width="0.8" />
                @if (marking()[i] > 0) {
                  <text [attr.x]="p.x" [attr.y]="p.y + 1.7" text-anchor="middle" font-size="4.4"
                        fill="#e6edf3" font-weight="800">{{ marking()[i] }}</text>
                }
                <text [attr.x]="p.x" [attr.y]="p.y + (p.lp === 'b' ? 10 : -7.6)" text-anchor="middle" font-size="3.2" fill="#9aa4bf">
                  {{ text(net().id).placeIds[i] }}
                </text>
              </g>
            }
            @for (tr of net().trans; track tr.id) {
              <g class="tr" role="button" tabindex="0" [attr.aria-label]="tr.id"
                 [attr.aria-disabled]="enabled().includes(tr.id) ? null : 'true'"
                 (click)="fire(tr.id)" (keydown.enter)="fire(tr.id)"
                 (keydown.space)="fire(tr.id); $event.preventDefault()">
                <rect [attr.x]="tr.x - 1.5" [attr.y]="tr.y - 4.6" width="3" height="9.2" rx="0.6"
                      [attr.fill]="enabled().includes(tr.id) ? '#3fb950' : '#39445f'"
                      [attr.stroke]="enabled().includes(tr.id) ? '#7ee787' : 'none'" stroke-width="0.6" />
                <text [attr.x]="tlx(tr)" [attr.y]="tr.y + (tr.lp === 'b' ? 8 : 1.2)" [attr.text-anchor]="tanchor(tr)" font-size="3.2"
                      [attr.fill]="enabled().includes(tr.id) ? '#7ee787' : '#5c6a8e'">{{ tr.id }}</text>
              </g>
            }
          </svg>
        </div>

        <!-- grafo de alcance -->
        <div class="arena reach">
          <div class="a-label">{{ t().graph(nodes().length) }}</div>
          <svg viewBox="0 0 100 100">
            <defs>
              <marker id="garrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="#8b95b5" />
              </marker>
            </defs>
            @for (e of edgeViews(); track $index) {
              <path [attr.d]="e.d" class="gedge" [class.back]="e.back" marker-end="url(#garrow)" />
            }
            @for (n of nodes(); track n.key) {
              <g>
                <rect [attr.x]="pos(n.key).x - boxW() / 2" [attr.y]="pos(n.key).y - 3.4"
                      [attr.width]="boxW()" height="6.8" rx="2"
                      [attr.fill]="n.key === curKey() ? '#13254a' : '#10151f'"
                      [attr.stroke]="n.key === curKey() ? '#4c8dff' : '#39445f'" stroke-width="0.7" />
                <text [attr.x]="pos(n.key).x" [attr.y]="pos(n.key).y + 1.2" text-anchor="middle"
                      [attr.font-size]="boxW() < 17 || n.key.length > 9 ? 2.7 : 3.2"
                      [attr.fill]="n.key === curKey() ? '#9cc0ff' : '#c8d0e4'" font-weight="700">
                  ({{ n.key }})
                </text>
              </g>
            }
            <!-- las etiquetas, después de las cajas: entre dos filas de un grafo profundo casi no hay lugar -->
            @for (e of edgeViews(); track $index) {
              <text [attr.x]="e.lx" [attr.y]="e.ly" [attr.text-anchor]="e.end ? 'end' : 'start'" font-size="2.8" fill="#9aa4bf">{{ e.label }}</text>
            }
            @if (truncated()) {
              <text x="50" y="97" text-anchor="middle" font-size="3.6" fill="#ef9a9a" font-weight="700">
                {{ t().infinite }}
              </text>
            }
          </svg>
        </div>
      </div>

      @if (verdict(); as v) {
        <div class="verdict" [class.bad]="!v.bounded">
          <span [innerHTML]="v.html(t())"></span>
        </div>
      }

      <div class="status" [class.idle]="msg() === null">
        <span [innerHTML]="statusMsg()"></span>
      </div>
    </div>
  `,
  styles: `
    .nets { flex-wrap: wrap; margin-bottom: 8px; }
    .netdesc { color: var(--text-dim); font-size: 0.78rem; margin-bottom: 10px; line-height: 1.5; }

    .board { display: grid; grid-template-columns: 1fr 1.15fr; gap: 12px; }
    .board.stack { grid-template-columns: 1fr; }
    .board.stack .reach { min-height: 600px; }
    .arena { position: relative; min-height: 420px; background: var(--w-stage); border: 1px solid var(--border); border-radius: 10px; }
    .arena svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    /* halo oscuro: aristas y arcos no tachan el texto */
    .arena svg text { paint-order: stroke; stroke: #1b2336; stroke-width: 0.8px; stroke-linejoin: round; }
    .a-label { position: absolute; top: 6px; left: 10px; z-index: 2; font-size: 0.66rem; text-transform: uppercase; letter-spacing: 1px; color: var(--st-idle); font-weight: 700; }
    .arc { fill: none; stroke: var(--st-idle); stroke-width: 0.35; }
    .arc.inh { stroke: var(--st-dead-fg); stroke-dasharray: 1.2 1.2; }
    .tr { cursor: pointer; outline: none; }
    .tr:focus-visible rect { stroke: #fff; stroke-width: 1; }
    .gedge { fill: none; stroke: #8b95b5; stroke-width: 0.35; }
    .gedge.back { stroke-dasharray: 1.2 0.9; }

    .verdict { margin-top: 12px; background: rgba(46, 160, 67, 0.1); border: 1px solid var(--st-ok); border-radius: 10px; padding: 10px 14px; font-size: 0.88rem; line-height: 1.55; }
    .verdict.bad { background: rgba(239, 83, 80, 0.1); border-color: var(--st-dead); }

    @media (max-width: 720px) {
      .board { grid-template-columns: 1fr; }
      .board.stack .reach { min-height: 380px; }
    }
  `,
})
export class ReachDetail implements OnInit {
  readonly nets = RNETS;
  /** red con la que arranca (para reusar el widget en otro tema) */
  readonly start = input('ej1');

  readonly netId = signal('ej1');
  readonly marking = signal<number[]>([...NET_EJ1.m0]);
  readonly nodes = signal<GNode[]>([]);
  readonly edges = signal<GEdge[]>([]);
  readonly truncated = signal(false);
  readonly t = injectText(ES, EN);
  /** mensaje del momento, armado con los textos del idioma actual */
  readonly msg = signal<((t: Text) => string) | null>(null);
  readonly verdict = signal<{ bounded: boolean; html: (t: Text) => string } | null>(null);

  readonly statusMsg = computed(() => {
    const t = this.t();
    const m = this.msg();
    return m ? m(t) : t.idle;
  });

  text(id: string): NetText {
    return this.t().nets[id];
  }

  readonly net = computed(() => RNETS.find((n) => n.id === this.netId())!);
  readonly curKey = computed(() => this.marking().join(','));

  readonly enabled = computed(() => {
    const m = this.marking();
    return this.net()
      .trans.filter((t) => isEnabled(t, m))
      .map((t) => t.id);
  });

  constructor() {
    this.seedGraph();
  }

  ngOnInit(): void {
    if (this.start() !== this.netId()) this.selectNet(this.start());
  }

  private seedGraph(): void {
    const m0 = this.net().m0;
    this.nodes.set([{ key: m0.join(','), marking: [...m0], depth: 0, x: 0, y: 0 }]);
    this.edges.set([]);
    this.truncated.set(false);
  }

  selectNet(id: string): void {
    this.netId.set(id);
    this.reset();
  }

  reset(): void {
    this.marking.set([...this.net().m0]);
    this.seedGraph();
    this.msg.set(null);
    this.verdict.set(null);
  }

  /* --- geometría de la red --- */
  private rNodePos(ref: number | string): { x: number; y: number } {
    if (typeof ref === 'number') return this.net().places[ref];
    return this.net().trans.find((x) => x.id === ref)!;
  }

  /** punta de un arco, en el borde del nodo del que sale o al que llega */
  arcEnd(a: RArc, start: boolean): { x: number; y: number } {
    const ref = start ? a.from : a.to;
    const n = this.rNodePos(ref);
    const q = a.around === undefined ? this.rNodePos(start ? a.to : a.from) : { x: a.around, y: n.y };
    const d = Math.hypot(q.x - n.x, q.y - n.y) || 1;
    const ux = (q.x - n.x) / d;
    const uy = (q.y - n.y) / d;
    const r = typeof ref === 'number' ? 6.2 : barReach(ux, uy, 1.5, 4.6, 3.2);
    return { x: n.x + ux * r, y: n.y + uy * r };
  }

  arcPath(a: RArc): string {
    const s = this.arcEnd(a, true);
    const e = this.arcEnd(a, false);
    const from = `M ${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    const to = `${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
    return a.around === undefined ? `${from} L ${to}` : `${from} C ${a.around} ${s.y} ${a.around} ${e.y} ${to}`;
  }

  /* --- etiqueta de cada transición --- */
  tlx(t: RNet['trans'][number]): number {
    return t.lp === 'b' ? t.x : t.lp === 'l' ? t.x - 3 : t.x + 3;
  }
  tanchor(t: RNet['trans'][number]): string {
    return t.lp === 'b' ? 'middle' : t.lp === 'l' ? 'end' : 'start';
  }

  /* --- geometría del grafo: layout por capas (una fila por profundidad BFS) --- */
  private gNode(key: string): GNode | undefined {
    return this.nodes().find((n) => n.key === key);
  }

  /** posición de cada marcado: filas por profundidad, repartidos parejo en cada fila */
  readonly layout = computed(() => {
    const ns = this.nodes();
    const byDepth = new Map<number, GNode[]>();
    for (const n of ns) {
      if (!byDepth.has(n.depth)) byDepth.set(n.depth, []);
      byDepth.get(n.depth)!.push(n);
    }
    const maxDepth = Math.max(0, ...ns.map((n) => n.depth));
    // deja libre el pie (y > 92) para el cartel de "grafo infinito"
    const dy = maxDepth === 0 ? 0 : Math.min(15, (this.truncated() ? 75 : 82) / maxDepth);
    const out = new Map<string, { x: number; y: number }>();
    for (const [depth, row] of byDepth) {
      row.forEach((n, k) => out.set(n.key, { x: ((k + 1) / (row.length + 1)) * 100, y: 12 + depth * dy }));
    }
    return out;
  });

  /** ancho de cada caja según la fila más poblada, para que nunca se toquen */
  readonly boxW = computed(() => {
    const counts = new Map<number, number>();
    for (const n of this.nodes()) counts.set(n.depth, (counts.get(n.depth) ?? 0) + 1);
    const widest = Math.max(1, ...counts.values());
    return Math.min(20, 96 / (widest + 1) - 2);
  });

  pos(key: string): { x: number; y: number } {
    return this.layout().get(key) ?? { x: 50, y: 12 };
  }

  /** distancia desde el centro de una caja hasta su borde en la dirección (ux, uy) */
  private boxReach(ux: number, uy: number): number {
    const a = this.boxW() / 2 + 0.6;
    const b = 4;
    return 1 / Math.sqrt((ux / a) ** 2 + (uy / b) ** 2);
  }

  /**
   * Geometría de una arista. Las que van hacia una capa igual o más profunda son rectas;
   * las que vuelven a una capa anterior (ciclos) se curvan hacia un costado para no
   * pasar por detrás de las cajas intermedias.
   */
  private edgeGeom(e: GEdge): { d: string; lx: number; ly: number; end: boolean; back: boolean } {
    const f = this.pos(e.from);
    const t = this.pos(e.to);
    const fd = this.gNode(e.from)?.depth ?? 0;
    const td = this.gNode(e.to)?.depth ?? 0;
    const back = td < fd;

    // punto de control: medio del segmento, o desplazado al costado si es arista de vuelta
    let cx = (f.x + t.x) / 2;
    const cy = (f.y + t.y) / 2;
    if (back) {
      const dir = f.x + t.x >= 100 ? 1 : -1; // hacia el lado donde ya están los nodos
      // el punto medio de la curva cae a mitad de camino entre la cuerda y el control:
      // el control se aleja lo necesario para que la curva rodee las cajas intermedias
      const half = this.boxW() / 2 + 3;
      const edges = this.nodes()
        .filter((n) => n.depth > td && n.depth < fd)
        .map((n) => this.pos(n.key).x + dir * half);
      const clear = edges.length ? 2 * (dir > 0 ? Math.max(...edges) : Math.min(...edges)) - cx : cx;
      const base = cx + dir * (12 + 4 * (fd - td));
      cx = dir > 0 ? Math.max(base, clear) : Math.min(base, clear);
      cx = Math.max(-40, Math.min(140, cx));
    }

    const clip = (p: { x: number; y: number }, q: { x: number; y: number }) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const ux = (q.x - p.x) / d;
      const uy = (q.y - p.y) / d;
      const r = this.boxReach(ux, uy);
      return { x: p.x + ux * r, y: p.y + uy * r };
    };
    const c = { x: cx, y: cy };
    const s = clip(f, back ? c : t);
    const en = clip(t, back ? c : f);
    const d = back
      ? `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} Q ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${en.x.toFixed(1)} ${en.y.toFixed(1)}`
      : `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} L ${en.x.toFixed(1)} ${en.y.toFixed(1)}`;
    // etiqueta: a la derecha del punto medio de la curva, o del 40% de la recta (+1 en y la centra en alto).
    // Va a la izquierda si del otro lado taparía la punta (rectas cortas hacia la derecha) o las aristas
    // de vuelta que llegan a la misma caja (verticales de la columna izquierda)
    const dx = en.x - s.x;
    const end = !back && (dx > 1 ? dx < 11 : dx > -1 && s.x < 49);
    const lx = back ? 0.25 * s.x + 0.5 * c.x + 0.25 * en.x + 0.8 : s.x + dx * 0.4 + (end ? -1 : 1);
    const ly = back ? 0.25 * s.y + 0.5 * c.y + 0.25 * en.y : s.y + (en.y - s.y) * 0.4;
    return { d, lx, ly: ly + 1, end, back };
  }

  readonly edgeViews = computed(() => this.edges().map((e) => ({ ...this.edgeGeom(e), label: e.label })));

  private addNode(marking: number[], depth: number): GNode {
    const key = marking.join(',');
    const existing = this.gNode(key);
    if (existing) return existing;
    const node: GNode = { key, marking: [...marking], depth, x: 0, y: 0 };
    this.nodes.update((ns) => [...ns, node]);
    return node;
  }

  private addEdge(from: string, to: string, label: string): void {
    if (this.edges().some((e) => e.from === from && e.to === to && e.label === label)) return;
    this.edges.update((es) => [...es, { from, to, label }]);
  }

  fire(tid: string): void {
    if (!this.enabled().includes(tid)) {
      const key = this.curKey();
      this.msg.set((t) => t.notEnabled(tid, key));
      return;
    }
    const t = this.net().trans.find((x) => x.id === tid)!;
    const from = this.curKey();
    const fromNode = this.gNode(from)!;
    const m = this.marking().map((v, i) => v - t.in[i] + t.out[i]);
    this.marking.set(m);
    const node = this.addNode(m, fromNode.depth + 1);
    this.addEdge(from, node.key, tid);
    const to = node.key;
    this.msg.set((x) => x.fired(tid, from, to));
    if (m.some((v) => v > UNBOUND_LIMIT)) {
      this.truncated.set(true);
      this.verdict.set({
        bounded: false,
        html: (x) => x.grew,
      });
    }
  }

  /** BFS completo del grafo de alcance (con corte por no-acotación) */
  explore(): void {
    this.reset();
    const net = this.net();
    const seen = new Map<string, number[]>();
    const queue: { m: number[]; depth: number }[] = [{ m: [...net.m0], depth: 0 }];
    seen.set(net.m0.join(','), net.m0);
    let unbounded = false;
    let deadlocks = 0;

    while (queue.length > 0) {
      if (seen.size > MAX_NODES) {
        unbounded = true;
        break;
      }
      const { m, depth } = queue.shift()!;
      const fromKey = m.join(',');
      let any = false;
      for (const t of net.trans) {
        if (!isEnabled(t, m)) continue;
        any = true;
        const nm = m.map((v, i) => v - t.in[i] + t.out[i]);
        const key = nm.join(',');
        if (nm.some((v) => v > UNBOUND_LIMIT)) {
          unbounded = true;
          continue;
        }
        if (!seen.has(key)) {
          seen.set(key, nm);
          this.addNode(nm, depth + 1);
          queue.push({ m: nm, depth: depth + 1 });
        }
        this.addEdge(fromKey, key, t.id);
      }
      if (!any) deadlocks++;
    }

    this.truncated.set(unbounded);
    const n = this.nodes().length;
    if (unbounded) {
      this.verdict.set({
        bounded: false,
        html: (t) => t.unbounded(n),
      });
    } else {
      this.verdict.set({
        bounded: true,
        html: (t) => t.bounded(n, deadlocks),
      });
    }
    this.msg.set((t) => (unbounded ? t.bfsCut(n) : t.bfsDone(n)));
  }
}
